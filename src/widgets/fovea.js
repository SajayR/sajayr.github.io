// One glimpse of aViT's fovea, with a fixation the reader can move. Left: the boxes around the fixation. Right: what
// is left of the frame once every box has been shrunk to 16 x 16 pixels, computed here from the frame's own pixels in
// the same way the model does it.
import { BOX, clamp, countBySide, drawBoxes, drawFixation, foveaBoxes, getJson, h, keepSharp, legend, loadImage, tokenMosaic } from "./util.js";

export default async function mount(figure, host, whenDone) {
  const [pattern, frame] = await Promise.all([getJson(figure.dataset.pattern), loadImage(figure.dataset.frame)]);
  const scene = pattern.scene;
  const work = Object.assign(document.createElement("canvas"), { width: scene, height: scene });
  const workCtx = work.getContext("2d", { willReadFrequently: true });
  workCtx.drawImage(frame, 0, 0, scene, scene);
  const source = workCtx.getImageData(0, 0, scene, scene);
  const kept = Object.assign(document.createElement("canvas"), { width: scene, height: scene });
  const keptCtx = kept.getContext("2d");

  const start = (figure.dataset.fix || "384,432").split(",").map(Number); // on the dog's face
  let fix = [...start];

  const boxesCanvas = h("canvas", {});
  const keptCanvas = h("canvas", {});
  const total = h("output", {});
  const breakdown = h("span", { class: "viz-note" });
  const stage = h("div", { class: "viz-pair viz-touch", tabindex: "0", role: "group", "aria-label": "The fixation. Move the pointer over a picture, or use the arrow keys, to move it." },
    h("div", { class: "viz-panel" },
      h("p", { class: "viz-title" }, h("b", { text: "1" }), "One glimpse: ", total, " boxes around a fixation"),
      h("div", { class: "viz-tile" }, boxesCanvas)),
    h("div", { class: "viz-panel" },
      h("p", { class: "viz-title" }, h("b", { text: "2" }), "Each box shrunk to 16×16 pixels"),
      h("div", { class: "viz-tile" }, keptCanvas)));
  const reset = h("button", { type: "button", class: "viz-link", text: "Back to the dog", hidden: true });
  const root = h("div", { class: "viz viz-fovea" },
    stage,
    h("p", { class: "viz-hint" }, h("span", { class: "viz-hint-mouse", text: "Move your pointer over either picture to look somewhere else." }), h("span", { class: "viz-hint-touch", text: "Tap or drag on either picture to look somewhere else." }), " ", reset),
    legend("Box side", [["fine", "16 px"], ["mid", "32 px"], ["coarse", "64, 96 and 128 px"]]),
    h("p", { class: "viz-note" }, "One token per box, whatever its size. Here: ", breakdown));
  host.append(root);

  function render() {
    const boxes = foveaBoxes(pattern.boxes, fix[0], fix[1], scene);
    total.textContent = boxes.length;
    breakdown.textContent = countBySide(boxes).map(([side, n]) => `${n} of ${side} px`).join(", ") + ".";
    reset.hidden = fix[0] === start[0] && fix[1] === start[1];

    let ctx = boxesCanvas.getContext("2d");
    let scale = boxesCanvas.width / scene;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(frame, 0, 0, boxesCanvas.width, boxesCanvas.height);
    ctx.fillStyle = BOX.scrim;
    ctx.fillRect(0, 0, boxesCanvas.width, boxesCanvas.height);
    drawBoxes(ctx, boxes, scale);
    drawFixation(ctx, fix[0] * scale, fix[1] * scale);

    keptCtx.putImageData(tokenMosaic(source, boxes, scene), 0, 0);
    ctx = keptCanvas.getContext("2d");
    scale = keptCanvas.width / scene;
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#120d0a"; // nothing is read out here: more than 640 px from the fixation
    ctx.fillRect(0, 0, keptCanvas.width, keptCanvas.height);
    ctx.drawImage(kept, 0, 0, keptCanvas.width, keptCanvas.height);
  }

  let queued = false;
  const moveTo = (x, y) => {
    fix = [clamp(Math.round(x), 0, scene - 1), clamp(Math.round(y), 0, scene - 1)];
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      render();
    });
  };
  for (const canvas of [boxesCanvas, keptCanvas]) {
    const follow = (event) => {
      if (event.pointerType !== "mouse" && event.buttons === 0 && event.type !== "pointerdown") return;
      const box = canvas.getBoundingClientRect();
      moveTo(((event.clientX - box.left) / box.width) * scene, ((event.clientY - box.top) / box.height) * scene);
    };
    canvas.addEventListener("pointermove", follow);
    canvas.addEventListener("pointerdown", follow);
  }
  stage.addEventListener("keydown", (event) => {
    const step = event.shiftKey ? 48 : 16;
    const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    if (!move) return;
    event.preventDefault();
    moveTo(fix[0] + move[0], fix[1] + move[1]);
  });
  reset.addEventListener("click", () => moveTo(start[0], start[1]));

  whenDone(keepSharp([boxesCanvas, keptCanvas], render));
}
