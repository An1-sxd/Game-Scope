const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const duration = 650, stagger = 90;
let active;

// Read the native line breaks, including wraps at hyphens and nonbreaking spaces.
// The original text, <br> and gradient span stay in the layout and selection.
function linesOf(heading) {
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const lines = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    let top;
    for (let i = 0; i < node.length; i++) {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getBoundingClientRect();
      if (!rect.width) continue;
      if (top === undefined || Math.abs(rect.top - top) > 1) {
        top = rect.top;
        lines.push({ text: "", gradient: node.parentElement.matches("span") });
      }
      lines.at(-1).text += node.data[i];
    }
  }
  return lines;
}

export function revealHeading(heading, cinematic = false) {
  active?.();
  if (reduced.matches || !heading?.animate || document.hidden) return;
  const events = new AbortController();
  const options = { signal: events.signal };
  let masks = [], animations = [], width, height;
  const observer = new ResizeObserver(() => {
    const box = heading.getBoundingClientRect();
    if (box.width !== width || box.height !== height) draw();
  });

  function clear() {
    for (const animation of animations) animation.cancel();
    for (const mask of masks) mask.remove();
    animations = [];
    masks = [];
  }
  function finish() {
    if (events.signal.aborted) return;
    events.abort();
    observer.disconnect();
    clear();
    heading.classList.remove("revealing");
    active = undefined;
  }
  function draw() {
    if (events.signal.aborted) return;
    // The first line's clock can already be stopped during a late resize.
    const time = animations.at(-1)?.currentTime ?? 0;
    clear();
    const lines = linesOf(heading);
    if (!lines.length) return finish();
    ({ width, height } = heading.getBoundingClientRect());
    heading.classList.add("revealing");
    lines.forEach(({ text, gradient }, i) => {
      const mask = document.createElement("i");
      mask.className = "heading-mask";
      mask.setAttribute("aria-hidden", "true");
      mask.style.top = (i * 100 / lines.length) + "%";
      mask.style.height = (100 / lines.length) + "%";
      const line = document.createElement("b");
      line.dataset.line = text;
      if (gradient) line.className = "gradient";
      mask.append(line);
      masks.push(mask);
    });
    heading.append(...masks);
    animations = masks.map((mask, i) => {
      const animation = mask.firstChild.animate(
        [{ transform: "translateY(110%)" }, { transform: "translateY(0)" }],
        { duration, delay: i * stagger, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "both" },
      );
      if (cinematic) animation.pause();
      animation.currentTime = time;
      return animation;
    });
    if (!cinematic) {
      const last = animations.at(-1);
      last.finished.then(() => {
        if (animations.at(-1) === last) finish();
      }, () => {}); // An interrupted reveal has already been cleaned up.
    }
  }

  active = finish;
  heading.closest("main").addEventListener("deactivate", finish, options);
  heading.addEventListener("pointerdown", finish, options);
  reduced.addEventListener("change", finish, options);
  observer.observe(heading);
  draw();
  if (document.fonts.status === "loading") document.fonts.ready.then(draw);
  return {
    seek(ms) {
      for (const animation of animations) animation.currentTime = Math.max(0, ms);
    },
    finish,
  };
}
