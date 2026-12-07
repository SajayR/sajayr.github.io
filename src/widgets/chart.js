// The accuracy chart: two panels sharing the x axis (tokens per frame), five series. Drawn as SVG at the size it is
// shown, so the type is the page's own type and stays sharp. Hovering a point names it and marks the same run in the
// other panel. Colours come from the --series-* variables in styles.css, which the dark theme replaces.
import { clamp, getJson, h, s } from "./util.js";

const MARGIN = { left: 32, right: 16, top: 12, bottom: 40 };
// Where each series is named, in px from the last point of its line: dx, dy, text-anchor.
const NAME_AT = {
  uiid: [0, 16, "middle"],
  riid: [4, 16, "middle"],
  obj: [11, -3, "start"],
  "obj-tile": [11, 10, "start"],
  quadtree: [-13, -12, "end"],
};

function marker(shape, x, y, r) {
  if (shape === "square") return s("rect", { x: x - r * 0.88, y: y - r * 0.88, width: r * 1.76, height: r * 1.76 });
  if (shape === "diamond") return s("path", { d: `M${x} ${y - r * 1.2}L${x + r * 1.2} ${y}L${x} ${y + r * 1.2}L${x - r * 1.2} ${y}Z` });
  if (shape === "triangle") return s("path", { d: `M${x} ${y - r * 1.15}L${x + r * 1.1} ${y + r * 0.85}L${x - r * 1.1} ${y + r * 0.85}Z` });
  return s("circle", { cx: x, cy: y, r });
}

