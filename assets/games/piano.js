import { makeOverlay } from "./shared.js";

const LANES = 4;
const LIVES = 3;
const KEYS = ["d", "f", "j", "k", "1", "2", "3", "4"];

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "pno";
  wrap.innerHTML = `
    <div class="pno__hud">
      <span class="pno__stat"><span>Tiles</span><strong data-hits>0</strong></span>
      <span class="pno__stat"><span>Lives</span><strong data-lives>3</strong></span>
      <span class="pno__stat"><span>Speed</span><strong data-speed>1.0×</strong></span>
    </div>
    <div class="pno__board" data-board>
      <div class="pno__line" data-line></div>
      <div class="pno__lanes">
        ${Array.from(
          { length: LANES },
          (_, lane) =>
            `<button type="button" class="pno__lane" data-lane="${lane}" aria-label="Lane ${lane + 1}"><span>${"DFJK"[lane]}</span></button>`
        ).join("")}
      </div>
    </div>
    <p class="pno__hint">Tap a lane, or press D F J K (or 1 2 3 4)</p>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const board = wrap.querySelector("[data-board]");
  const lineEl = wrap.querySelector("[data-line]");
  const hitsEl = wrap.querySelector("[data-hits]");
  const livesEl = wrap.querySelector("[data-lives]");
  const speedEl = wrap.querySelector("[data-speed]");
  const lanes = [...wrap.querySelectorAll(".pno__lane")];

  let tiles = [];
  let hits = 0;
  let lives = LIVES;
  let running = false;
  let raf = 0;
  let last = 0;
  let spawnIn = 0;
  let speed = 200;

  const height = () => board.clientHeight || 360;
  const hitLine = () => height() - 62;

  function placeLine() {
    lineEl.style.top = `${hitLine()}px`;
  }

  function paintHud() {
    hitsEl.textContent = String(hits);
    livesEl.textContent = String(Math.max(lives, 0));
    speedEl.textContent = `${(speed / 200).toFixed(1)}×`;
    api.setScore(hits);
  }

  function place(tile) {
    tile.el.style.top = `${tile.y}px`;
  }

  function addTile() {
    const lane = Math.floor(Math.random() * LANES);
    const el = document.createElement("div");
    el.className = "pno__tile";
    el.dataset.lane = String(lane);
    el.style.left = `calc(${lane * 25}% + 7px)`;
    board.append(el);
    const tile = { lane, y: -46, el, dead: false };
    tiles.push(tile);
    place(tile);
  }

  function flash(lane, good) {
    const el = lanes[lane];
    if (!el) return;
    el.classList.remove("is-hit", "is-miss");
    void el.offsetWidth;
    el.classList.add(good ? "is-hit" : "is-miss");
  }

  function loseLife() {
    lives -= 1;
    paintHud();
    if (lives <= 0) finish();
  }

  function finish() {
    running = false;
    cancelAnimationFrame(raf);
    for (const tile of tiles) tile.el.remove();
    tiles = [];
    api.submit(hits);
    overlay.show({
      titleText: "Missed a tile",
      copyText: `${hits} tile${hits === 1 ? "" : "s"} hit before the third miss. The lanes only get faster.`,
      action: "Play again",
      onAction: start,
    });
  }

  function press(lane) {
    if (!running) return;
    let best = null;
    let bestGap = Infinity;
    for (const tile of tiles) {
      if (tile.dead || tile.lane !== lane) continue;
      const gap = Math.abs(tile.y + 21 - hitLine());
      if (gap < bestGap) {
        best = tile;
        bestGap = gap;
      }
    }
    if (best && bestGap <= 40) {
      best.dead = true;
      best.el.classList.add("is-hit");
      const el = best.el;
      setTimeout(() => el.remove(), 180);
      tiles = tiles.filter((tile) => tile !== best);
      hits += 1;
      paintHud();
      flash(lane, true);
      return;
    }
    flash(lane, false);
    loseLife();
  }

  function step(now) {
    if (!running) return;
    const dt = Math.min(now - (last || now), 48);
    last = now;
    speed = Math.min(780, 200 + hits * 7);
    spawnIn -= dt;
    if (spawnIn <= 0) {
      addTile();
      spawnIn = Math.max(250, 660 - hits * 9);
    }
    for (let i = tiles.length - 1; i >= 0; i -= 1) {
      const tile = tiles[i];
      tile.y += (speed * dt) / 1000;
      place(tile);
      if (tile.y > height()) {
        tile.el.remove();
        tiles.splice(i, 1);
        flash(tile.lane, false);
        loseLife();
        if (!running) return;
      }
    }
    raf = requestAnimationFrame(step);
  }

  function start() {
    cancelAnimationFrame(raf);
    for (const tile of tiles) tile.el.remove();
    tiles = [];
    hits = 0;
    lives = LIVES;
    speed = 200;
    spawnIn = 380;
    last = 0;
    running = true;
    overlay.hide();
    placeLine();
    paintHud();
    raf = requestAnimationFrame(step);
  }

  function onKey(event) {
    const key = event.key.toLowerCase();
    const index = KEYS.indexOf(key);
    if (index === -1) return;
    event.preventDefault();
    press(index % 4);
  }

  lanes.forEach((lane) => {
    lane.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      press(Number(lane.dataset.lane));
    });
  });
  window.addEventListener("keydown", onKey);

  placeLine();
  window.addEventListener("resize", placeLine);
  paintHud();
  overlay.show({
    titleText: "Piano Tiles",
    copyText:
      "Tiles slide down four lanes. Hit each one as it crosses the paper line. Three misses and the run is over; the fall gets quicker the longer you last.",
    action: "Start the music",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", placeLine);
      root.innerHTML = "";
    },
  };
}
