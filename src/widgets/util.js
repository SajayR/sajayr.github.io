// Shared pieces of the article figures that are drawn in the page ("widgets"). Plain DOM, no framework: an article is
// an HTML string, and each <figure data-widget="..."> in it is filled in by the module of that name (see index.js).

export const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));

function build(el, attrs, kids) {
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key === "text") el.textContent = value;
    else if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? "" : value);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
}
export const h = (tag, attrs = {}, ...kids) => build(document.createElement(tag), attrs, kids);
export const s = (tag, attrs = {}, ...kids) =>
  build(document.createElementNS("http://www.w3.org/2000/svg", tag), attrs, kids);

export const isDark = () => document.documentElement.dataset.theme === "dark";

// Call back when the site's theme changes. Returns the function that stops listening.
export function onTheme(callback) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

export async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.json();
}

export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`could not load ${url}`));
    image.src = url;
  });
}

// Keep each canvas's pixel size equal to its size on screen times the display's pixel ratio, so that lines and
// pictures are sharp on any display, and redraw when that changes. Returns the function that stops watching.
export function keepSharp(canvases, redraw) {
  const fit = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    for (const canvas of canvases) {
      const box = canvas.getBoundingClientRect();
      const width = Math.max(1, Math.round(box.width * ratio));
      const height = Math.max(1, Math.round(box.height * ratio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
    }
    redraw();
  };
  const observer = new ResizeObserver(fit);
  observer.observe(canvases[0]);
  window.addEventListener("resize", fit);
  return () => {
    observer.disconnect();
    window.removeEventListener("resize", fit);
  };
}

// A ring that marks a fixation, visible on any picture.
export function drawFixation(ctx, x, y) {
  const ratio = Math.min(window.devicePixelRatio || 1, 3);
  for (const [color, width] of [["rgba(18, 12, 8, 0.7)", 4], ["#ffffff", 2]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width * ratio;
    ctx.beginPath();
    ctx.arc(x, y, 6 * ratio, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// Run `callback(visible)` when the element enters or leaves the screen.
export function watchVisible(el, callback) {
  const observer = new IntersectionObserver((entries) => callback(entries.at(-1).isIntersecting), { threshold: 0.15 });
  observer.observe(el);
  return () => observer.disconnect();
}

// ---------------------------------------------------------------------------------------------------------------------
// Boxes on a picture. One colour code everywhere: the smaller the box, the warmer and stronger its outline.
// Every outline is drawn over a dark casing, so it reads on bright sky and on dark grass alike.
// ---------------------------------------------------------------------------------------------------------------------
export const BOX = {
  fine: "#ff6a45", // 16 px
  mid: "#ffb648", // 32 px
  coarse: "rgba(255, 251, 246, 0.88)", // 64 px and up
  casing: "rgba(18, 12, 8, 0.5)",
  scrim: "rgba(18, 12, 8, 0.26)", // laid over the picture first, so the outlines stand out
};

// boxes: [x, y, side] in scene pixels. scale: canvas pixels per scene pixel.
export function drawBoxes(ctx, boxes, scale) {
  const ratio = Math.min(window.devicePixelRatio || 1, 3);
  const edge = (value) => Math.round(value * scale);
  const rects = boxes.map(([x, y, side]) => [edge(x), edge(y), edge(x + side) - edge(x), edge(y + side) - edge(y), side]);
  // Widths are whole device pixels, and a casing is its line plus the same margin on both sides, so that a line sits
  // exactly on the boundary between two boxes with its casing even around it.
  const px = (cssWidth) => Math.max(1, Math.round(cssWidth * ratio));
  const margin = Math.max(1, Math.round(0.75 * ratio));
  const outline = (list, color, width, cased) => {
    const offset = (width % 2) / 2; // odd widths sit on pixel centres, so every line is crisp
    ctx.strokeStyle = color;
    ctx.lineWidth = cased ? width + 2 * margin : width;
    ctx.beginPath();
    for (const [x, y, w, hgt] of list) ctx.rect(x + offset, y + offset, w, hgt);
    ctx.stroke();
  };
  const fill = (list, color) => {
    ctx.fillStyle = color;
    for (const [x, y, w, hgt] of list) ctx.fillRect(x, y, w, hgt);
  };
  const groups = [
    [rects.filter((r) => r[4] >= 64), BOX.coarse, px(1)],
    [rects.filter((r) => r[4] === 32), BOX.mid, px(1.4)],
    [rects.filter((r) => r[4] <= 16), BOX.fine, px(1.6)],
  ];
  fill(groups[1][0], "rgba(255, 182, 72, 0.13)");
  fill(groups[2][0], "rgba(255, 106, 69, 0.22)");
  for (const [list, , width] of groups) outline(list, BOX.casing, width, true);
  for (const [list, color, width] of groups) outline(list, color, width, false);
}

// What the tokens keep of a picture: every box is cut into 16 x 16 pieces and each piece becomes the average colour
// of the pixels under it, which is exactly how aViT turns a box into one token (pixels outside the frame count as
// black). source: ImageData of the size x size scene. boxes: [x, y, side] in scene pixels. Returns ImageData; pixels
// no box covers stay transparent.
export function tokenMosaic(source, boxes, size) {
  const out = new ImageData(size, size);
  const from = source.data;
  const to = out.data;
  for (const [bx, by, side] of boxes) {
    const step = side / 16;
    const area = step * step;
    for (let j = 0; j < 16; j++) {
      const y0 = Math.max(0, by + j * step);
      const y1 = Math.min(size, by + (j + 1) * step);
      if (y1 <= y0) continue;
      for (let i = 0; i < 16; i++) {
        const x0 = Math.max(0, bx + i * step);
        const x1 = Math.min(size, bx + (i + 1) * step);
        if (x1 <= x0) continue;
        let r = 0;
        let g = 0;
        let b = 0;
        for (let y = y0; y < y1; y++) {
          let p = (y * size + x0) * 4;
          for (let x = x0; x < x1; x++, p += 4) {
            r += from[p];
            g += from[p + 1];
            b += from[p + 2];
          }
        }
        r = Math.floor(r / area);
        g = Math.floor(g / area);
        b = Math.floor(b / area);
        for (let y = y0; y < y1; y++) {
          let p = (y * size + x0) * 4;
          for (let x = x0; x < x1; x++, p += 4) {
            to[p] = r;
            to[p + 1] = g;
            to[p + 2] = b;
            to[p + 3] = 255;
          }
        }
      }
    }
  }
  return out;
}

// The boxes of one fovea glimpse that touch the scene. pattern: [dx, dy, side] from the fixation.
export function foveaBoxes(pattern, fx, fy, scene) {
  const boxes = [];
  for (const [dx, dy, side] of pattern) {
    const x = fx + dx;
    const y = fy + dy;
    if (x < scene && y < scene && x + side > 0 && y + side > 0) boxes.push([x, y, side]);
  }
  return boxes;
}

export function countBySide(boxes) {
  const counts = new Map();
  for (const box of boxes) counts.set(box[2], (counts.get(box[2]) || 0) + 1);
  return [...counts.entries()].sort((a, b) => a[0] - b[0]);
}

export function legend(label, entries) {
  return h(
    "p",
    { class: "viz-legend" },
    h("span", { class: "viz-legend-label", text: label }),
    entries.map(([kind, text]) => h("span", { class: "viz-key" }, h("i", { class: `viz-swatch viz-swatch-${kind}` }), text)),
  );
}
