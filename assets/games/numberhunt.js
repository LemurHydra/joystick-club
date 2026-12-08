import { makeOverlay } from "./shared.js";

const SIZE = 5;
const TOTAL = SIZE * SIZE;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "nh";
  wrap.innerHTML = `
    <div class="nh__hud">
      <span class="nh__stat"><span>Next</span><strong data-next>1</strong></span>
      <span class="nh__stat"><span>Time</span><strong data-time>0.0</strong></span>
      <span class="nh__stat"><span>Penalty</span><strong data-pen>+0.0</strong></span>
    </div>
    <div class="nh__grid" data-grid role="group" aria-label="Number hunt grid"></div>
    <p class="nh__hint">Click the numbers from 1 to 25 in order. A wrong click costs a second.</p>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const grid = wrap.querySelector("[data-grid]");
  const nextEl = wrap.querySelector("[data-next]");
  const timeEl = wrap.querySelector("[data-time]");
  const penEl = wrap.querySelector("[data-pen]");

  let next = 1;
  let penalty = 0;
  let running = false;
  let startedAt = 0;
  let raf = 0;
  let lastPaint = 0;

  function elapsed() {
    return running || startedAt ? (performance.now() - startedAt) / 1000 + penalty : 0;
  }

  function paint() {
    const seconds = elapsed();
    timeEl.textContent = seconds.toFixed(1);
    penEl.textContent = `+${penalty.toFixed(1)}`;
    nextEl.textContent = String(next);
    api.setScore(Number(seconds.toFixed(1)));
  }

  function tick(now) {
    if (!running) return;
    if (now - lastPaint > 70) {
      lastPaint = now;
      paint();
    }
    raf = requestAnimationFrame(tick);
  }

  function build() {
    const numbers = Array.from({ length: TOTAL }, (_, i) => i + 1);
    for (let i = numbers.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [numbers[i], numbers[j]] = [numbers[j], numbers[i]];
    }
    grid.innerHTML = "";
    for (const value of numbers) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "nh__cell";
      cell.dataset.value = String(value);
      cell.textContent = String(value);
      grid.append(cell);
    }
  }

  function finish() {
    running = false;
    cancelAnimationFrame(raf);
    const seconds = Number(elapsed().toFixed(1));
    api.submit(seconds);
    overlay.show({
      titleText: "Twenty-five found",
      copyText: `${seconds.toFixed(1)} seconds with ${penalty.toFixed(1)} seconds of penalties.`,
      action: "Scramble again",
      onAction: start,
    });
  }

  function start() {
    cancelAnimationFrame(raf);
    next = 1;
    penalty = 0;
    running = true;
    startedAt = performance.now();
    lastPaint = 0;
    overlay.hide();
    build();
    paint();
    raf = requestAnimationFrame(tick);
  }

  grid.addEventListener("click", (event) => {
    if (!running) return;
    const cell = event.target.closest(".nh__cell");
    if (!cell) return;
    const value = Number(cell.dataset.value);
    if (value === next) {
      cell.classList.add("is-done");
      cell.disabled = true;
      next += 1;
      paint();
      if (next > TOTAL) finish();
      return;
    }
    if (cell.classList.contains("is-done")) return;
    penalty += 1;
    cell.classList.add("is-wrong");
    setTimeout(() => cell.classList.remove("is-wrong"), 260);
    paint();
  });

  paint();
  overlay.show({
    titleText: "Number Hunt",
    copyText:
      "Twenty-five numbers are scattered across the grid. Click them in order, one to twenty-five, as fast as your eyes and hands allow.",
    action: "Start hunting",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      running = false;
      cancelAnimationFrame(raf);
      root.innerHTML = "";
    },
  };
}
