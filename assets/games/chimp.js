import { makeOverlay } from "./shared.js";

const FIRST = 4;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "chm";
  wrap.innerHTML = `
    <div class="chm__bar">
      <span class="chm__stat"><span>Level</span><strong data-level>4</strong></span>
      <span class="chm__stat"><span>Cleared</span><strong data-cleared>0</strong></span>
    </div>
    <p class="chm__prompt" data-prompt>Click 1, then 2, then 3… The numbers hide after the first click.</p>
    <div class="chm__board" data-board role="group" aria-label="Number tiles"></div>
    <p class="chm__flash" data-flash aria-live="polite"></p>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const levelEl = wrap.querySelector("[data-level]");
  const clearedEl = wrap.querySelector("[data-cleared]");
  const promptEl = wrap.querySelector("[data-prompt]");
  const boardEl = wrap.querySelector("[data-board]");
  const flashEl = wrap.querySelector("[data-flash]");

  let size = FIRST;
  let cleared = 0;
  let next = 1;
  let hidden = false;
  let playing = false;
  let tiles = [];
  let holdTimer = 0;

  function flash(text, good) {
    flashEl.textContent = text;
    flashEl.classList.toggle("is-good", !!good);
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      flashEl.textContent = "";
      flashEl.classList.remove("is-good");
    }, 1300);
  }

  function paintHud() {
    levelEl.textContent = String(size);
    clearedEl.textContent = String(cleared);
    api.setScore(cleared);
    promptEl.textContent = hidden
      ? "Numbers are hidden. Keep going in order."
      : "Click 1, then 2, then 3… The numbers hide after the first click.";
  }

  function deal(nextSize) {
    size = nextSize;
    next = 1;
    hidden = false;
    tiles = [];
    boardEl.innerHTML = "";
    const slots = Array.from({ length: 25 }, (_, index) => index).sort(() => Math.random() - 0.5);
    for (let i = 0; i < size; i += 1) {
      const slot = slots[i];
      const button = document.createElement("button");
      button.type = "button";
      button.className = "chm__tile";
      button.style.left = `${(slot % 5) * 20}%`;
      button.style.top = `${Math.floor(slot / 5) * 20}%`;
      button.dataset.number = String(i + 1);
      button.textContent = String(i + 1);
      button.setAttribute("aria-label", `Tile ${i + 1}`);
      boardEl.append(button);
      tiles.push(button);
    }
    paintHud();
  }

  function reveal(wrongTile) {
    for (const tile of tiles) {
      tile.classList.remove("is-hidden");
      tile.textContent = tile.dataset.number;
      tile.disabled = true;
    }
    if (wrongTile) wrongTile.classList.add("is-wrong");
  }

  function finish(wrongTile) {
    playing = false;
    reveal(wrongTile);
    api.submit(cleared);
    overlay.show({
      titleText: "Order lost",
      copyText: cleared
        ? `You cleared ${cleared} tile${cleared === 1 ? "" : "s"} from memory. One more tile every level.`
        : "Failed on the first board. The numbers were right there a second ago.",
      action: "Try again",
      onAction: start,
    });
  }

  function click(tile) {
    if (!playing) return;
    const number = Number(tile.dataset.number);
    if (number !== next) {
      flash(`That was ${number}, not ${next}.`, false);
      finish(tile);
      return;
    }
    if (!hidden) {
      hidden = true;
      for (const other of tiles) {
        other.classList.add("is-hidden");
        other.textContent = "";
      }
      paintHud();
    }
    tile.classList.add("is-done");
    tile.classList.remove("is-hidden");
    tile.textContent = "";
    next += 1;
    if (next > size) {
      cleared = size;
      api.setScore(cleared);
      playing = false;
      flash(`${size} tiles. Next board.`, true);
      holdTimer = setTimeout(() => {
        playing = true;
        deal(size + 1);
      }, 900);
    }
  }

  function start() {
    clearTimeout(holdTimer);
    cleared = 0;
    playing = true;
    overlay.hide();
    flashEl.textContent = "";
    deal(FIRST);
  }

  boardEl.addEventListener("click", (event) => {
    const tile = event.target.closest(".chm__tile");
    if (tile && !tile.disabled) click(tile);
  });

  deal(FIRST);
  playing = false;
  overlay.show({
    titleText: "Chimp Test",
    copyText: "Numbers appear in random squares. Click them in order from 1. The moment you click one, every number hides — the rest is memory. One mistake ends the run.",
    action: "Show the numbers",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      clearTimeout(holdTimer);
      root.innerHTML = "";
    },
  };
}
