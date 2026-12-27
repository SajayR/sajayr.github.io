// Minimal, airy interactive widgets for Section 2 (Unseen held-out models):
//   1. zooShuffle: 3 clean panels (ResNet-18, ViT-S, GPT-2) + 1 subtle All/Blocks toggle on GPT-2
//   2. zooBaselines: 4-zoo downstream bars + 1 clean Default / Matched-bitrate toggle
//   3. zooErrorGap: ViT-S accuracy under Theta vs. row-norm restoration vs. shuffled error (zero buttons)
import { clamp, getJson, h, s } from "./util.js";

function placeTip(root, svg, tip, px, py, lines) {
  tip.replaceChildren(...lines);
  tip.hidden = false;
  const base = root.getBoundingClientRect();
  const plot = svg.getBoundingClientRect();
  const left = clamp(plot.left - base.left + px, tip.offsetWidth / 2 + 4, base.width - tip.offsetWidth / 2 - 4);
  tip.style.left = `${left}px`;
  tip.style.top = `${plot.top - base.top + py - 12}px`;
}

// ---------------------------------------------------------------------------------------------------------------------
// 1. Real vs. Shuffled R² across 200M -> 1B -> 3B
// ---------------------------------------------------------------------------------------------------------------------
export async function zooShuffle(figure, host, whenDone) {
  const data = await getJson(figure.dataset.meta);
  const zoos = ["ResNet18_C10", "ViT_S_C10", "GPT2_LM1B"];
  let gpt2Blocks = false;

  const tip = h("div", { class: "viz-tip", role: "status", hidden: true });
  const svgs = zoos.map(() => s("svg", { class: "viz-plot", role: "presentation" }));
  const marksByPanel = zoos.map(() => []);

  const btnAll = h("button", { type: "button", text: "All" });
  const btnBlk = h("button", { type: "button", text: "Blocks" });
  const setGpt = (blk) => {
    gpt2Blocks = blk;
    btnAll.setAttribute("aria-pressed", String(!blk));
    btnBlk.setAttribute("aria-pressed", String(blk));
    drawPanel(2);
  };
  btnAll.addEventListener("click", () => setGpt(false));
  btnBlk.addEventListener("click", () => setGpt(true));
  btnAll.setAttribute("aria-pressed", "true");
  btnBlk.setAttribute("aria-pressed", "false");

  const legend = h("ul", { class: "viz-chart-legend theta-compact-legend" },
    [
      ["obj", false, "Real weights"],
      ["uiid", true, "Shuffled inside every layer"],
    ].map(([col, dashed, text]) => {
      const sample = s("svg", { class: "viz-line-sample", viewBox: "0 0 34 12", "aria-hidden": "true" },
        s("line", { x1: 1, y1: 6, x2: 33, y2: 6, class: "viz-series-line", "stroke-dasharray": dashed ? "5 3" : null }),
        s("circle", { cx: 17, cy: 6, r: 3.4, class: "viz-mark" }));
      sample.style.setProperty("--series", `var(--series-${col})`);
      return h("li", {}, sample, h("span", { text }));
    }),
  );

  const root = h("div", { class: "viz viz-chart" },
    legend,
    h("div", { class: "theta-cols3" }, zoos.map((z, idx) =>
      h("section", { class: "viz-chart-panel" },
        idx === 2
          ? h("div", { class: "theta-panel-head" },
              h("p", { class: "viz-title", text: data.real_vs_shuf[z].title }),
              h("div", { class: "viz-switch theta-mini-switch", role: "group", "aria-label": "GPT-2 layers" }, btnAll, btnBlk))
          : h("p", { class: "viz-title", text: data.real_vs_shuf[z].title }),
        svgs[idx]))),
    tip,
  );
  host.append(root);

  const M = { left: 32, right: 54, top: 12, bottom: 26 };
  function drawPanel(idx) {
    const z = zoos[idx];
    const info = data.real_vs_shuf[z];
    const real = (z === "GPT2_LM1B" && gpt2Blocks) ? info.blocks_real : info.real;
    const shuf = (z === "GPT2_LM1B" && gpt2Blocks) ? info.blocks_shuf : info.shuf;
    const svg = svgs[idx];
    const width = Math.max(190, Math.round(svg.parentElement.clientWidth));
    const height = Math.round(clamp(width * 0.76, 170, 220));
    const x = (i) => M.left + (i / 2) * (width - M.left - M.right);
    const y = (v) => height - M.bottom - ((v - 0.50) / 0.50) * (height - M.top - M.bottom);
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("width", width);
    svg.setAttribute("height", height);
    marksByPanel[idx] = [];
    const kids = [];

    for (const tick of [0.5, 0.6, 0.7, 0.8, 0.9, 1.0]) {
      kids.push(s("line", { class: "viz-grid", x1: M.left, x2: width - M.right, y1: y(tick), y2: y(tick) }));
      kids.push(s("text", { class: "viz-tick", x: M.left - 7, y: y(tick), "text-anchor": "end", "dominant-baseline": "central", text: tick.toFixed(1) }));
    }
    data.models.forEach((lbl, i) => {
      kids.push(s("text", { class: "viz-tick", x: x(i), y: height - M.bottom + 15, "text-anchor": "middle", text: lbl }));
    });

    for (const ln of [
      { id: "shuf", col: "uiid", dashed: true, vals: shuf },
      { id: "real", col: "obj", dashed: false, vals: real },
    ]) {
      const pts = ln.vals.map((v, i) => [x(i), y(v)]);
      const grp = s("g", { class: "viz-series" });
      grp.style.setProperty("--series", `var(--series-${ln.col})`);
      grp.append(s("polyline", { class: "viz-series-line", points: pts.map((p) => p.join(",")).join(" "), "stroke-dasharray": ln.dashed ? "5 4" : null, "stroke-width": 2.2 }));
      pts.forEach(([px, py], i) => {
        const mk = ln.id === "real" ? s("circle", { cx: px, cy: py, r: 4.2, class: "viz-mark" }) : s("rect", { x: px - 3.6, y: py - 3.6, width: 7.2, height: 7.2, class: "viz-mark" });
        grp.append(mk);
        marksByPanel[idx].push({ px, py, i, real: real[i], shuf: shuf[i], title: info.title + (z === "GPT2_LM1B" && gpt2Blocks ? " (blocks)" : "") });
      });
      kids.push(grp);
    }

    const yr = y(real[2]);
    const ys = y(shuf[2]);
    const close = Math.abs(yr - ys) < 14;
    const rOff = close ? (real[2] >= shuf[2] ? -7 : 8) : 0;
    const sOff = close ? (real[2] >= shuf[2] ? 8 : -7) : 0;
    const gR = s("text", { class: "viz-name", x: x(2) + 8, y: yr + rOff, "dominant-baseline": "central", text: real[2].toFixed(3) });
    gR.style.fill = "var(--series-obj)";
    const gS = s("text", { class: "viz-name", x: x(2) + 8, y: ys + sOff, "dominant-baseline": "central", text: shuf[2].toFixed(3) });
    gS.style.fill = "var(--series-uiid)";
    kids.push(gS, gR);
    svg.replaceChildren(...kids);
  }

  svgs.forEach((svg, idx) => {
    const move = (e) => {
      const box = svg.getBoundingClientRect();
      const px = e.clientX - box.left;
      const py = e.clientY - box.top;
      let best = null;
      for (const m of marksByPanel[idx]) {
        const d = Math.hypot(m.px - px, m.py - py);
        if (d < 34 && (!best || d < best.d)) best = { m, d };
      }
      if (best) {
        const m = best.m;
        const delta = m.real - m.shuf;
        placeTip(root, svg, tip, m.px, m.py, [
          h("strong", { text: `${m.title} · Theta-${data.models[m.i]}` }),
          h("span", { text: `Real ${m.real.toFixed(3)} · Shuffled ${m.shuf.toFixed(3)} (${delta >= 0 ? "+" : "−"}${Math.abs(delta).toFixed(3)})` }),
        ]);
      } else tip.hidden = true;
    };
    svg.addEventListener("pointermove", move);
    svg.addEventListener("pointerdown", move);
    svg.addEventListener("pointerleave", () => { tip.hidden = true; });
  });

  const observer = new ResizeObserver(() => zoos.forEach((_, idx) => drawPanel(idx)));
  observer.observe(root);
  whenDone(() => observer.disconnect());
}

