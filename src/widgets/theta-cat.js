// Interactive Cat & Banner explorer for Theta-200M / 1B / 3B.
// Clean, minimal controls: Subject (Cat / Banner) + Pixel order (Normal / Scrambled / Within-chunk) + 3 clickable sizes
// + drag-to-wipe curtain against the original image.
import { clamp, getJson, h, keepSharp, loadImage } from "./util.js";

const SUBJECT_ORDER = ["cat", "banner"];
const MODE_ORDER = ["norm", "shuf", "wtshuf"];
const MODE_LABELS = { norm: "Normal", shuf: "Scrambled", wtshuf: "Within-chunk" };

export default async function mount(figure, host, whenDone) {
  const data = await getJson(figure.dataset.meta);
  let subjectId = "cat";
  let modeId = "norm";
  let modelIdx = 2; // start on Theta-3B
  let wipe = 0;
  let dragging = false;

  const imgCache = new Map();
  const getImg = (src) => {
    if (!imgCache.has(src)) imgCache.set(src, loadImage(src));
    return imgCache.get(src);
  };
  const preloadSubject = (sid) => {
    const sub = data.subjects[sid];
    const urls = new Set([sub.orig]);
    for (const m of Object.values(sub.modes)) {
      urls.add(m.input);
      for (const o of Object.values(m.outputs)) urls.add(o.src);
    }
    return Promise.all([...urls].map(getImg));
  };
  await preloadSubject("cat");

  const subjectBtns = SUBJECT_ORDER.map((id) => {
    const btn = h("button", { type: "button", text: data.subjects[id].short });
    btn.addEventListener("click", async () => {
      if (subjectId === id) return;
      subjectId = id;
      await preloadSubject(id);
      render();
    });
    return [id, btn];
  });

  const modeBtns = MODE_ORDER.map((id) => {
    const btn = h("button", { type: "button", text: MODE_LABELS[id] });
    btn.addEventListener("click", () => {
      if (modeId === id) return;
      modeId = id;
      render();
    });
    return [id, btn];
  });

  const wipeResetBtn = h("button", { type: "button", class: "theta-reset-wipe", text: "Reset wipe", hidden: true });

  const inCanvas = h("canvas", {});
  const outCanvas = h("canvas", {});
  const inTitle = h("span", { class: "viz-col-title" });
  const outTitle = h("span", { class: "viz-col-title" });
  const outMeta = h("span", { class: "viz-col-meta" });
  const inTile = h("div", { class: "viz-tile theta-img-tile" }, inCanvas);
  const outTile = h("div", {
    class: "viz-tile viz-tile-ours theta-img-tile theta-wipe-tile",
    tabindex: "0",
    role: "slider",
    "aria-label": "Drag to compare original against Theta reconstruction",
    "aria-valuemin": "0",
    "aria-valuemax": "100",
    "aria-valuenow": "0",
  }, outCanvas);

  const stage = h("div", { class: "theta-cat-stage" },
    h("div", { class: "viz-panel" },
      h("div", { class: "viz-col-head" }, inTitle),
      inTile),
    h("div", { class: "viz-panel" },
      h("div", { class: "viz-col-head" }, outTitle, outMeta),
      outTile),
  );

  const thumbCards = data.models.map((mKey, idx) => {
    const imgEl = h("img", { alt: "" });
    const scoreEl = h("span", { class: "theta-card-score" });
    const card = h("button", { type: "button", class: "theta-scale-card" },
      h("div", { class: "theta-card-head" },
        h("span", { class: "theta-card-name", text: data.modelLabels[mKey] }),
        scoreEl),
      h("div", { class: "theta-card-thumb" }, imgEl),
    );
    card.addEventListener("click", () => {
      modelIdx = idx;
      render();
    });
    return { mKey, card, imgEl, scoreEl };
  });
  const strip = h("div", { class: "theta-scale-strip", role: "group", "aria-label": "Theta model size" }, thumbCards.map((c) => c.card));

  const root = h("div", { class: "viz viz-theta-cat" },
    h("div", { class: "viz-controls theta-cat-toolbar" },
      h("div", { class: "viz-switch", role: "group", "aria-label": "Pixel ordering" }, modeBtns.map(([, b]) => b)),
      h("div", { class: "viz-switch", role: "group", "aria-label": "Input image" }, subjectBtns.map(([, b]) => b)),
      wipeResetBtn,
    ),
    stage,
    strip,
  );
  host.append(root);

  wipeResetBtn.addEventListener("click", () => {
    wipe = 0;
    wipeResetBtn.hidden = true;
    drawCanvases();
  });

  function updateWipeFromPointer(event) {
    const rect = outCanvas.getBoundingClientRect();
    const frac = clamp((event.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    wipe = frac < 0.03 ? 0 : frac > 0.97 ? 1 : frac;
    outTile.setAttribute("aria-valuenow", String(Math.round(wipe * 100)));
    wipeResetBtn.hidden = wipe === 0;
    drawCanvases();
  }
  outCanvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    outCanvas.setPointerCapture?.(e.pointerId);
    updateWipeFromPointer(e);
  });
  outCanvas.addEventListener("pointermove", (e) => { if (dragging) updateWipeFromPointer(e); });
  const endDrag = () => { dragging = false; };
  outCanvas.addEventListener("pointerup", endDrag);
  outCanvas.addEventListener("pointercancel", endDrag);
  outTile.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      wipe = clamp(wipe + (e.key === "ArrowRight" ? 0.1 : -0.1), 0, 1);
      outTile.setAttribute("aria-valuenow", String(Math.round(wipe * 100)));
      wipeResetBtn.hidden = wipe === 0;
      drawCanvases();
    }
  });

  let activeImgs = { orig: null, input: null, output: null };

  function drawCanvases() {
    const { orig, input, output } = activeImgs;
    if (!input || !output || !orig) return;

    const ctxIn = inCanvas.getContext("2d");
    ctxIn.imageSmoothingEnabled = true;
    ctxIn.imageSmoothingQuality = "high";
    ctxIn.clearRect(0, 0, inCanvas.width, inCanvas.height);
    ctxIn.drawImage(input, 0, 0, inCanvas.width, inCanvas.height);

    const ctxOut = outCanvas.getContext("2d");
    ctxOut.imageSmoothingEnabled = true;
    ctxOut.imageSmoothingQuality = "high";
    ctxOut.clearRect(0, 0, outCanvas.width, outCanvas.height);
    ctxOut.drawImage(output, 0, 0, outCanvas.width, outCanvas.height);

    if (wipe > 0.005) {
      const splitX = Math.round(outCanvas.width * wipe);
      ctxOut.save();
      ctxOut.beginPath();
      ctxOut.rect(0, 0, splitX, outCanvas.height);
      ctxOut.clip();
      ctxOut.drawImage(orig, 0, 0, outCanvas.width, outCanvas.height);
      ctxOut.restore();

      const ratio = Math.min(window.devicePixelRatio || 1, 3);
      ctxOut.fillStyle = "rgba(18, 12, 8, 0.55)";
      ctxOut.fillRect(splitX - 2 * ratio, 0, 4 * ratio, outCanvas.height);
      ctxOut.fillStyle = "#ffffff";
      ctxOut.fillRect(splitX - ratio, 0, 2 * ratio, outCanvas.height);

      const pad = 8 * ratio;
      const fontPx = Math.round(11 * ratio);
      ctxOut.font = `500 ${fontPx}px "DM Sans", sans-serif`;
      const drawBadge = (text, x, align) => {
        const w = ctxOut.measureText(text).width + 14 * ratio;
        const hBox = 22 * ratio;
        const bx = align === "left" ? x : x - w;
        ctxOut.fillStyle = "rgba(24, 18, 14, 0.78)";
        ctxOut.fillRect(bx, pad, w, hBox);
        ctxOut.fillStyle = "#f4eae4";
        ctxOut.textBaseline = "middle";
        ctxOut.fillText(text, bx + 7 * ratio, pad + hBox / 2);
      };
      if (splitX > 70 * ratio) drawBadge("Original", pad, "left");
      if (outCanvas.width - splitX > 80 * ratio) drawBadge(data.modelLabels[data.models[modelIdx]], outCanvas.width - pad, "right");
    }
  }

  async function render() {
    const sub = data.subjects[subjectId];
    const mode = sub.modes[modeId];
    const mKey = data.models[modelIdx];
    const outInfo = mode.outputs[mKey];

    stage.classList.toggle("theta-cat-stage-banner", subjectId === "banner");
    inTile.style.aspectRatio = sub.aspect;
    outTile.style.aspectRatio = sub.aspect;

    subjectBtns.forEach(([id, btn]) => btn.setAttribute("aria-pressed", String(id === subjectId)));
    modeBtns.forEach(([id, btn]) => btn.setAttribute("aria-pressed", String(id === modeId)));

    inTitle.textContent = mode.inputLabel;
    const fmtR2 = (v) => (v >= 0 ? v.toFixed(2) : `−${Math.abs(v).toFixed(2)}`);
    outTitle.textContent = `${data.modelLabels[mKey]}` + (modeId === "norm" ? "" : " (unscrambled)");
    outMeta.textContent = `R² = ${fmtR2(outInfo.r2)}`;
    outMeta.classList.toggle("theta-meta-bad", modeId === "norm" && mKey === "theta-3B");
    outMeta.classList.toggle("theta-meta-good", modeId !== "norm" && mKey === "theta-3B");

    thumbCards.forEach((c, idx) => {
      const o = mode.outputs[c.mKey];
      c.imgEl.src = o.src;
      c.imgEl.style.aspectRatio = sub.aspect;
      c.scoreEl.textContent = `R² ${fmtR2(o.r2)}`;
      c.card.setAttribute("aria-pressed", String(idx === modelIdx));
      c.card.classList.toggle("theta-card-bad", modeId === "norm" && idx === 2);
      c.card.classList.toggle("theta-card-good", modeId !== "norm" && idx === 2);
    });

    const [orig, input, output] = await Promise.all([getImg(sub.orig), getImg(mode.input), getImg(outInfo.src)]);
    activeImgs = { orig, input, output };
    await new Promise((r) => requestAnimationFrame(r));
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    for (const [tile, c] of [[inTile, inCanvas], [outTile, outCanvas]]) {
      const box = tile.getBoundingClientRect();
      const w = Math.max(1, Math.round(box.width * ratio));
      const hgt = Math.max(1, Math.round(box.height * ratio));
      if (c.width !== w || c.height !== hgt) { c.width = w; c.height = hgt; }
    }
    drawCanvases();
  }

  await render();
  whenDone(keepSharp([inCanvas, outCanvas], drawCanvases));
}
