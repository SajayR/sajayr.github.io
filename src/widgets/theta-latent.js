// Minimal, crisp Latent-Optimization widget (Section 3):
//   Panel A: 10-seed strip plot with ONE clean toggle (Main vs. Controls)
//   Panel B: Seed-2000 decoder gain trajectory (zero buttons — hover any point for gain, ||z||, and test accuracy)
import { clamp, getJson, h, s } from "./util.js";

const colVar = (name) => (name === "muted" ? "var(--muted)" : `var(--series-${name})`);

export default async function mount(figure, host, whenDone) {
  const data = await getJson(figure.dataset.meta);
  let leftTab = "core";
  const tip = h("div", { class: "viz-tip", role: "status", hidden: true });
  const svgA = s("svg", { class: "viz-plot", role: "presentation" });
  const svgB = s("svg", { class: "viz-plot", role: "presentation" });
  let rowHitsA = [];
  let ptHitsB = [];

  const leftBtns = [
    ["core", "Main"],
    ["controls", "Controls"],
  ].map(([id, text]) => {
    const b = h("button", { type: "button", text });
    b.addEventListener("click", () => { leftTab = id; renderA(); tip.hidden = true; });
    return [id, b];
  });

  const root = h("div", { class: "viz viz-chart" },
    h("div", { class: "theta-latent-grid" },
      h("section", { class: "viz-chart-panel" },
        h("div", { class: "theta-panel-head" },
          h("p", { class: "viz-title", text: "Steps to 66% test accuracy (10 seeds)" }),
          h("div", { class: "viz-switch theta-mini-switch", role: "group", "aria-label": "Method set" }, leftBtns.map(([, b]) => b))),
        svgA),
      h("section", { class: "viz-chart-panel" },
        h("p", { class: "viz-title", text: "Norm shell effect (seed 2000)" }),
        svgB)),
    tip);
  host.append(root);

  function renderA() {
    leftBtns.forEach(([id, b]) => b.setAttribute("aria-pressed", String(id === leftTab)));
    const rows = data[leftTab];
    const width = Math.max(300, Math.round(svgA.parentElement.clientWidth));
    const narrow = width < 460;
    const leftPad = narrow ? 136 : 196;
    const rightPad = narrow ? 16 : 126;
    const topPad = 14;
    const botPad = 34;
    const rowStep = 36;

    let yCursor = topPad + 12;
    const layout = [];
    let lastGroup = null;
    for (const r of rows) {
      if (lastGroup !== null && r.group !== lastGroup) yCursor += 16;
      if (r.group !== lastGroup) {
        layout.push({ type: "group", label: r.group, y: yCursor - 6 });
        yCursor += 22;
        lastGroup = r.group;
      }
      layout.push({ type: "row", row: r, y: yCursor });
      yCursor += rowStep;
    }
    const height = yCursor + botPad - 10;
    const maxSteps = leftTab === "controls" ? 10200 : 8600;
    const x = (v) => leftPad + (clamp(v, 0, maxSteps) / maxSteps) * (width - leftPad - rightPad);

    svgA.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svgA.setAttribute("width", width);
    svgA.setAttribute("height", height);
    rowHitsA = [];
    const kids = [];

    const ticks = leftTab === "controls" ? [0, 2000, 4000, 6000, 8000, 10000] : [0, 2000, 4000, 6000, 8000];
    for (const tk of ticks) {
      const tx = x(tk);
      kids.push(s("line", { class: "viz-grid", x1: tx, x2: tx, y1: topPad, y2: height - botPad }));
      kids.push(s("text", { class: "viz-tick", x: tx, y: height - botPad + 16, "text-anchor": "middle", text: tk === 0 ? "0" : `${tk / 1000}k` }));
    }
    kids.push(s("text", { class: "viz-axis", x: (leftPad + width - rightPad) / 2, y: height - 4, "text-anchor": "middle", text: "Training steps (lower is better)" }));

    for (const item of layout) {
      if (item.type === "group") {
        kids.push(s("text", { class: "viz-tick", x: leftPad, y: item.y, style: "font-size:10px;letter-spacing:0.04em;text-transform:uppercase;font-weight:600", text: item.label }));
        continue;
      }
      const { row, y } = item;
      const col = colVar(row.color);
      const isHi = row.color === "ours";
      if (isHi) {
        kids.push(s("rect", { x: leftPad, y: y - 13, width: width - leftPad - rightPad, height: 26, rx: 3, fill: "var(--accent)", opacity: 0.08 }));
      }
      const lbl = narrow && row.label.length > 21 ? row.label.slice(0, 20) + "…" : row.label;
      kids.push(s("text", { class: isHi ? "viz-name viz-name-ours" : "viz-name", x: leftPad - 10, y, "text-anchor": "end", "dominant-baseline": "central", text: lbl }));
      kids.push(s("line", { x1: x(Math.min(...row.steps)), x2: x(Math.max(...row.steps)), y1: y, y2: y, stroke: col, opacity: 0.28, "stroke-width": 2 }));

      const seen = new Map();
      for (const st of row.steps) {
        const bucket = Math.round(st / 140);
        const cnt = seen.get(bucket) || 0;
        seen.set(bucket, cnt + 1);
        const dy = cnt === 0 ? 0 : (cnt % 2 === 1 ? -1 : 1) * Math.ceil(cnt / 2) * 3.2;
        kids.push(s("circle", { cx: x(st), cy: y + dy, r: 3.4, fill: col, stroke: "var(--paper)", "stroke-width": 1, opacity: 0.9 }));
      }
      const xm = x(row.median);
      kids.push(s("line", { x1: xm, x2: xm, y1: y - 9, y2: y + 9, stroke: "var(--strong)", "stroke-width": 2.3 }));
      kids.push(s("text", {
        class: isHi ? "viz-value viz-name-ours" : "viz-value",
        x: xm, y: y - 13, "text-anchor": "middle",
        style: isHi ? "fill:var(--accent)" : null,
        text: Math.round(row.median).toLocaleString("en-US"),
      }));
      if (!narrow && row.note) {
        kids.push(s("text", { class: "viz-tick", x: width - rightPad + 10, y, "dominant-baseline": "central", style: isHi ? "fill:var(--accent);font-weight:500" : null, text: row.note }));
      }
      rowHitsA.push({ y, row, xm });
    }
    svgA.replaceChildren(...kids);
  }

  function renderB() {
    const width = Math.max(250, Math.round(svgB.parentElement.clientWidth));
    const height = Math.round(clamp(width * 0.92, 270, 355));
    const m = { left: 36, right: 16, top: 34, bottom: 38 };
    const x = (step) => m.left + (step / 4600) * (width - m.left - m.right);
    const y = (val) => height - m.bottom - (val / 1.40) * (height - m.top - m.bottom);

    svgB.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svgB.setAttribute("width", width);
    svgB.setAttribute("height", height);
    ptHitsB = [];
    const kids = [];

    for (const tk of [0, 0.3, 0.6, 0.9, 1.2]) {
      kids.push(s("line", { class: "viz-grid", x1: m.left, x2: width - m.right, y1: y(tk), y2: y(tk) }));
      kids.push(s("text", { class: "viz-tick", x: m.left - 7, y: y(tk), "text-anchor": "end", "dominant-baseline": "central", text: tk }));
    }
    for (const st of [0, 1000, 2000, 3000, 4000]) {
      kids.push(s("text", { class: "viz-tick", x: x(st), y: height - m.bottom + 16, "text-anchor": "middle", text: st === 0 ? "0" : `${st / 1000}k` }));
    }
    kids.push(s("text", { class: "viz-axis", x: (m.left + width - m.right) / 2, y: height - 4, "text-anchor": "middle", text: "Training step (gain rms Δw / rms Δz)" }));

    const x1500 = x(1500);
    kids.push(s("line", { x1: x1500, x2: x1500, y1: m.top, y2: height - m.bottom, stroke: "var(--muted)", "stroke-dasharray": "2 3", "stroke-width": 1.2 }));
    kids.push(s("text", { class: "viz-tick", x: x1500 + 5, y: m.top + 8, text: "shell off (1.5k)" }));

    const curves = [
      { key: "theta_plain", label: "Theta-200M plain", color: "var(--series-ours)", dashed: true },
      { key: "theta_shell", label: "Theta-200M + shell", color: "var(--series-riid)", dashed: false },
    ];
    curves.forEach((cv, i) => {
      const g = s("g", {});
      g.style.setProperty("--series", cv.color);
      const lx = m.left + i * Math.max(132, Math.round((width - m.left - m.right) * 0.48));
      g.append(s("line", { x1: lx, y1: 11, x2: lx + 16, y2: 11, class: "viz-series-line", "stroke-dasharray": cv.dashed ? "4 3" : null }));
      g.append(s("text", { class: "viz-name", x: lx + 22, y: 11, "dominant-baseline": "central", text: cv.label }));
      kids.push(g);

      const pts = data.trajectories[cv.key].map((row) => ({ step: row[0], row, px: x(row[0]), py: y(row[2]) }));
      const grp = s("g", { class: "viz-series" });
      grp.style.setProperty("--series", cv.color);
      grp.append(s("polyline", { class: "viz-series-line", points: pts.map((p) => `${p.px},${p.py}`).join(" "), "stroke-dasharray": cv.dashed ? "5 4" : null, "stroke-width": cv.key === "theta_shell" ? 2.4 : 2.0 }));
      pts.forEach((p) => {
        grp.append(s("circle", { cx: p.px, cy: p.py, r: 3.4, class: "viz-mark" }));
        ptHitsB.push({ ...p, cv });
      });
      kids.push(grp);
    });
    svgB.replaceChildren(...kids);
  }

  const placeTip = (svg, px, py, lines) => {
    tip.replaceChildren(...lines);
    tip.hidden = false;
    const base = root.getBoundingClientRect();
    const plot = svg.getBoundingClientRect();
    const left = clamp(plot.left - base.left + px, tip.offsetWidth / 2 + 4, base.width - tip.offsetWidth / 2 - 4);
    tip.style.left = `${left}px`;
    tip.style.top = `${plot.top - base.top + py - 14}px`;
  };

  svgA.addEventListener("pointermove", (e) => {
    const box = svgA.getBoundingClientRect();
    const py = e.clientY - box.top;
    let best = null;
    for (const hRow of rowHitsA) {
      const d = Math.abs(hRow.y - py);
      if (d < 16 && (!best || d < best.d)) best = { hRow, d };
    }
    if (best) {
      const { row, y, xm } = best.hRow;
      placeTip(svgA, xm, y, [
        h("strong", { text: row.label }),
        h("span", { text: `Median ${Math.round(row.median).toLocaleString("en-US")} steps (${Math.min(...row.steps).toLocaleString("en-US")}–${Math.max(...row.steps).toLocaleString("en-US")})` }),
      ]);
    } else tip.hidden = true;
  });
  svgA.addEventListener("pointerleave", () => { tip.hidden = true; });

  svgB.addEventListener("pointermove", (e) => {
    const box = svgB.getBoundingClientRect();
    const px = e.clientX - box.left;
    const py = e.clientY - box.top;
    let best = null;
    for (const p of ptHitsB) {
      const d = Math.hypot(p.px - px, p.py - py);
      if (d < 34 && (!best || d < best.d)) best = { p, d };
    }
    if (best) {
      const { step, row, cv, px: bx, py: by } = best.p;
      placeTip(svgB, bx, by, [
        h("strong", { text: `${cv.label} · step ${step.toLocaleString("en-US")}` }),
        h("span", { text: `Gain ${row[2].toFixed(2)}  ·  ‖z‖ ${row[1].toFixed(1)}  ·  Acc ${row[3].toFixed(1)}%` }),
      ]);
    } else tip.hidden = true;
  });
  svgB.addEventListener("pointerleave", () => { tip.hidden = true; });

  const redraw = () => { renderA(); renderB(); tip.hidden = true; };
  const observer = new ResizeObserver(redraw);
  observer.observe(root);
  whenDone(() => observer.disconnect());
}
