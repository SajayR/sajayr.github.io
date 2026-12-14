// "Three ways to read the same video": the paper's fovea, our quadtree and the full DINOv3, frame by frame.
// One small video carries the bare frames. Everything else is drawn here, on top of it or beside it: the boxes of each
// frame (from a list), the feature maps (one 45 x 45 tile per frame, from a sprite sheet), and the labels, which are
// ordinary page text. So the lines and the type are sharp at any size, and the reader can pause, step through the
// frames, switch clips (when data-clips is set), and switch from the boxes to what the boxes keep of the picture.
import { BOX, clamp, drawBoxes, drawFixation, foveaBoxes, getJson, h, keepSharp, legend, loadImage, s, tokenMosaic, watchVisible } from "./util.js";

const icon = (d) => s("svg", { viewBox: "0 0 16 16", "aria-hidden": "true" }, s("path", { d }));
const PLAY = "M4 2.5v11l9.5-5.5z";
const PAUSE = "M3.5 2.5h3.2v11H3.5zM9.3 2.5h3.2v11H9.3z";

function unpackClip(meta, pattern) {
  const quadtree = meta.quadtree.boxes.map((flat) => {
    const boxes = [];
    for (let i = 0; i < flat.length; i += 3) boxes.push([flat[i] * 16, flat[i + 1] * 16, flat[i + 2] * 16]);
    return boxes;
  });
  const fovea = meta.fovea.fix.map(([x, y]) => foveaBoxes(pattern.boxes, x, y, meta.scene));
  return { meta, quadtree, fovea, sprite: null };
}

