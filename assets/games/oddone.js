import { makeOverlay } from "./shared.js";

const SECONDS = 60;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "odo";
  wrap.innerHTML = `
    <div class="odo__hud">
      <span class="odo__stat"><span>Time</span><strong data-time>60</strong></span>
      <span class="odo__stat"><span>Found</span><strong data-found>0</strong></span>
      <span class="odo__stat"><span>Level</span><strong data-level>1</strong></span>
    </div>
    <div class="odo__grid" data-grid role="group" aria-label="Find the odd tile"></div>
    <p class="odo__hint" data-hint>One tile is a slightly different shade. Click it.</p>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const grid = wrap.querySelector("[data-grid]");
  const timeEl = wrap.querySelector("[data-time]");
  const foundEl = wrap.querySelector("[data-found]");
  const levelEl = wrap.querySelector("[data-level]");
  const hintEl = wrap.querySelector("[data-hint]");

  let found = 0;
  let size = 3;
  let left = SECONDS;
  let running = false;
  let clock = 0;
  let delta = 26;
  let oddIndex = -1;
  let locked = false;

  function paintHud() {
    timeEl.textContent = String(Math.max(left, 0));
    foundEl.textContent = String(found);
    levelEl.textContent = String(size);
    api.setScore(found);
  }

  function build() {
    locked = false;
    const total = size * size;
    const hue = Math.floor(Math.random() * 360);
    const sat = 42 + Math.random() * 26;
    const light = 34 + Math.random() * 26;
    delta = Math.max(4.5, 26 - found * 1.6);
    oddIndex = Math.floor(Math.random() * total);
    const base = `hsl(${hue} ${sat}% ${light}%)`;
    const odd = `hsl(${hue} ${sat}% ${Math.min(92, light + delta)}%)`;
    grid.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    grid.innerHTML = "";
    for (let i = 0; i < total; i += 1) {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "odo__tile";
      tile.dataset.index = String(i);
      tile.setAttribute("aria-label", `Tile ${i + 1}`);
      tile.style.background = i === oddIndex ? odd : base;
      grid.append(tile);
    }
    hintEl.textContent = `${size}×${size} · the shade gap narrows as you find them`;
  }

  function finish() {
    running = false;
    clearInterval(clock);
    api.submit(found);
    overlay.show({
      titleText: "Time",
      copyText: `${found} odd tile${found === 1 ? "" : "s"} in a minute, up to a ${size}×${size} grid.`,
      action: "Look again",
      onAction: start,
    });
  }

  function start() {
    clearInterval(clock);
    found = 0;
    size = 3;
    left = SECONDS;
    running = true;
    overlay.hide();
    paintHud();
    build();
    clock = setInterval(() => {
      left -= 1;
      paintHud();
      if (left <= 0) finish();
    }, 1000);
  }

  grid.addEventListener("click", (event) => {
    if (!running || locked) return;
    const tile = event.target.closest(".odo__tile");
    if (!tile) return;
    const index = Number(tile.dataset.index);
    if (index === oddIndex) {
      found += 1;
      if (found % 3 === 0 && size < 7) size += 1;
      paintHud();
      build();
      return;
    }
    locked = true;
    tile.classList.add("is-wrong");
    left = Math.max(0, left - 2);
    paintHud();
    hintEl.textContent = "Wrong tile — two seconds gone.";
    setTimeout(() => {
      if (running) build();
    }, 380);
  });

  paintHud();
  overlay.show({
    titleText: "Odd One Out",
    copyText:
      "A grid of identical-looking tiles hides one in a slightly lighter shade. Click it, the grid grows, and the shade gap gets crueller.",
    action: "Start looking",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      running = false;
      clearInterval(clock);
      root.innerHTML = "";
    },
  };
}
