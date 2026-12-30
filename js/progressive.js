// A view owns its observers and only the most recent draw for each unseen plot.
export function setupCharts(owner) {
  const root = document.querySelector("main");
  const waiting = new Map(),
    built = new Set();
  const observer =
    window.IntersectionObserver &&
    new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting && root.isConnected) {
            // Let the heading, filters and KPI row paint before constructing marks.
            setTimeout(() => owner.ensureChart(target.id, false), 0);
          }
        }
      },
      { rootMargin: "180px 0px" },
    );

  owner.defer = (id, draw, prepare) => {
    if (built.has(id)) return draw();
    const host = root.querySelector("#" + id);
    waiting.set(id, { draw, parts: prepare?.() });
    if (observer) {
      observer.unobserve(host);
      observer.observe(host);
    } else owner.ensureChart(id);
  };

  owner.ensureChart = (id, sync = true) => {
    if (built.has(id)) return true;
    if (!root.isConnected || root.querySelector("#results").hidden)
      return false;
    const job = waiting.get(id);
    if (!job) return false;
    const host = root.querySelector("#" + id);
    // Expensive scatterplots yield between batches. Export can finish them
    // synchronously. Replaced jobs and detached views never commit stale data.
    if (job.scheduled && !sync) return false;
    if (job.parts) {
      let part;
      do {
        part = job.parts.next();
      } while (sync && !part.done);
      if (!part.done) {
        job.scheduled = true;
        setTimeout(() => {
          job.scheduled = false;
          if (waiting.get(id) !== job) return;
          if (owner.ensureChart(id, false)) owner.chartReady?.(host);
        }, 0);
        return false;
      }
      job.content = part.value;
    }
    const initial = owner.initialDraw;
    owner.initialDraw = true;
    try {
      if (job.draw(job.content) === false) return false;
      d3.timerFlush();
      built.add(id);
      waiting.delete(id);
      observer?.unobserve(host);
      return true;
    } finally {
      owner.initialDraw = initial;
    }
  };
}
