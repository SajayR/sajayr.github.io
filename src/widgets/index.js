// Article figures that are drawn in the page. An article marks one with <figure data-widget="name" ...>, and
// ArticleBody.jsx calls mountWidget on each. A widget fills the figure's .figure-image and returns a function that
// stops everything it started.
import chart from "./chart.js";
import fovea from "./fovea.js";
import player from "./player.js";
import quadtree from "./quadtree.js";
import thetaCat from "./theta-cat.js";
import thetaNoise from "./theta-noise.js";
import { zooShuffle, zooBaselines, zooErrorGap } from "./theta-zoos.js";
import thetaLatent from "./theta-latent.js";
import thetaPriors from "./theta-priors.js";

const widgets = {
  "accuracy-chart": chart,
  "fovea-explorer": fovea,
  "glimpse-player": player,
  "quadtree-builder": quadtree,
  "theta-cat-explorer": thetaCat,
  "theta-noise-codec": thetaNoise,
  "theta-zoo-shuffle": zooShuffle,
  "theta-baselines": zooBaselines,
  "theta-error-gap": zooErrorGap,
  "theta-latent-opt": thetaLatent,
  "theta-priors": thetaPriors,
};

export function mountWidget(figure) {
  const host = figure.querySelector(".figure-image");
  const widget = widgets[figure.dataset.widget];
  if (!host || !widget) return () => {};
  const stops = [];
  let live = true;
  const whenDone = (stop) => (live ? stops.push(stop) : stop());
  host.replaceChildren();
  widget(figure, host, whenDone).catch((error) => {
    console.error(error);
    if (live) host.replaceChildren(Object.assign(document.createElement("p"), { className: "viz-error", textContent: "This figure could not be loaded." }));
  });
  return () => {
    live = false;
    for (const stop of stops) stop();
    host.replaceChildren();
  };
}
