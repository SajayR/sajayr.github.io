// Minimal two-panel interactive SVG chart (zero buttons, modeled directly on chart.js):
//   Panel A: Reconstruction R² across 200M -> 1B -> 3B (coin flips, 50k real models, Gaussian noise, normal cat)
//   Panel B: Quantizing Theta-3B latents (real GPT-2 layer vs. matched white noise)
import { clamp, getJson, h, s } from "./util.js";

const M_A = { left: 34, right: 86, top: 14, bottom: 34 };
const M_B = { left: 34, right: 16, top: 14, bottom: 42 };

function marker(shape, x, y, r) {
  if (shape === "square") return s("rect", { x: x - r * 0.86, y: y - r * 0.86, width: r * 1.72, height: r * 1.72 });
  if (shape === "diamond") return s("path", { d: `M${x} ${y - r * 1.18}L${x + r * 1.18} ${y}L${x} ${y + r * 1.18}L${x - r * 1.18} ${y}Z` });
  return s("circle", { cx: x, cy: y, r });
}

export default async function mount(figure, host, whenDone) {
  const data = await getJson(figure.dataset.meta);
  const seriesA = data.scaling.filter((ser) => ser.id !== "unif");
  let activeSeries = null;

  const tip = h("div", { class: "viz-tip", role: "status", hidden: true });
  const svgA = s("svg", { class: "viz-plot", role: "presentation" });
  const svgB = s("svg", { class: "viz-plot", role: "presentation" });
  let marksA = [];
  let marksB = [];

  const legendItems = seriesA.map((ser) => {
    const sample = s("svg", { class: "viz-line-sample", viewBox: "0 0 34 12", "aria-hidden": "true" },
      s("line", { x1: 1, y1: 6, x2: 33, y2: 6, class: "viz-series-line", "stroke-dasharray": ser.dashed ? "5 3" : null }),
      marker(ser.marker, 17, 6, 3.5));
    sample.style.setProperty("--series", `var(--series-${ser.color})`);
    const item = h("li", { tabindex: "0" }, sample, h("span", { text: ser.label }));
    const set = (on) => () => highlightA(on ? ser.id : null);
    item.addEventListener("pointerenter", set(true));
    item.addEventListener("pointerleave", set(false));
    item.addEventListener("focus", set(true));
    item.addEventListener("blur", set(false));
    return item;
  });

  const root = h("div", { class: "viz viz-chart" },
    h("ul", { class: "viz-chart-legend theta-compact-legend" }, legendItems),
    h("div", { class: "viz-chart-panels" },
      h("section", { class: "viz-chart-panel" },
        h("p", { class: "viz-title", text: "Reconstruction R² across scale" }),
        svgA),
      h("section", { class: "viz-chart-panel" },
        h("p", { class: "viz-title", text: "Quantizing latents: GPT-2 vs. white noise" }),
        svgB)),
    tip);
  host.append(root);

  function drawA() {
    const width = Math.max(250, Math.round(svgA.parentElement.clientWidth));
    const height = Math.round(clamp(width * 0.62, 230, 300));
    const x = (i) => M_A.left + (i / 2) * (width - M_A.left - M_A.right);
    const y = (v) => height - M_A.bottom - ((v - 0.45) / (0.98 - 0.45)) * (height - M_A.top - M_A.bottom);
    svgA.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svgA.setAttribute("width", width);
    svgA.setAttribute("height", height);
    marksA = [];
    const kids = [];

    for (const tick of [0.5, 0.6, 0.7, 0.8, 0.9]) {
      kids.push(s("line", { class: "viz-grid", x1: M_A.left, x2: width - M_A.right, y1: y(tick), y2: y(tick) }));
      kids.push(s("text", { class: "viz-tick", x: M_A.left - 8, y: y(tick), "text-anchor": "end", "dominant-baseline": "central", text: tick.toFixed(1) }));
    }
    const ySvd = y(data.svd_ceiling);
    kids.push(s("line", { x1: M_A.left, x2: width - M_A.right, y1: ySvd, y2: ySvd, stroke: "var(--muted)", "stroke-dasharray": "3 3", "stroke-width": 1.2, opacity: 0.7 }));
    kids.push(s("text", { class: "viz-tick", x: width - M_A.right - 2, y: ySvd + 13, "text-anchor": "end", text: `Linear 2× SVD (${data.svd_ceiling.toFixed(2)})` }));

    data.models.forEach((lbl, i) => {
      kids.push(s("text", { class: "viz-tick", x: x(i), y: height - M_A.bottom + 17, "text-anchor": "middle", text: lbl }));
    });

    const endDy = { coin: 0, models: -3, gauss: 6, cat: 0 };
    const shortName = { coin: "Coin", models: "50k", gauss: "Noise", cat: "Cat" };
    for (const ser of [...seriesA].reverse()) {
      const pts = ser.values.map((v, i) => [x(i), y(v)]);
      const grp = s("g", { class: "viz-series", "data-series": ser.id });
      grp.style.setProperty("--series", `var(--series-${ser.color})`);
      grp.append(s("polyline", {
        class: "viz-series-line",
        points: pts.map((p) => p.join(",")).join(" "),
        "stroke-dasharray": ser.dashed ? "6 4" : null,
        "stroke-width": 2.2,
      }));
      pts.forEach(([px, py], i) => {
        const mk = marker(ser.marker, px, py, 4.4);
        mk.setAttribute("class", "viz-mark");
        grp.append(mk);
        marksA.push({ ser, i, px, py, mk });
      });
      const [lx, ly] = pts[2];
      grp.append(s("text", {
        class: ser.id === "cat" ? "viz-name viz-name-ours" : "viz-name",
        x: lx + 9, y: ly + (endDy[ser.id] || 0),
        "dominant-baseline": "central",
        text: `${ser.values[2].toFixed(2)} ${shortName[ser.id]}`,
      }));
      kids.push(grp);
    }
    svgA.replaceChildren(...kids);
  }

  function drawB() {
    const width = Math.max(250, Math.round(svgB.parentElement.clientWidth));
    const height = Math.round(clamp(width * 0.62, 230, 300));
    const xs = data.quant_bits;
    const xSub = data.quant_bw;
    const x = (i) => M_B.left + (i / (xs.length - 1)) * (width - M_B.left - M_B.right);
    const y = (v) => height - M_B.bottom - (v / 0.94) * (height - M_B.top - M_B.bottom);

    svgB.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svgB.setAttribute("width", width);
    svgB.setAttribute("height", height);
    marksB = [];
    const kids = [];

    for (const tick of [0.0, 0.2, 0.4, 0.6, 0.8]) {
      kids.push(s("line", { class: "viz-grid", x1: M_B.left, x2: width - M_B.right, y1: y(tick), y2: y(tick) }));
      kids.push(s("text", { class: "viz-tick", x: M_B.left - 8, y: y(tick), "text-anchor": "end", "dominant-baseline": "central", text: tick.toFixed(1) }));
    }
    xs.forEach((lbl, i) => {
      kids.push(s("text", { class: "viz-tick", x: x(i), y: height - M_B.bottom + 15, "text-anchor": "middle", text: `${lbl}b` }));
      kids.push(s("text", { class: "viz-tick", x: x(i), y: height - M_B.bottom + 29, "text-anchor": "middle", opacity: 0.72, text: `(${xSub[i]} b/w)` }));
    });

    const pair = [
      { id: "gpt2", name: "GPT-2 mlp.c_fc", color: "obj", marker: "circle", dashed: false, vals: data.quant_gpt2 },
      { id: "noise", name: "White noise", color: "uiid", marker: "square", dashed: true, vals: data.quant_noise },
    ];
    for (const ser of pair) {
      const pts = ser.vals.map((v, i) => [x(i), y(v)]);
      const grp = s("g", { class: "viz-series" });
      grp.style.setProperty("--series", `var(--series-${ser.color})`);
      grp.append(s("polyline", { class: "viz-series-line", points: pts.map((p) => p.join(",")).join(" "), "stroke-dasharray": ser.dashed ? "6 4" : null, "stroke-width": 2.3 }));
      pts.forEach(([px, py], i) => {
        const mk = marker(ser.marker, px, py, 4.4);
        mk.setAttribute("class", "viz-mark");
        grp.append(mk);
        marksB.push({ i, px, py, xLabel: `${xs[i]}-bit (${xSub[i]} b/w)`, gpt: data.quant_gpt2[i], noi: data.quant_noise[i] });
      });
      kids.push(grp);
    }

    const lx = M_B.left + 10;
    const ly = height - M_B.bottom - 38;
    pair.forEach((ser, idx) => {
      const g = s("g", {});
      g.style.setProperty("--series", `var(--series-${ser.color})`);
      const cy = ly + idx * 17;
      g.append(s("line", { x1: lx, y1: cy, x2: lx + 20, y2: cy, class: "viz-series-line", "stroke-dasharray": ser.dashed ? "4 3" : null }));
      const mk = marker(ser.marker, lx + 10, cy, 3.2);
      mk.setAttribute("class", "viz-mark");
      g.append(mk);
      g.append(s("text", { class: "viz-name", x: lx + 27, y: cy, "dominant-baseline": "central", text: ser.name }));
      kids.push(g);
    });
    svgB.replaceChildren(...kids);
  }

  function highlightA(seriesId, index = null) {
    activeSeries = seriesId;
    for (const grp of svgA.querySelectorAll(".viz-series")) {
      grp.classList.toggle("viz-dim", !!seriesId && grp.dataset.series !== seriesId);
    }
    for (const m of marksA) {
      m.mk.classList.toggle("viz-mark-active", !!seriesId && index != null && m.ser.id === seriesId && m.i === index);
    }
    legendItems.forEach((item, i) => item.classList.toggle("viz-dim", !!seriesId && seriesA[i].id !== seriesId));
  }

  function showTipAt(svg, px, py, lines) {
    tip.replaceChildren(...lines);
    tip.hidden = false;
    const base = root.getBoundingClientRect();
    const plot = svg.getBoundingClientRect();
    const left = clamp(plot.left - base.left + px, tip.offsetWidth / 2 + 4, base.width - tip.offsetWidth / 2 - 4);
    tip.style.left = `${left}px`;
    tip.style.top = `${plot.top - base.top + py - 14}px`;
  }

  const bindHover = (svg, getMarks, onHit, onClear) => {
    const move = (e) => {
      const box = svg.getBoundingClientRect();
      const px = e.clientX - box.left;
      const py = e.clientY - box.top;
      let best = null;
      for (const m of getMarks()) {
        const d = Math.hypot(m.px - px, m.py - py);
        if (d < 34 && (!best || d < best.d)) best = { m, d };
      }
      if (best) onHit(best.m);
      else onClear();
    };
    svg.addEventListener("pointermove", move);
    svg.addEventListener("pointerdown", move);
    svg.addEventListener("pointerleave", onClear);
  };

  bindHover(svgA, () => marksA,
    (m) => {
      highlightA(m.ser.id, m.i);
      showTipAt(svgA, m.px, m.py, [
        h("strong", { text: m.ser.label }),
        h("span", { text: `${data.models[m.i]}: R² = ${m.ser.values[m.i].toFixed(3)}` }),
      ]);
    },
    () => { if (activeSeries) highlightA(null); tip.hidden = true; },
  );

  bindHover(svgB, () => marksB,
    (m) => {
      showTipAt(svgB, m.px, m.py, [
        h("strong", { text: m.xLabel }),
        h("span", { text: `GPT-2: ${m.gpt.toFixed(3)}  ·  White noise: ${m.noi.toFixed(3)}` }),
      ]);
    },
    () => { tip.hidden = true; },
  );

  const redraw = () => { drawA(); drawB(); highlightA(null); tip.hidden = true; };
  const observer = new ResizeObserver(redraw);
  observer.observe(root);
  whenDone(() => observer.disconnect());
}
