// How one frame becomes a quadtree, in four panels, with the token budget on a dial. The page gets the frame, the two
// score maps (45 x 45 numbers each) and the order in which boxes are split; the layout for any budget is the 36
// starting boxes with the first k splits applied. That order was checked against the real layout code at every
// budget when it was exported (blog/export_widgets.py).
import { BOX, countBySide, drawBoxes, getJson, h, isDark, keepSharp, legend, loadImage, onTheme, s, watchVisible } from "./util.js";

// Page colour (low score) to the far end of the rust (high), per theme.
const HEAT = {
  light: ["#f4eae4", "#e8c4b3", "#c9785e", "#a84b32", "#5a2416"],
  dark: ["#1c1611", "#30201a", "#a75940", "#e38065", "#ffe1d9"],
};
const BUDGETS = [108, 144, 192, 264, 408];

function heatImage(packed, grid, stops) {
  const rgb = stops.map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
  const bytes = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0));
  const image = new ImageData(grid, grid);
  bytes.forEach((value, i) => {
    const t = (value / 255) * (rgb.length - 1);
    const a = rgb[Math.floor(t)];
    const b = rgb[Math.min(rgb.length - 1, Math.floor(t) + 1)];
    for (let c = 0; c < 3; c++) image.data[i * 4 + c] = a[c] + (b[c] - a[c]) * (t - Math.floor(t));
    image.data[i * 4 + 3] = 255;
  });
  const canvas = Object.assign(document.createElement("canvas"), { width: grid, height: grid });
  canvas.getContext("2d").putImageData(image, 0, 0);
  return canvas;
}

export default async function mount(figure, host, whenDone) {
  const [meta, frame] = await Promise.all([getJson(figure.dataset.meta), loadImage(figure.dataset.frame)]);
  const { scene, grid, splits } = meta;
  const cells = meta.root / 16; // a starting box is 8 cells of 16 px wide

  // layouts[k]: the boxes after k splits, as [x, y, side] in px. A box that lies wholly in the padding past the
  // frame's right or bottom edge is not a token.
  const layouts = [];
  const leaves = new Map();
  for (let y = 0; y < meta.roots; y++) for (let x = 0; x < meta.roots; x++) leaves.set(`${x * cells},${y * cells},${cells}`, [x * cells, y * cells, cells]);
  const snapshot = () => [...leaves.values()].filter(([x, y]) => x < grid && y < grid).map((b) => b.map((v) => v * 16));
  layouts.push(snapshot());
  for (const [x, y, side] of splits) {
    leaves.delete(`${x},${y},${side}`);
    const half = side / 2;
    for (const [dx, dy] of [[0, 0], [half, 0], [0, half], [half, half]]) leaves.set(`${x + dx},${y + dy},${half}`, [x + dx, y + dy, half]);
    layouts.push(snapshot());
  }
  const splitsFor = (tokens) => layouts.findIndex((boxes) => boxes.length >= tokens);

  let k = splitsFor(Number(figure.dataset.tokens || 108));
  let timer = null;

  const canvases = [0, 1, 2, 3].map(() => h("canvas", {}));
  const lastTitle = h("span", {});
  const titles = ["Start with 36 boxes of 128 px", "Edges and motion, per 16 px cell", "Weighted toward the centre", lastTitle];
  const slider = h("input", { type: "range", min: 0, max: splits.length, step: 1, value: k, "aria-label": "Token budget" });
  const readout = h("output", { class: "viz-readout" });
  const breakdown = h("span", {});
  const build = h("button", { type: "button", class: "viz-play viz-play-text" });
  const chips = BUDGETS.map((tokens) => {
    const chip = h("button", { type: "button", text: String(tokens) });
    chip.addEventListener("click", () => {
      stop();
      set(splitsFor(tokens));
    });
    return chip;
  });

  const root = h("div", { class: "viz viz-quadtree" },
    h("div", { class: "viz-grid4" }, canvases.map((canvas, i) =>
      h("div", { class: "viz-panel" },
        h("p", { class: "viz-title" }, h("b", { text: String(i + 1) }), titles[i]),
        h("div", { class: i === 3 ? "viz-tile viz-tile-ours" : "viz-tile" }, canvas)))),
    h("div", { class: "viz-controls" },
      build,
      h("span", { class: "viz-control-label", text: "Token budget" }),
      slider, readout,
      h("div", { class: "viz-switch", role: "group", "aria-label": "Budgets from the results" }, chips)),
    legend("Box side", [["fine", "16 px"], ["mid", "32 px"], ["coarse", "64 and 128 px"]]),
    h("p", { class: "viz-note" },
      h("span", { class: "theme-light", text: "Darker cells score higher (panels 2 and 3). " }),
      h("span", { class: "theme-dark", text: "Brighter cells score higher (panels 2 and 3). " }),
      "Panel 4: ", breakdown));
  host.append(root);

  let heat = null;
  const makeHeat = () => {
    const stops = HEAT[isDark() ? "dark" : "light"];
    heat = [heatImage(meta.edges, grid, stops), heatImage(meta.priority, grid, stops)];
  };
  makeHeat();

  function picture(canvas, boxes) {
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(frame, 0, 0, canvas.width, canvas.height);
    ctx.fillStyle = BOX.scrim;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawBoxes(ctx, boxes, canvas.width / scene);
  }
  function render() {
    const boxes = layouts[k];
    picture(canvases[0], layouts[0]);
    [1, 2].forEach((i) => {
      const ctx = canvases[i].getContext("2d");
      ctx.imageSmoothingEnabled = false; // each score is one crisp cell
      ctx.drawImage(heat[i - 1], 0, 0, canvases[i].width, canvases[i].height);
    });
    picture(canvases[3], boxes);
    lastTitle.textContent = k === 0 ? "No splits yet: 36 boxes" : `Split the top ${k}: ${boxes.length} boxes`;
    readout.textContent = `${boxes.length} tokens`;
    slider.value = k;
    slider.setAttribute("aria-valuetext", `${boxes.length} tokens`);
    breakdown.textContent = countBySide(boxes).map(([side, n]) => `${n} of ${side} px`).join(", ") + ".";
    chips.forEach((chip, i) => chip.setAttribute("aria-pressed", String(boxes.length === BUDGETS[i])));
  }
  const set = (next) => {
    k = next;
    render();
  };
  const label = (playing) => build.replaceChildren(
    s("svg", { viewBox: "0 0 16 16", "aria-hidden": "true" }, s("path", { d: playing ? "M3.5 2.5h3.2v11H3.5zM9.3 2.5h3.2v11H9.3z" : "M4 2.5v11l9.5-5.5z" })),
    playing ? "Stop" : "Build it");
  function stop() {
    clearInterval(timer);
    timer = null;
    label(false);
  }
  // Replay the splits one at a time, from the 36 starting boxes up to the budget on the dial.
  function play() {
    const target = k || splitsFor(108);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return set(target);
    const step = Math.max(1, Math.round(target / 48));
    set(0);
    label(true);
    timer = setInterval(() => {
      set(Math.min(target, k + step));
      if (k >= target) stop();
    }, 85);
  }
  build.addEventListener("click", () => (timer ? stop() : play()));
  slider.addEventListener("input", () => {
    stop();
    set(Number(slider.value));
  });
  label(false);

  whenDone(keepSharp(canvases, render));
  whenDone(onTheme(() => {
    makeHeat();
    render();
  }));
  // Build it once, the first time it scrolls into view.
  let played = false;
  whenDone(watchVisible(root, (visible) => {
    if (visible && !played) {
      played = true;
      play();
    }
  }));
  whenDone(stop);
}