// ---------------------------------------------------------------------------------------------------------------------
// 2. Downstream Baselines + Matched Bitrate (1 clean 2-button switch)
// ---------------------------------------------------------------------------------------------------------------------
export async function zooBaselines(figure, host, whenDone) {
  const data = await getJson(figure.dataset.meta);
  let viewMode = "native"; // "native" | "matched"
  const tip = h("div", { class: "viz-tip", role: "status", hidden: true });
  const svgA = s("svg", { class: "viz-plot", role: "presentation" });
  const svgB = s("svg", { class: "viz-plot", role: "presentation" });
  const titleA = h("p", { class: "viz-title" });
  const titleB = h("p", { class: "viz-title" });
  const legendEl = h("ul", { class: "viz-chart-legend theta-compact-legend" });

  const viewBtns = [
    ["native", "All 4 benchmarks"],
    ["matched", "Matched bitrate (1.5–4 b/w)"],
  ].map(([id, lbl]) => {
    const b = h("button", { type: "button", text: lbl });
    b.addEventListener("click", () => { viewMode = id; render(); });
    return [id, b];
  });

  const root = h("div", { class: "viz viz-chart" },
    h("div", { class: "viz-controls theta-top-controls" },
      h("div", { class: "viz-switch", role: "group", "aria-label": "Comparison view" }, viewBtns.map(([, b]) => b))),
    legendEl,
    h("div", { class: "viz-chart-panels theta-baseline-panels" },
      h("section", { class: "viz-chart-panel" }, titleA, svgA),
      h("section", { class: "viz-chart-panel" }, titleB, svgB)),
    tip);
  host.append(root);

  let barsA = [];
  let barsB = [];

  function drawLegend(items) {
    legendEl.replaceChildren(...items.map(([col, hatched, text]) => {
      const swatch = s("svg", { class: "theta-swatch-svg", viewBox: "0 0 20 12", "aria-hidden": "true" },
        s("rect", { x: 2, y: 1.5, width: 16, height: 9, rx: 1.5, fill: col, opacity: hatched ? 0.52 : 0.92, stroke: hatched ? col : "none", "stroke-width": hatched ? 1.4 : 0, "stroke-dasharray": hatched ? "3 2" : null }));
      return h("li", {}, swatch, h("span", { text }));
    }));
  }

  function renderNative() {
    titleA.textContent = "Vision accuracy (higher is better)";
    titleB.textContent = "GPT-2 loss (lower is better)";
    const methods = [
      { key: "theta3b_0", label: "Theta-3B (0-step)", color: "var(--series-obj)", hatched: false },
      { key: "theta3b_10_m00", label: "Theta-3B (10-step, m0)", color: "var(--series-obj)", hatched: true },
      { key: "noisebp", label: "NoiseBP (397K, noise-only)", color: "var(--series-riid)", hatched: false },
      { key: "int3", label: "INT3 (0 params)", color: "var(--series-ours)", hatched: false },
    ];
    drawLegend(methods.map((m) => [m.color, m.hatched, m.label]));

    const vZoos = [["ResNet18_C10", "ResNet-18 C10"], ["ResNet18_C100", "ResNet-18 C100"], ["ViT_S_C10", "ViT-S C10"]];
    const wA = Math.max(260, Math.round(svgA.parentElement.clientWidth));
    const hA = Math.round(clamp(wA * 0.54, 225, 290));
    const mA = { left: 36, right: 10, top: 16, bottom: 30 };
    const yA = (v) => hA - mA.bottom - (v / 100) * (hA - mA.top - mA.bottom);
    svgA.setAttribute("viewBox", `0 0 ${wA} ${hA}`);
    svgA.setAttribute("width", wA); svgA.setAttribute("height", hA);
    barsA = [];
    const kA = [];

    for (const tk of [0, 20, 40, 60, 80, 100]) {
      kA.push(s("line", { class: "viz-grid", x1: mA.left, x2: wA - mA.right, y1: yA(tk), y2: yA(tk) }));
      kA.push(s("text", { class: "viz-tick", x: mA.left - 7, y: yA(tk), "text-anchor": "end", "dominant-baseline": "central", text: `${tk}%` }));
    }

    const slotW = (wA - mA.left - mA.right) / vZoos.length;
    vZoos.forEach(([zk, zLbl], gi) => {
      const b = data.baselines[zk];
      const gx = mA.left + gi * slotW;
      const inner = slotW * 0.78;
      const bw = inner / methods.length;
      const x0 = gx + (slotW - inner) / 2;
      const yo = yA(b.orig);
      kA.push(s("line", { x1: x0 - 4, x2: x0 + inner + 4, y1: yo, y2: yo, stroke: "var(--muted)", "stroke-dasharray": "4 3", "stroke-width": 1.3 }));
      kA.push(s("text", { class: "viz-tick", x: gx + slotW / 2, y: yo - 6, "text-anchor": "middle", text: `Orig ${b.orig.toFixed(1)}%` }));

      methods.forEach((m, mi) => {
        const val = b[m.key];
        const bx = x0 + mi * bw + 1.5;
        const w = Math.max(6, bw - 3);
        const top = yA(val);
        const bh = Math.max(1, yA(0) - top);
        kA.push(s("rect", {
          x: bx, y: top, width: w, height: bh, rx: 1.5,
          fill: m.color, opacity: m.hatched ? 0.52 : 0.9,
          stroke: m.hatched ? m.color : "none", "stroke-width": m.hatched ? 1.5 : 0,
        }));
        if (w >= 26) {
          kA.push(s("text", { class: "viz-tick", x: bx + w / 2, y: top + 12, "text-anchor": "middle", style: "fill:var(--paper);font-size:10px;font-weight:500", text: val.toFixed(1) }));
        }
        const m0Note = m.key === "theta3b_10_m00"
          ? `model 0: ${(b.theta3b_10_sec / 60).toFixed(1)} min · R² = ${b.theta3b_10_r2.toFixed(3)}`
          : m.key === "int3" ? `model 0: ${b.int3_m00.toFixed(2)}% · <0.1s · R² = ${b.int3_r2.toFixed(3)}`
          : m.key === "noisebp" ? `model 0: ${b.noisebp_m00.toFixed(2)}%` : `model 0: ${b.theta3b_0_m00.toFixed(2)}%`;
        barsA.push({ x: bx, y: top, w, h: bh, cx: bx + w / 2, title: `${zLbl} · ${m.label}`, val: `${val.toFixed(1)}% (orig ${b.orig.toFixed(1)}%)`, extra: m0Note });
      });
      kA.push(s("text", { class: "viz-tick", x: gx + slotW / 2, y: hA - 10, "text-anchor": "middle", text: zLbl }));
    });
    svgA.replaceChildren(...kA);

    const bg = data.baselines.GPT2_LM1B;
    const wB = Math.max(220, Math.round(svgB.parentElement.clientWidth));
    const hB = hA;
    const mB = { left: 30, right: 60, top: 16, bottom: 30 };
    const yB = (v) => hB - mB.bottom - (v / 8.8) * (hB - mB.top - mB.bottom);
    svgB.setAttribute("viewBox", `0 0 ${wB} ${hB}`);
    svgB.setAttribute("width", wB); svgB.setAttribute("height", hB);
    barsB = [];
    const kB = [];

    for (const tk of [0, 2, 4, 6, 8]) {
      kB.push(s("line", { class: "viz-grid", x1: mB.left, x2: wB - mB.right, y1: yB(tk), y2: yB(tk) }));
      kB.push(s("text", { class: "viz-tick", x: mB.left - 7, y: yB(tk), "text-anchor": "end", "dominant-baseline": "central", text: tk }));
    }
    const yOrigG = yB(bg.orig);
    kB.push(s("line", { x1: mB.left, x2: wB - mB.right, y1: yOrigG, y2: yOrigG, stroke: "var(--muted)", "stroke-dasharray": "4 3", "stroke-width": 1.3 }));
    kB.push(s("text", { class: "viz-tick", x: wB - mB.right + 6, y: yOrigG, "text-anchor": "start", "dominant-baseline": "central", text: `Orig ${bg.orig.toFixed(2)}` }));

    const shortLbls = ["0-step", "10-step", "NoiseBP", "INT3"];
    const innerB = wB - mB.left - mB.right;
    const bwB = (innerB * 0.72) / methods.length;
    const gapB = (innerB - bwB * methods.length) / (methods.length + 1);
    methods.forEach((m, mi) => {
      const val = bg[m.key];
      const bx = mB.left + gapB + mi * (bwB + gapB);
      const top = yB(val);
      const bh = Math.max(1, yB(0) - top);
      kB.push(s("rect", {
        x: bx, y: top, width: bwB, height: bh, rx: 1.5,
        fill: m.color, opacity: m.hatched ? 0.52 : 0.9,
        stroke: m.hatched ? m.color : "none", "stroke-width": m.hatched ? 1.5 : 0,
      }));
      kB.push(s("text", { class: "viz-name", x: bx + bwB / 2, y: top - 7, "text-anchor": "middle", text: val.toFixed(2) }));
      kB.push(s("text", { class: "viz-tick", x: bx + bwB / 2, y: hB - 10, "text-anchor": "middle", text: shortLbls[mi] }));
      const m0Note = m.key === "theta3b_10_m00"
        ? `model 0: ${(bg.theta3b_10_sec / 60).toFixed(1)} min · R² = ${bg.theta3b_10_r2.toFixed(3)}`
        : m.key === "int3" ? `model 0: ${bg.int3_m00.toFixed(2)} · <0.1s · R² = ${bg.int3_r2.toFixed(3)}`
        : m.key === "noisebp" ? `model 0: ${bg.noisebp_m00.toFixed(2)}` : `model 0: ${bg.theta3b_0_m00.toFixed(2)}`;
      barsB.push({ x: bx, y: top, w: bwB, h: bh, cx: bx + bwB / 2, title: `GPT-2 LM1B · ${m.label}`, val: `WT-2 loss ${val.toFixed(2)} (orig ${bg.orig.toFixed(2)})`, extra: m0Note });
    });
    svgB.replaceChildren(...kB);
  }

  function renderMatched() {
    titleA.textContent = "ViT-S accuracy vs. bitrate (model 0)";
    titleB.textContent = "GPT-2 loss vs. bitrate (lower is better)";
    const mr = data.matched_rate;
    const rates = ["1.5_bw", "2.0_bw", "3.0_bw", "4.0_bw"];
    const rLbls = ["1.5", "2.0", "3.0", "4.0"];
    const series = [
      { key: "INT_fair", label: "INT-k (0 params)", color: "var(--series-ours)", dashed: false },
      { key: "NoiseBP_b0.05", label: "NoiseBP (397K)", color: "var(--series-riid)", dashed: false },
      { key: "Theta3B_0step", label: "Theta-3B (0-step)", color: "var(--series-obj)", dashed: false },
      { key: "Theta3B_1d_exact", label: "Theta-3B (1D exact)", color: "var(--series-obj)", dashed: true },
    ];
    drawLegend(series.map((sr) => [sr.color, sr.dashed, sr.label]));

    const drawRatePlot = (svg, srcDict, yMin, yMax, ticks, isLoss, outStore) => {
      const w = Math.max(240, Math.round(svg.parentElement.clientWidth));
      const hgt = Math.round(clamp(w * 0.58, 225, 290));
      const m = { left: 36, right: 16, top: 14, bottom: 32 };
      const x = (i) => m.left + (i / (rates.length - 1)) * (w - m.left - m.right);
      const y = (v) => hgt - m.bottom - ((v - yMin) / (yMax - yMin)) * (hgt - m.top - m.bottom);
      svg.setAttribute("viewBox", `0 0 ${w} ${hgt}`);
      svg.setAttribute("width", w); svg.setAttribute("height", hgt);
      outStore.length = 0;
      const kids = [];
      for (const tk of ticks) {
        kids.push(s("line", { class: "viz-grid", x1: m.left, x2: w - m.right, y1: y(tk), y2: y(tk) }));
        kids.push(s("text", { class: "viz-tick", x: m.left - 8, y: y(tk), "text-anchor": "end", "dominant-baseline": "central", text: isLoss ? tk.toFixed(0) : `${tk}%` }));
      }
      rLbls.forEach((lbl, i) => {
        kids.push(s("text", { class: "viz-tick", x: x(i), y: hgt - m.bottom + 16, "text-anchor": "middle", text: `${lbl} b/w` }));
      });
      for (const sr of series) {
        const pts = [];
        rates.forEach((rk, i) => {
          const val = srcDict[rk]?.[sr.key];
          if (val != null) pts.push({ i, val, px: x(i), py: y(val) });
        });
        if (!pts.length) continue;
        const grp = s("g", { class: "viz-series" });
        grp.style.setProperty("--series", sr.color);
        grp.append(s("polyline", { class: "viz-series-line", points: pts.map((p) => `${p.px},${p.py}`).join(" "), "stroke-dasharray": sr.dashed ? "5 4" : null, "stroke-width": 2.2 }));
        pts.forEach((p) => {
          grp.append(s("circle", { cx: p.px, cy: p.py, r: 4.3, class: "viz-mark" }));
          outStore.push({ x: p.px - 14, y: p.py - 14, w: 28, h: 28, cx: p.px, cy: p.py, title: `${sr.label} @ ${rLbls[p.i]} b/w`, val: isLoss ? `WT-2 loss ${p.val.toFixed(2)}` : `ViT-S acc ${p.val.toFixed(1)}%`, extra: null });
        });
        kids.push(grp);
      }
      svg.replaceChildren(...kids);
    };

    drawRatePlot(svgA, mr.vit_s_c10_acc_pct, 20, 90, [20, 40, 60, 80], false, barsA);
    drawRatePlot(svgB, mr.gpt2_lm1b_wt2_loss, 6, 10.5, [6, 7, 8, 9, 10], true, barsB);
  }

  function render() {
    viewBtns.forEach(([id, b]) => b.setAttribute("aria-pressed", String(id === viewMode)));
    if (viewMode === "matched") renderMatched();
    else renderNative();
    tip.hidden = true;
  }

  const bindHit = (svg, getItems) => {
    const move = (e) => {
      const box = svg.getBoundingClientRect();
      const px = e.clientX - box.left;
      const py = e.clientY - box.top;
      const hit = getItems().find((b) => px >= b.x - 4 && px <= b.x + b.w + 4 && py >= b.y - 8 && py <= b.y + b.h + 4);
      if (hit) {
        const lines = [h("strong", { text: hit.title }), h("span", { text: hit.val })];
        if (hit.extra) lines.push(h("span", { text: hit.extra }));
        placeTip(root, svg, tip, hit.cx, hit.cy ?? hit.y, lines);
      } else tip.hidden = true;
    };
    svg.addEventListener("pointermove", move);
    svg.addEventListener("pointerdown", move);
    svg.addEventListener("pointerleave", () => { tip.hidden = true; });
  };
  bindHit(svgA, () => barsA);
  bindHit(svgB, () => barsB);

  const observer = new ResizeObserver(render);
  observer.observe(root);
  whenDone(() => observer.disconnect());
}