export default async function mount(figure, host, whenDone) {
  const clips = figure.dataset.clips
    ? JSON.parse(figure.dataset.clips)
    : [{ label: "", video: figure.dataset.video, maps: figure.dataset.maps, meta: figure.dataset.meta }];

  const pattern = await getJson(figure.dataset.pattern);
  const cache = new Map();
  const loadMeta = async (i) => {
    if (!cache.has(i)) cache.set(i, unpackClip(await getJson(clips[i].meta), pattern));
    return cache.get(i);
  };

  let clipIndex = 0;
  let current = await loadMeta(0);
  let { frames: count, scene, grid, fps } = current.meta;
  let index = 0;
  let view = "boxes"; // or "tokens": what the boxes keep of the picture
  let wantPlay = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let visible = false;
  let started = false;
  let switchToken = 0;

  const columns = [
    { title: "aViT fovea (random)", short: "Fovea", tokens: (i) => current.meta.fovea.tokens[i], boxes: (i) => current.fovea[i], fix: (i) => current.meta.fovea.fix[i] },
    { title: "Ours (thumbnail tree)", short: "Ours", ours: true, tokens: (i) => current.meta.quadtree.tokens[i], boxes: (i) => current.quadtree[i] },
    { title: "Full DINOv3", short: "DINOv3", tokens: () => current.meta.teacher.tokens },
  ];

  // The video itself is the third picture (the full frame, nothing drawn on it). The other two are canvases that copy
  // each frame from it and draw on top, so all three always show the same frame.
  const video = h("video", { playsinline: true, preload: "auto", "aria-hidden": "true", tabindex: "-1" });
  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.playsInline = true;

  const tile = (extra = "", content = h("canvas", {})) => ({ canvas: content, el: h("div", { class: `viz-tile ${extra}` }, content) });
  const top = columns.map((col) => tile(col.ours ? "viz-tile-ours" : "", col.boxes ? undefined : video));
  const bottom = columns.map((col) => tile(col.ours ? "viz-tile-ours" : ""));
  const drawn = top.filter((t) => t.canvas !== video); // the two canvases of the top row
  const counts = columns.map(() => h("span", { class: "viz-col-meta" }));
  const heads = columns.map((col, c) =>
    h("p", { class: col.ours ? "viz-col-head viz-col-ours" : "viz-col-head" },
      h("span", { class: "viz-col-title" }, h("span", { class: "viz-long", text: col.title }), h("span", { class: "viz-short", text: col.short })),
      counts[c]));

  const playButton = h("button", { class: "viz-play", type: "button" });
  const slider = h("input", { type: "range", min: 0, max: count - 1, step: 1, value: 0, "aria-label": "Frame" });
  const counter = h("span", { class: "viz-counter" });
  const viewButtons = [["boxes", "Boxes"], ["tokens", "What they keep"]].map(([value, text]) => {
    const button = h("button", { type: "button", text, "aria-pressed": String(value === view) });
    button.addEventListener("click", () => {
      view = value;
      for (const other of viewButtons) other.setAttribute("aria-pressed", String(other === button));
      rowLabel.textContent = view === "boxes" ? "The boxes each one reads" : "What is left once each box is shrunk to 16×16 pixels";
      render();
    });
    return button;
  });

  const clipButtons = clips.length > 1
    ? clips.map((clip, i) => {
        const button = h("button", { type: "button", text: clip.label, "aria-pressed": String(i === clipIndex) });
        button.addEventListener("click", () => selectClip(i));
        return button;
      })
    : null;

  const rowLabel = h("p", { class: "viz-rowlabel", text: "The boxes each one reads" });

  const root = h("div", { class: "viz viz-player" },
    h("div", { class: "viz-cols viz-heads" }, heads),
    rowLabel,
    h("div", { class: "viz-cols" }, top.map((t) => t.el)),
    h("p", { class: "viz-rowlabel", text: "The feature map each one ends up with (PCA colours)" }),
    h("div", { class: "viz-cols" }, bottom.map((t) => t.el)),
    h("div", { class: "viz-controls" },
      playButton, slider, counter,
      clipButtons && h("div", { class: "viz-switch", role: "group", "aria-label": "Clip" }, clipButtons),
      h("div", { class: "viz-switch", role: "group", "aria-label": "Show" }, viewButtons)),
    legend("Box side", [["fine", "16 px"], ["mid", "32 px"], ["coarse", "64 px and up"]]));
  host.append(root);

  // Reading pixels back (for the "what they keep" view) happens at the scene's own size.
  const work = Object.assign(document.createElement("canvas"), { width: scene, height: scene });
  const workCtx = work.getContext("2d", { willReadFrequently: true });
  const kept = Object.assign(document.createElement("canvas"), { width: scene, height: scene });
  const keptCtx = kept.getContext("2d");

  function render() {
    counter.textContent = `${index + 1} / ${count}`;
    columns.forEach((col, c) => (counts[c].textContent = `${col.tokens(index).toLocaleString("en-US")} tokens`));
    if (current.sprite) {
      bottom.forEach(({ canvas }, row) => {
        const ctx = canvas.getContext("2d");
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(current.sprite, index * grid, row * grid, grid, grid, 0, 0, canvas.width, canvas.height);
      });
    }
    if (video.readyState < 2) return;
    let source = null;
    columns.forEach((col, c) => {
      if (!col.boxes) return;
      const canvas = top[c].canvas;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      if (view === "tokens") {
        if (!source) {
          workCtx.drawImage(video, 0, 0, scene, scene);
          source = workCtx.getImageData(0, 0, scene, scene);
        }
        keptCtx.putImageData(tokenMosaic(source, col.boxes(index), scene), 0, 0);
        ctx.fillStyle = "#120d0a"; // nothing is read here: more than 640 px from the fixation
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(kept, 0, 0, canvas.width, canvas.height);
        return;
      }
      const scale = canvas.width / scene;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      ctx.fillStyle = BOX.scrim;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      drawBoxes(ctx, col.boxes(index), scale);
      if (col.fix) drawFixation(ctx, col.fix(index)[0] * scale, col.fix(index)[1] * scale);
    });
  }

  // The frame on screen decides everything else. Frame i is shown from i / fps to (i + 1) / fps.
  const frameAt = (time) => clamp(Math.floor(time * fps + 0.05), 0, count - 1);
  const show = (frame) => {
    index = clamp(frame, 0, count - 1);
    slider.value = index;
    render();
  };

  function loadActiveMedia(token) {
    const clip = clips[clipIndex];
    const target = current;
    video.src = clip.video;
    sync(); // play() before there was a source did nothing
    if (!target.sprite) {
      loadImage(clip.maps).then((image) => {
        target.sprite = image;
        if (token === switchToken) render();
      });
    }
  }

  async function selectClip(nextIndex) {
    if (nextIndex === clipIndex) return;
    clipIndex = nextIndex;
    const token = ++switchToken;
    for (let i = 0; i < clipButtons.length; i++) {
      clipButtons[i].setAttribute("aria-pressed", String(i === clipIndex));
    }
    const next = await loadMeta(clipIndex);
    if (token !== switchToken) return;
    current = next;
    ({ frames: count, scene, grid, fps } = current.meta);
    if (work.width !== scene) {
      work.width = work.height = kept.width = kept.height = scene;
    }
    slider.max = count - 1;
    index = 0;
    slider.value = 0;
    render();
    if (started) loadActiveMedia(token);
  }

  let stopClock;
  if ("requestVideoFrameCallback" in video) {
    let handle = video.requestVideoFrameCallback(function tick(_now, info) {
      // mediaTime is the time of the frame now on screen. Chrome starts it again from 0 on every pass of the loop;
      // Firefox keeps counting (the first frame of the second pass is at one clip length, not 0), so the frame
      // number is taken round the loop.
      let frame = Math.floor(info.mediaTime * fps + 0.05) % count;
      // The playback position does restart in every browser, but it is not exact to the frame. Should the two ever
      // be more than a couple of frames apart, the position is the one to believe.
      const here = frameAt(video.currentTime);
      const apart = Math.abs(frame - here);
      if (Math.min(apart, count - apart) > 2) frame = here;
      show(frame);
      handle = video.requestVideoFrameCallback(tick);
    });
    stopClock = () => video.cancelVideoFrameCallback(handle);
  } else {
    let last = -1;
    let handle = requestAnimationFrame(function tick() {
      if (video.readyState >= 2 && video.currentTime !== last) {
        last = video.currentTime;
        show(frameAt(last));
      }
      handle = requestAnimationFrame(tick);
    });
    stopClock = () => cancelAnimationFrame(handle);
  }
  video.addEventListener("loadeddata", () => show(frameAt(video.currentTime)));
  video.addEventListener("seeked", () => show(frameAt(video.currentTime)));

  const sync = () => {
    playButton.replaceChildren(icon(wantPlay ? PAUSE : PLAY));
    playButton.setAttribute("aria-label", wantPlay ? "Pause" : "Play");
    if (wantPlay && visible && video.getAttribute("src")) video.play().catch(() => {});
    else video.pause();
  };
  const toggle = () => {
    wantPlay = !wantPlay;
    sync();
  };
  playButton.addEventListener("click", toggle);
  for (const t of top) t.el.addEventListener("click", toggle);
  slider.addEventListener("input", () => {
    wantPlay = false;
    sync();
    counter.textContent = `${Number(slider.value) + 1} / ${count}`;
    video.currentTime = (Number(slider.value) + 0.5) / fps; // the middle of that frame; it is drawn when it arrives
  });

  whenDone(keepSharp([...drawn, ...bottom].map((t) => t.canvas), render));
  whenDone(watchVisible(root, (now) => {
    visible = now;
    sync();
  }));
  // Fetch the video and the feature maps only once the figure is within a screen or so of being seen.
  const near = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    near.disconnect();
    started = true;
    loadActiveMedia(switchToken);
  }, { rootMargin: "900px 0px" });
  near.observe(root);
  whenDone(() => near.disconnect());
  whenDone(() => {
    switchToken++;
    stopClock();
    video.pause();
    video.removeAttribute("src");
    video.load();
  });
  sync();
}
