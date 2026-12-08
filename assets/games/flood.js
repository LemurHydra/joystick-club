import { makeOverlay } from "./shared.js";

const SIZE = 14;
const COLORS = 6;
const LIMIT = 25;
const HUES = ["#d93a2b", "#2036de", "#efc144", "#2f9b58", "#b055d9", "#e07b1f"];

function randomBoard() {
  const board = new Array(SIZE * SIZE);
  for (let i = 0; i < board.length; i += 1) board[i] = Math.floor(Math.random() * COLORS);
  return board;
}

function region(board, color) {
  const own = new Set([0]);
  const queue = [0];
  while (queue.length) {
    const at = queue.pop();
    const x = at % SIZE;
    const y = Math.floor(at / SIZE);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) continue;
      const next = ny * SIZE + nx;
      if (own.has(next) || board[next] !== color) continue;
      own.add(next);
      queue.push(next);
    }
  }
  return own;
}

function grow(board, own, color) {
  const next = new Set(own);
  const queue = [...own];
  while (queue.length) {
    const at = queue.pop();
    const x = at % SIZE;
    const y = Math.floor(at / SIZE);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) continue;
      const candidate = ny * SIZE + nx;
      if (next.has(candidate) || board[candidate] !== color) continue;
      next.add(candidate);
      queue.push(candidate);
    }
  }
  return next;
}

function greedySolvable(board) {
  let own = region(board, board[0]);
  for (let step = 1; step <= LIMIT; step += 1) {
    let best = 0;
    let bestSize = own.size;
    for (let color = 0; color < COLORS; color += 1) {
      if (color === board[0]) continue;
      const size = grow(board, own, color).size;
      if (size > bestSize) {
        bestSize = size;
        best = color;
      }
    }
    if (bestSize === own.size) return false;
    for (const at of grow(board, own, best)) own.add(at);
    if (own.size === SIZE * SIZE) return true;
  }
  return own.size === SIZE * SIZE;
}

function buildBoard() {
  let board = randomBoard();
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const candidate = randomBoard();
    if (greedySolvable(candidate)) return candidate;
    board = candidate;
  }
  return board;
}

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "fld";
  wrap.innerHTML = `
    <div class="fld__bar">
      <span class="fld__stat">Moves <strong data-moves>0</strong></span>
      <span class="fld__stat">Left <strong data-left>${LIMIT}</strong></span>
      <span class="fld__stat">Filled <strong data-filled>0%</strong></span>
      <button type="button" class="btn fld__reset" data-action="reset">New board</button>
    </div>
    <div class="fld__grid" data-grid role="grid" aria-label="Colour flood board"></div>
    <div class="fld__swatches" data-swatches role="group" aria-label="Pick a colour"></div>`;
  root.append(wrap);

  const overlay = makeOverlay(root);
  const gridEl = wrap.querySelector("[data-grid]");
  const swatchEl = wrap.querySelector("[data-swatches]");
  const movesEl = wrap.querySelector("[data-moves]");
  const leftEl = wrap.querySelector("[data-left]");
  const filledEl = wrap.querySelector("[data-filled]");
  const resetBtn = wrap.querySelector('[data-action="reset"]');

  let board = [];
  let own = new Set();
  let moves = 0;
  let cells = [];
  let ended = false;

  for (let color = 0; color < COLORS; color += 1) {
    const swatch = document.createElement("button");
    swatch.type = "button";
    swatch.className = "fld__swatch";
    swatch.dataset.color = String(color);
    swatch.style.background = HUES[color];
    swatch.setAttribute("aria-label", `Flood with colour ${color + 1}`);
    swatchEl.append(swatch);
  }

  function paint() {
    cells.forEach((cell, i) => {
      cell.style.background = HUES[board[i]];
      cell.classList.toggle("is-own", own.has(i));
    });
    movesEl.textContent = String(moves);
    leftEl.textContent = String(Math.max(0, LIMIT - moves));
    filledEl.textContent = `${Math.round((own.size / (SIZE * SIZE)) * 100)}%`;
    for (const swatch of swatchEl.querySelectorAll(".fld__swatch")) {
      swatch.disabled = ended || Number(swatch.dataset.color) === board[0];
      swatch.classList.toggle("is-current", Number(swatch.dataset.color) === board[0]);
    }
    api.setScore(moves);
  }

  function build() {
    gridEl.innerHTML = "";
    cells = [];
    for (let i = 0; i < SIZE * SIZE; i += 1) {
      const cell = document.createElement("span");
      cell.className = "fld__cell";
      gridEl.append(cell);
      cells.push(cell);
    }
    board = buildBoard();
    own = region(board, board[0]);
    moves = 0;
    ended = false;
    paint();
  }

  function finish(win) {
    ended = true;
    paint();
    if (win) {
      api.submit(moves);
      overlay.show({
        titleText: "One colour",
        copyText: `The whole board flooded in ${moves} moves. The limit is ${LIMIT} — fewer moves is better.`,
        action: "New board",
        onAction: restart,
      });
      return;
    }
    overlay.show({
      titleText: "Out of moves",
      copyText: `${Math.round((own.size / (SIZE * SIZE)) * 100)}% of the board flooded in ${LIMIT} moves. Close, but the clock ran out.`,
      action: "Try another",
      onAction: restart,
    });
  }

  function flood(color) {
    if (ended || color === board[0]) return;
    for (let i = 0; i < board.length; i += 1) {
      if (own.has(i)) board[i] = color;
    }
    own = grow(board, own, color);
    moves += 1;
    paint();
    if (own.size === SIZE * SIZE) finish(true);
    else if (moves >= LIMIT) finish(false);
  }

  function onSwatchClick(event) {
    const swatch = event.target.closest(".fld__swatch");
    if (!swatch) return;
    flood(Number(swatch.dataset.color));
  }

  function restart() {
    overlay.hide();
    build();
  }

  swatchEl.addEventListener("click", onSwatchClick);
  resetBtn.addEventListener("click", restart);

  build();
  overlay.show({
    titleText: "Color Flood",
    copyText: `The top-left block is your puddle. Pick a colour and it swallows every touching square of that colour. Cover all ${SIZE * SIZE} squares within ${LIMIT} moves.`,
    action: "Start flooding",
    onAction: () => {
      overlay.hide();
      paint();
    },
  });

  return {
    restart() {
      restart();
    },
    destroy() {
      swatchEl.removeEventListener("click", onSwatchClick);
      resetBtn.removeEventListener("click", restart);
      root.innerHTML = "";
    },
  };
}