// ---------------------------------------------------------------------------------------------------------------------
// 3. ViT-S Structured Error vs. Matched-Size Shuffled Noise (zero buttons)
// ---------------------------------------------------------------------------------------------------------------------
export async function zooErrorGap(figure, host, whenDone) {
  const data = await getJson(figure.dataset.meta);
  const ve = data.vits_error;
  const tip = h("div", { class: "viz-tip", role: "status", hidden: true });
  const svg = s("svg", { class: "viz-plot", role: "presentation" });
  let hits = [];

  const legend = h("ul", { class: "viz-chart-legend theta-compact-legend" },
    [
      ["var(--series-ours)", "Theta decoded"],
      ["var(--series-obj)", "Theta + restore row norms"],
      ["var(--muted)", "Same error, shuffled randomly"],
    ].map(([col, text]) => {
      const sw = s("svg", { class: "theta-swatch-svg", viewBox: "0 0 20 12", "aria-hidden": "true" },
        s("rect", { x: 2, y: 1.5, width: 16, height: 9, rx: 1.5, fill: col, opacity: 0.9 }));
      return h("li", {}, sw, h("span", { text }));
    }),
  );

  const root = h("div", { class: "viz viz-chart" }, legend, svg, tip);
  host.append(root);

  function draw() {
    const w = Math.max(280, Math.round(svg.parentElement.clientWidth));
    const hgt = Math.round(clamp(w * 0.42, 230, 305));
    const m = { left: 38, right: 16, top: 18, bottom: 42 };
    const y = (v) => hgt - m.bottom - (v / 95) * (hgt - m.top - m.bottom);
    svg.setAttribute("viewBox", `0 0 ${w} ${hgt}`);
    svg.setAttribute("width", w); svg.setAttribute("height", hgt);
    hits = [];
    const kids = [];

    for (const tk of [0, 20, 40, 60, 80]) {
      kids.push(s("line", { class: "viz-grid", x1: m.left, x2: w - m.right, y1: y(tk), y2: y(tk) }));
      kids.push(s("text", { class: "viz-tick", x: m.left - 8, y: y(tk), "text-anchor": "end", "dominant-baseline": "central", text: `${tk}%` }));
    }
    const yOrig = y(ve.orig);
    kids.push(s("line", { x1: m.left, x2: w - m.right, y1: yOrig, y2: yOrig, stroke: "var(--muted)", "stroke-dasharray": "5 3", "stroke-width": 1.3 }));
    kids.push(s("text", { class: "viz-tick", x: m.left + 4, y: yOrig - 7, text: `Original ViT-S (${ve.orig.toFixed(1)}%)` }));

    const slotW = (w - m.left - m.right) / ve.sizes.length;
    ve.sizes.forEach((sz, gi) => {
      const gx = m.left + gi * slotW;
      const inner = slotW * 0.72;
      const bw = inner / 3;
      const x0 = gx + (slotW - inner) / 2;
      const shrinkPct = Math.round((1 - 1 / sz.shrink_c) * 100);
      const gap = sz.shuffled - sz.theta;
      const recPct = Math.round(((sz.rownorm - sz.theta) / gap) * 100);
      const cols = [
        ["Theta decoded", sz.theta, "var(--series-ours)"],
        ["Theta + row norms", sz.rownorm, "var(--series-obj)"],
        ["Same error, shuffled", sz.shuffled, "var(--muted)"],
      ];
      cols.forEach(([lbl, val, fill], ci) => {
        const bx = x0 + ci * bw + 2;
        const ww = Math.max(10, bw - 4);
        const top = y(val);
        const bh = Math.max(1, y(0) - top);
        kids.push(s("rect", { x: bx, y: top, width: ww, height: bh, rx: 1.5, fill, opacity: ci === 2 ? 0.65 : 0.9 }));
        if (val > 78) {
          kids.push(s("text", { x: bx + ww / 2, y: top + 14, "text-anchor": "middle", style: "fill:var(--paper);font-size:11px;font-weight:600", text: `${val.toFixed(1)}%` }));
        } else {
          kids.push(s("text", { class: "viz-name", x: bx + ww / 2, y: top - 6, "text-anchor": "middle", text: `${val.toFixed(1)}%` }));
        }
        if (ci === 0 && bh > 36) {
          kids.push(s("text", { x: bx + ww / 2, y: top + bh / 2, "text-anchor": "middle", "dominant-baseline": "central", style: "fill:var(--paper);font-size:11px;font-weight:600", text: `−${gap.toFixed(1)} pp` }));
        }
        hits.push({
          x: bx, y: top, w: ww, h: bh, cx: bx + ww / 2,
          title: `${sz.label} · ${lbl}`,
          val: `${val.toFixed(1)}% accuracy (gap vs. random error: −${gap.toFixed(1)} pp)`,
          extra: `Avg row norm −${shrinkPct}% · norm rescaling recovers ${recPct}% of the gap`,
        });
      });
      kids.push(s("text", { class: "viz-name", x: gx + slotW / 2, y: hgt - 24, "text-anchor": "middle", text: sz.label }));
      kids.push(s("text", { class: "viz-tick", x: gx + slotW / 2, y: hgt - 10, "text-anchor": "middle", text: `(norm −${shrinkPct}%)` }));
    });
    svg.replaceChildren(...kids);
  }

  const move = (e) => {
    const box = svg.getBoundingClientRect();
    const px = e.clientX - box.left;
    const py = e.clientY - box.top;
    const hit = hits.find((b) => px >= b.x - 4 && px <= b.x + b.w + 4 && py >= b.y - 8 && py <= b.y + b.h + 4);
    if (hit) placeTip(root, svg, tip, hit.cx, hit.y, [h("strong", { text: hit.title }), h("span", { text: hit.val }), h("span", { text: hit.extra })]);
    else tip.hidden = true;
  };
  svg.addEventListener("pointermove", move);
  svg.addEventListener("pointerdown", move);
  svg.addEventListener("pointerleave", () => { tip.hidden = true; });

  const observer = new ResizeObserver(draw);
  observer.observe(root);
  whenDone(() => observer.disconnect());
}