export default async function mount(figure, host, whenDone) {
  const data = await getJson(figure.dataset.meta);
  const fmt = (v) => v.toFixed(1);
  let active = null; // { series, index } under the pointer, or { series } from the legend

  const tip = h("div", { class: "viz-tip", role: "status", hidden: true });
  const panels = data.panels.map((panel) => ({ ...panel, svg: s("svg", { class: "viz-plot", role: "presentation" }), marks: [] }));
  const legendItems = data.series.map((series) => {
    const sample = s("svg", { class: "viz-line-sample", viewBox: "0 0 34 12", "aria-hidden": "true" },
      s("line", { x1: 1, y1: 6, x2: 33, y2: 6, class: "viz-series-line", "stroke-dasharray": series.dashed ? "5 3" : null }),
      marker(series.marker, 17, 6, 3.6));
    sample.style.setProperty("--series", `var(--series-${series.color})`);
    const item = h("li", { tabindex: "0" }, sample, h("span", { text: series.label }));
    const set = (on) => () => highlight(on ? { series: series.id } : null);
    item.addEventListener("pointerenter", set(true));
    item.addEventListener("pointerleave", set(false));
    item.addEventListener("focus", set(true));
    item.addEventListener("blur", set(false));
    return item;
  });

  // The same numbers as a table, for readers who do not see the chart.
  const table = h("table", { class: "visually-hidden" },
    h("caption", { text: figure.getAttribute("aria-label") || "Accuracy against tokens per frame" }),
    h("thead", {}, h("tr", {}, ["Policy", "Tokens per frame", ...data.panels.map((p) => p.unit)].map((text) => h("th", { scope: "col", text })))),
    h("tbody", {}, data.series.flatMap((series) =>
      series.points.map((point) => h("tr", {}, h("th", { scope: "row", text: series.label }), point.map((value) => h("td", { text: String(value) })))))));

  const root = h("div", { class: "viz viz-chart" },
    h("ul", { class: "viz-chart-legend" }, legendItems),
    h("div", { class: "viz-chart-panels" }, panels.map((panel) =>
      h("section", { class: "viz-chart-panel" },
        h("p", { class: "viz-title", text: panel.title }),
        h("p", { class: "viz-sub", text: panel.unit }),
        panel.svg))),
    tip, table);
  host.append(root);

  function draw(panel) {
    const width = Math.max(240, Math.round(panel.svg.parentElement.clientWidth));
    const height = Math.round(clamp(width * 0.62, 230, 330));
    const x = (v) => MARGIN.left + ((v - data.x.min) / (data.x.max - data.x.min)) * (width - MARGIN.left - MARGIN.right);
    const y = (v) => height - MARGIN.bottom - ((v - panel.min) / (panel.max - panel.min)) * (height - MARGIN.top - MARGIN.bottom);
    panel.svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    panel.svg.setAttribute("width", width);
    panel.svg.setAttribute("height", height);
    panel.marks = [];
    const kids = [];
    for (const tick of panel.ticks) {
      kids.push(s("line", { class: "viz-grid", x1: MARGIN.left, x2: width - MARGIN.right, y1: y(tick), y2: y(tick) }));
      kids.push(s("text", { class: "viz-tick", x: MARGIN.left - 9, y: y(tick), "text-anchor": "end", "dominant-baseline": "central", text: tick }));
    }
    for (const tick of data.x.ticks) {
      kids.push(s("text", { class: "viz-tick", x: x(tick), y: height - MARGIN.bottom + 17, "text-anchor": "middle", text: tick }));
    }
    kids.push(s("text", { class: "viz-axis", x: (MARGIN.left + width - MARGIN.right) / 2, y: height - 4, "text-anchor": "middle", text: data.x.label }));
    // Our line last, so it is on top where lines cross.
    for (const series of [...data.series].reverse()) {
      const ours = series.id === "quadtree";
      const pts = series.points.map((p) => [x(p[0]), y(p[panel.key])]);
      const group = s("g", { class: "viz-series", "data-series": series.id });
      group.style.setProperty("--series", `var(--series-${series.color})`);
      group.append(s("polyline", { class: "viz-series-line", points: pts.map((p) => p.join(",")).join(" "), "stroke-dasharray": series.dashed ? "6 4" : null, "stroke-width": series.dashed ? 1.6 : 2.2 }));
      pts.forEach(([px, py], index) => {
        const mark = marker(series.marker, px, py, ours ? 4.8 : 4.4);
        mark.setAttribute("class", "viz-mark");
        group.append(mark);
        panel.marks.push({ series, index, px, py, mark });
      });
      const [lx, ly] = pts.at(-1);
      const [dx, dy, anchor] = NAME_AT[series.id];
      group.append(s("text", { class: ours ? "viz-name viz-name-ours" : "viz-name", x: lx + dx, y: ly + dy, "text-anchor": anchor, "dominant-baseline": "central", text: series.name }));
      // A few values in plain sight: both ends of our line, and the one-glimpse detector point next to its start.
      const value = (index, ddx, ddy, end) => group.append(s("text", { class: ours ? "viz-value viz-name-ours" : "viz-value", x: pts[index][0] + ddx, y: pts[index][1] + ddy, "text-anchor": end, "dominant-baseline": "central", text: fmt(series.points[index][panel.key]) }));
      const roomy = width >= 420; // on a narrow plot the first points sit against the axis: no room for a value there
      if (ours) {
        if (roomy) value(0, -9, panel.key === 1 ? 7 : -7, "end");
        value(pts.length - 1, 10, 0, "start");
      }
      if (series.id === "obj" && roomy) value(0, -9, panel.key === 1 ? -8 : 0, "end");
      kids.push(group);
    }
    panel.svg.replaceChildren(...kids);
  }

  function highlight(next) {
    active = next;
    for (const panel of panels) {
      for (const group of panel.svg.querySelectorAll(".viz-series")) {
        group.classList.toggle("viz-dim", !!active && group.dataset.series !== active.series);
      }
      for (const m of panel.marks) {
        m.mark.classList.toggle("viz-mark-active", !!active && active.index != null && m.series.id === active.series && m.index === active.index);
      }
    }
    legendItems.forEach((item, i) => item.classList.toggle("viz-dim", !!active && data.series[i].id !== active.series));
  }

  function showTip(panel, m) {
    const point = m.series.points[m.index];
    tip.replaceChildren(
      h("strong", { text: m.series.name }),
      h("span", { text: `${Math.round(point[0])} tokens per frame` }),
      h("span", { text: data.panels.map((p) => `${p.short} ${fmt(point[p.key])}`).join("  ·  ") }));
    tip.hidden = false;
    const base = root.getBoundingClientRect();
    const plot = panel.svg.getBoundingClientRect();
    const left = clamp(plot.left - base.left + m.px, tip.offsetWidth / 2 + 4, base.width - tip.offsetWidth / 2 - 4);
    tip.style.left = `${left}px`;
    tip.style.top = `${plot.top - base.top + m.py - 14}px`;
  }

  for (const panel of panels) {
    const nearest = (event) => {
      const box = panel.svg.getBoundingClientRect();
      const px = event.clientX - box.left;
      const py = event.clientY - box.top;
      let best = null;
      for (const m of panel.marks) {
        const d = Math.hypot(m.px - px, m.py - py);
        if (d < 30 && (!best || d < best.d)) best = { m, d };
      }
      if (best) {
        highlight({ series: best.m.series.id, index: best.m.index });
        showTip(panel, best.m);
      } else if (active) {
        highlight(null);
        tip.hidden = true;
      }
    };
    panel.svg.addEventListener("pointermove", nearest);
    panel.svg.addEventListener("pointerdown", nearest);
    panel.svg.addEventListener("pointerleave", () => {
      highlight(null);
      tip.hidden = true;
    });
  }

  const redraw = () => {
    panels.forEach(draw);
    highlight(null);
    tip.hidden = true;
  };
  const observer = new ResizeObserver(redraw);
  observer.observe(root);
  whenDone(() => observer.disconnect());
}
