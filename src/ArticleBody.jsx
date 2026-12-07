import React, { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { getTheme, subscribeTheme } from "./theme";

export default function ArticleBody({ html }) {
  const bodyRef = useRef(null);
  const theme = useSyncExternalStore(subscribeTheme, getTheme);

  // A clip with a version for each theme names both (data-src-light, data-src-dark, and the same for its poster) and
  // has no src of its own, so only the one for the current theme is ever downloaded. Images need none of this: see
  // .theme-light and .theme-dark in styles.css.
  useLayoutEffect(() => {
    for (const video of bodyRef.current.querySelectorAll("video[data-src-dark]")) {
      const { srcLight, srcDark, posterLight, posterDark } = video.dataset;
      const src = theme === "dark" ? srcDark : srcLight;
      if (video.getAttribute("src") === src) continue;
      video.poster = theme === "dark" ? posterDark : posterLight;
      video.src = src;
    }
  }, [html, theme]);

  useEffect(() => {
    const body = bodyRef.current;
    const selectWorkload = (event) => {
      const button = event.target.closest("button[data-workload]");
      if (!button || !body.contains(button)) return;
      const benchmark = button.closest(".article-benchmark");
      if (!benchmark) return;
      const workload = button.dataset.workload;
      for (const rows of benchmark.querySelectorAll("tbody[data-workload]")) {
        rows.hidden = rows.dataset.workload !== workload;
      }
      for (const option of benchmark.querySelectorAll("button[data-workload]")) {
        option.setAttribute("aria-pressed", String(option === button));
      }
      benchmark.querySelector(".article-table").scrollLeft = 0;
    };
    body.addEventListener("click", selectWorkload);
    return () => body.removeEventListener("click", selectWorkload);
  }, [html]);

  // Figures that are drawn in the page: <figure data-widget="..."> (src/widgets). Their code is loaded only by
  // articles that have one.
  useEffect(() => {
    const figures = [...bodyRef.current.querySelectorAll("figure[data-widget]")];
    if (!figures.length) return undefined;
    let live = true;
    const stops = [];
    import("./widgets/index.js").then(({ mountWidget }) => {
      if (live) for (const figure of figures) stops.push(mountWidget(figure));
    });
    return () => {
      live = false;
      for (const stop of stops) stop();
    };
  }, [html]);

  return <div ref={bodyRef} className="article-body" dangerouslySetInnerHTML={{ __html: html }} />;
}
