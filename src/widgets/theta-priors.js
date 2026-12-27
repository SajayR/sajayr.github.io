// Minimal, clean Memorization vs. Two Real Priors widget (Section 4):
//   Panel A: ViT-B/16 (google/vit-base vs. facebook/vit-mae-base) with ONE tiny 1B / 3B toggle
//   Panel B: ImageNet ResNet-18 layer4 3x3 conv smoothness (zero buttons)
//   Panel C: ViT-S update vs. init OLS slopes at 3B (zero buttons)
import { clamp, getJson, h, s } from "./util.js";

export default async function mount(figure, host, whenDone) {
  const data = await getJson(figure.dataset.meta);
  let vitSize = "theta-1B";
  const tip = h("div", { class: "viz-tip", role: "status", hidden: true });
  const svgA = s("svg", { class: "viz-plot", role: "presentation" });
  const svgB = s("svg", { class: "viz-plot", role: "presentation" });
  const svgC = s("svg", { class: "viz-plot", role: "presentation" });
  let hitsA = [];
  let hitsB = [];
  let hitsC = [];

  const vitSizeBtns = [["theta-1B", "1B"], ["theta-3B", "3B"]].map(([id, text]) => {
    const b = h("button", { type: "button", text });
    b.addEventListener("click", () => { vitSize = id; renderA(); tip.hidden = true; });
    return [id, b];
  });

  const root = h("div", { class: "viz viz-chart" },
    h("div", { class: "theta-priors-top" },
      h("section", { class: "viz-chart-panel" },
        h("div", { class: "theta-panel-head" },
          h("p", { class: "viz-title", text: "A. Memorization on ViT-B/16" }),
          h("div", { class: "viz-switch theta-mini-switch", role: "group", "aria-label": "Theta size" }, vitSizeBtns.map(([, b]) => b))),
        svgA)),
    h("div", { class: "viz-chart-panels theta-priors-bot" },
      h("section", { class: "viz-chart-panel" },
        h("p", { class: "viz-title", text: "B. Prior #1: 3×3 conv smoothness (shrinks)" }),
        svgB),
      h("section", { class: "viz-chart-panel" },
        h("p", { class: "viz-title", text: "C. Prior #2: prefers learned updates (3B)" }),
        svgC)),
    tip);
  host.append(root);

  const placeTip = (svg, px, py, lines) => {
    tip.replaceChildren(...lines);
    tip.hidden = false;
    const base = root.getBoundingClientRect();
    const plot = svg.getBoundingClientRect();
    const left = clamp(plot.left - base.left + px, tip.offsetWidth / 2 + 4, base.width - tip.offsetWidth / 2 - 4);
    tip.style.left = `${left}px`;
    tip.style.top = `${plot.top - base.top + py - 12}px`;
  };

  function renderA() {
    vitSizeBtns.forEach(([id, b]) => b.setAttribute("aria-pressed", String(id === vitSize)));
    const szLbl = vitSize.replace("theta-", "Theta-");
    const vg = data.vit_b16[vitSize].google;
    const vm = data.vit_b16[vitSize].mae;

    const groups = [
      { title: "Google · All", d: vg, k: "ALL" },
      { title: "Google · Attn out", d: vg, k: "attn_out" },
      { title: "MAE · All", d: vm, k: "ALL" },
      { title: "MAE · Attn out", d: vm, k: "attn_out" },
    ];
    const barsDef = [
      ["real", "Original", "var(--series-obj)"],
      ["fn_perm", "Permuted neurons", "var(--series-ours)"],
      ["row_shuf", "Row-shuffled", "var(--muted)"],
    ];

    const w = Math.max(280, Math.round(svgA.parentElement.clientWidth));
    const hgt = Math.round(clamp(w * 0.29, 215, 265));
    const m = { left: 34, right: 14, top: 32, bottom: 42 };
    const y = (v) => hgt - m.bottom - (clamp(v, 0, 1.06) / 1.06) * (hgt - m.top - m.bottom);

    svgA.setAttribute("viewBox", `0 0 ${w} ${hgt}`);
    svgA.setAttribute("width", w); svgA.setAttribute("height", hgt);
    hitsA = [];
    const kids = [];

    for (const tk of [0, 0.2, 0.4, 0.6, 0.8, 1.0]) {
      kids.push(s("line", { class: "viz-grid", x1: m.left, x2: w - m.right, y1: y(tk), y2: y(tk) }));
      kids.push(s("text", { class: "viz-tick", x: m.left - 7, y: y(tk), "text-anchor": "end", "dominant-baseline": "central", text: tk.toFixed(1) }));
    }

    const midX = m.left + (w - m.left - m.right) / 2;
    kids.push(s("line", { x1: midX, x2: midX, y1: 6, y2: hgt - m.bottom, stroke: "var(--rule)", "stroke-dasharray": "4 3", "stroke-width": 1.3 }));
    kids.push(s("text", { class: "viz-name viz-name-ours", x: (m.left + midX) / 2, y: 14, "text-anchor": "middle", style: "fill:var(--accent)", text: "Seen on Hub (google/vit-base)" }));
    kids.push(s("text", { class: "viz-name", x: (midX + w - m.right) / 2, y: 14, "text-anchor": "middle", style: "fill:var(--series-riid);font-weight:600", text: "Separately pretrained (facebook/vit-mae-base)" }));

    const slotW = (w - m.left - m.right) / groups.length;
    groups.forEach((g, gi) => {
      const gx = m.left + gi * slotW;
      const inner = slotW * 0.72;
      const bw = inner / barsDef.length;
      const x0 = gx + (slotW - inner) / 2;
      barsDef.forEach(([bk, blbl, fill], bi) => {
        const val = g.d[bk][g.k];
        const bx = x0 + bi * bw + 2;
        const ww = Math.max(8, bw - 4);
        const top = y(val);
        const bh = Math.max(1, y(0) - top);
        kids.push(s("rect", { x: bx, y: top, width: ww, height: bh, rx: 1.5, fill, opacity: bk === "row_shuf" ? 0.6 : 0.9 }));
        kids.push(s("text", { class: "viz-name", x: bx + ww / 2, y: top - 6, "text-anchor": "middle", text: val.toFixed(2) }));
        hitsA.push({ x: bx, y: top, w: ww, h: bh, cx: bx + ww / 2, title: `${g.title} · ${blbl}`, val: `${szLbl} R² = ${val.toFixed(3)}` });
      });
      kids.push(s("text", { class: "viz-tick", x: gx + slotW / 2, y: hgt - 24, "text-anchor": "middle", text: g.title }));
    });

    const legStep = Math.min(148, (w - m.left - m.right) / barsDef.length);
    const legStart = m.left + Math.max(0, (w - m.left - m.right - legStep * barsDef.length) / 2);
    barsDef.forEach(([bk, blbl, fill], i) => {
      const lx = legStart + i * legStep;
      const ly = hgt - 8;
      kids.push(s("rect", { x: lx, y: ly - 4.5, width: 11, height: 9, rx: 1.5, fill, opacity: bk === "row_shuf" ? 0.6 : 0.9 }));
      kids.push(s("text", { class: "viz-tick", x: lx + 16, y: ly, "dominant-baseline": "central", text: blbl }));
    });
    svgA.replaceChildren(...kids);
  }

  function renderB() {
    const st = data.resnet18.stages.layer4_3x3;
    const w = Math.max(240, Math.round(svgB.parentElement.clientWidth));
    const hgt = Math.round(clamp(w * 0.64, 225, 280));
    const m = { left: 34, right: 34, top: 14, bottom: 42 };
    const x = (i) => m.left + (i / 2) * (w - m.left - m.right);
    const y = (v) => hgt - m.bottom - ((v - 0.40) / 0.56) * (hgt - m.top - m.bottom);

    svgB.setAttribute("viewBox", `0 0 ${w} ${hgt}`);
    svgB.setAttribute("width", w); svgB.setAttribute("height", hgt);
    hitsB = [];
    const kids = [];

    for (const tk of [0.4, 0.5, 0.6, 0.7, 0.8, 0.9]) {
      kids.push(s("line", { class: "viz-grid", x1: m.left, x2: w - m.right, y1: y(tk), y2: y(tk) }));
      kids.push(s("text", { class: "viz-tick", x: m.left - 7, y: y(tk), "text-anchor": "end", "dominant-baseline": "central", text: tk.toFixed(1) }));
    }
    data.resnet18.models.forEach((lbl, i) => {
      kids.push(s("text", { class: "viz-tick", x: x(i), y: hgt - m.bottom + 15, "text-anchor": "middle", text: lbl }));
    });

    for (const ln of [
      { key: "row_shuf", color: "var(--series-uiid)", dashed: true, hollow: false },
      { key: "real", color: "var(--series-obj)", dashed: false, hollow: false },
      { key: "keep_3x3", color: "var(--series-riid)", dashed: true, hollow: true },
    ]) {
      const pts = st[ln.key].map((v, i) => [x(i), y(v)]);
      const grp = s("g", { class: "viz-series" });
      grp.style.setProperty("--series", ln.color);
      grp.append(s("polyline", { class: "viz-series-line", points: pts.map((p) => p.join(",")).join(" "), "stroke-dasharray": ln.dashed ? "5 4" : null, "stroke-width": ln.hollow ? 1.8 : 2.3 }));
      pts.forEach(([px, py], i) => {
        const mk = ln.hollow
          ? s("path", { d: `M${px} ${py - 5}L${px + 4.8} ${py + 3.6}L${px - 4.8} ${py + 3.6}Z`, fill: "var(--paper)", stroke: ln.color, "stroke-width": 1.8 })
          : s("circle", { cx: px, cy: py, r: 4.3, class: "viz-mark" });
        grp.append(mk);
        hitsB.push({ px, py, i });
      });
      kids.push(grp);
    }

    for (let i = 0; i < 3; i++) {
      const y1 = y(st.real[i]);
      const y2 = y(st.row_shuf[i]);
      const gap = st.real[i] - st.row_shuf[i];
      if (y2 - y1 > 14) kids.push(s("line", { x1: x(i), x2: x(i), y1: y1 + 6, y2: y2 - 6, stroke: "var(--series-riid)", "stroke-width": 1.4 }));
      kids.push(s("text", { class: "viz-name", x: x(i) + 7, y: (y1 + y2) / 2, "dominant-baseline": "central", style: "fill:var(--series-riid);font-weight:600", text: `+${gap.toFixed(2)}` }));
    }

    [["var(--series-obj)", "Real"], ["var(--series-riid)", "3×3 moved"], ["var(--series-uiid)", "Row-shuf"]].forEach(([col, txt], i) => {
      const lx = m.left + i * 86;
      const ly = hgt - 8;
      kids.push(s("line", { x1: lx, y1: ly, x2: lx + 14, y2: ly, stroke: col, "stroke-width": 2.2 }));
      kids.push(s("text", { class: "viz-tick", x: lx + 18, y: ly, "dominant-baseline": "central", text: txt }));
    });
    svgB.replaceChildren(...kids);
  }

  function renderC() {
    const iu = data.init_vs_update;
    const groups = [
      { label: "Real ViT-S\n(w₀ + Δw)", a: iu["real_w0+D"].pooled_a, b: iu["real_w0+D"].pooled_b, real: true },
      { label: "Control:\ntensor-shuf Δw", a: iu["ctrl_w0+D_tshuf"].pooled_a, b: iu["ctrl_w0+D_tshuf"].pooled_b, real: false },
      { label: "Control:\nrow-shuf Δw", a: iu["ctrl_w0+D_rshuf"].pooled_a, b: iu["ctrl_w0+D_rshuf"].pooled_b, real: false },
    ];

    const w = Math.max(240, Math.round(svgC.parentElement.clientWidth));
    const hgt = Math.round(clamp(w * 0.64, 225, 280));
    const m = { left: 36, right: 16, top: 18, bottom: 52 };
    const y = (v) => hgt - m.bottom - ((v - 0.70) / 0.23) * (hgt - m.top - m.bottom);

    svgC.setAttribute("viewBox", `0 0 ${w} ${hgt}`);
    svgC.setAttribute("width", w); svgC.setAttribute("height", hgt);
    hitsC = [];
    const kids = [];

    for (const tk of [0.70, 0.75, 0.80, 0.85, 0.90]) {
      kids.push(s("line", { class: "viz-grid", x1: m.left, x2: w - m.right, y1: y(tk), y2: y(tk) }));
      kids.push(s("text", { class: "viz-tick", x: m.left - 7, y: y(tk), "text-anchor": "end", "dominant-baseline": "central", text: tk.toFixed(2) }));
    }

    const slotW = (w - m.left - m.right) / groups.length;
    groups.forEach((g, i) => {
      const cx = m.left + (i + 0.5) * slotW;
      const dx = Math.min(20, slotW * 0.17);
      const ya = y(g.a);
      const yb = y(g.b);
      const col = g.real ? "var(--series-riid)" : "var(--muted)";
      const diff = g.b - g.a;

      kids.push(s("line", { x1: cx - dx, y1: ya, x2: cx + dx, y2: yb, stroke: col, "stroke-width": 2.4 }));
      kids.push(s("rect", { x: cx - dx - 4.2, y: ya - 4.2, width: 8.4, height: 8.4, fill: "var(--muted)", stroke: "var(--paper)", "stroke-width": 1.3 }));
      kids.push(s("circle", { cx: cx + dx, cy: yb, r: 4.8, fill: "var(--series-riid)", stroke: "var(--paper)", "stroke-width": 1.3 }));

      kids.push(s("text", { class: "viz-tick", x: cx - dx, y: ya + 15, "text-anchor": "middle", text: g.a.toFixed(3) }));
      kids.push(s("text", { class: "viz-name", x: cx + dx, y: yb - 11, "text-anchor": "middle", text: g.b.toFixed(3) }));
      kids.push(s("text", {
        class: "viz-name", x: cx, y: Math.min(ya, yb) - 27, "text-anchor": "middle",
        style: g.real ? "fill:var(--series-riid);font-weight:600" : "fill:var(--muted)",
        text: `Δ = ${diff >= 0 ? "+" : "−"}${Math.abs(diff).toFixed(3)}`,
      }));
      const [l1, l2] = g.label.split("\n");
      kids.push(s("text", { class: "viz-tick", x: cx, y: hgt - 32, "text-anchor": "middle", text: l1 }));
      kids.push(s("text", { class: "viz-tick", x: cx, y: hgt - 19, "text-anchor": "middle", text: l2 }));
      hitsC.push({ cx, y: Math.min(ya, yb), g, diff });
    });

    const ly = hgt - 5;
    kids.push(s("rect", { x: m.left, y: ly - 4, width: 7, height: 7, fill: "var(--muted)" }));
    kids.push(s("text", { class: "viz-tick", x: m.left + 11, y: ly, "dominant-baseline": "central", text: "Init (w₀)" }));
    kids.push(s("circle", { cx: m.left + 84, cy: ly, r: 3.8, fill: "var(--series-riid)" }));
    kids.push(s("text", { class: "viz-tick", x: m.left + 92, y: ly, "dominant-baseline": "central", text: "Update (Δw)" }));
    svgC.replaceChildren(...kids);
  }

  svgA.addEventListener("pointermove", (e) => {
    const box = svgA.getBoundingClientRect();
    const px = e.clientX - box.left;
    const py = e.clientY - box.top;
    const hit = hitsA.find((b) => px >= b.x - 3 && px <= b.x + b.w + 3 && py >= b.y - 6 && py <= b.y + b.h + 4);
    if (hit) placeTip(svgA, hit.cx, hit.y, [h("strong", { text: hit.title }), h("span", { text: hit.val })]);
    else tip.hidden = true;
  });
  svgA.addEventListener("pointerleave", () => { tip.hidden = true; });

  svgB.addEventListener("pointermove", (e) => {
    const box = svgB.getBoundingClientRect();
    const px = e.clientX - box.left;
    const py = e.clientY - box.top;
    let best = null;
    for (const p of hitsB) {
      const d = Math.hypot(p.px - px, p.py - py);
      if (d < 34 && (!best || d < best.d)) best = { p, d };
    }
    if (best) {
      const st = data.resnet18.stages.layer4_3x3;
      const i = best.p.i;
      placeTip(svgB, best.p.px, best.p.py, [
        h("strong", { text: `ResNet-18 layer4 · Theta-${data.resnet18.models[i]}` }),
        h("span", { text: `Real ${st.real[i].toFixed(3)} · 3×3 moved ${st.keep_3x3[i].toFixed(3)} · Scrambled ${st.row_shuf[i].toFixed(3)}` }),
      ]);
    } else tip.hidden = true;
  });
  svgB.addEventListener("pointerleave", () => { tip.hidden = true; });

  svgC.addEventListener("pointermove", (e) => {
    const box = svgC.getBoundingClientRect();
    const px = e.clientX - box.left;
    let best = null;
    for (const hItem of hitsC) {
      const d = Math.abs(hItem.cx - px);
      if (d < 46 && (!best || d < best.d)) best = { hItem, d };
    }
    if (best) {
      const { cx, y, g, diff } = best.hItem;
      placeTip(svgC, cx, y, [
        h("strong", { text: g.label.replace("\n", " ") }),
        h("span", { text: `Init a = ${g.a.toFixed(3)} · Update b = ${g.b.toFixed(3)} (Δ = ${diff >= 0 ? "+" : "−"}${Math.abs(diff).toFixed(3)})` }),
      ]);
    } else tip.hidden = true;
  });
  svgC.addEventListener("pointerleave", () => { tip.hidden = true; });

  const redraw = () => { renderA(); renderB(); renderC(); tip.hidden = true; };
  const observer = new ResizeObserver(redraw);
  observer.observe(root);
  whenDone(() => observer.disconnect());
}
