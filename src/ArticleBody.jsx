import React, { useEffect, useRef } from "react";

export default function ArticleBody({ html }) {
  const bodyRef = useRef(null);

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

  return <div ref={bodyRef} className="article-body" dangerouslySetInnerHTML={{ __html: html }} />;
}
