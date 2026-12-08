import { makeOverlay } from "./shared.js";

const COLS = 4;
const ROWS = 5;

export const LAYOUTS = [
  {
    label: "Classic",
    pieces: [
      { x: 1, y: 0, w: 2, h: 2, big: true },
      { x: 0, y: 0, w: 1, h: 2 },
      { x: 3, y: 0, w: 1, h: 2 },
      { x: 1, y: 2, w: 2, h: 1 },
      { x: 0, y: 2, w: 1, h: 2 },
      { x: 3, y: 2, w: 1, h: 2 },
      { x: 1, y: 3, w: 1, h: 1 },
      { x: 2, y: 3, w: 1, h: 1 },
      { x: 0, y: 4, w: 2, h: 1 },
    ],
  },
  {
    label: "Split",
    pieces: [
      { x: 1, y: 0, w: 2, h: 2, big: true },
      { x: 0, y: 0, w: 1, h: 1 },
      { x: 3, y: 0, w: 1, h: 1 },
      { x: 0, y: 1, w: 1, h: 1 },
      { x: 3, y: 1, w: 1, h: 1 },
      { x: 0, y: 2, w: 1, h: 2 },
      { x: 3, y: 2, w: 1, h: 2 },
      { x: 1, y: 2, w: 2, h: 1 },
      { x: 1, y: 3, w: 1, h: 1 },
      { x: 2, y: 3, w: 1, h: 1 },
      { x: 0, y: 4, w: 2, h: 1 },
    ],
  },
  {
    label: "Easy",
    pieces: [
      { x: 1, y: 0, w: 2, h: 2, big: true },
      { x: 0, y: 0, w: 1, h: 2 },
      { x: 3, y: 0, w: 1, h: 2 },
      { x: 0, y: 2, w: 2, h: 1 },
      { x: 2, y: 2, w: 2, h: 1 },
      { x: 1, y: 3, w: 1, h: 1 },
      { x: 2, y: 3, w: 1, h: 1 },
    ],
  },
];

const STEP = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "kl";
  wrap.innerHTML = `
    <div class="kl__bar">
      <span class="kl__stat">Moves <strong data-moves>0</strong></span>
      <span class="kl__stat">Board <strong data-board>1</strong></span>
      <span class="kl__hint">Click a block, then slide it</span>
    </div>
    <div class="kl__frame">
      <div class="kl__board" data-grid role="grid" aria-label="Klotski board"></div>
    </div>
    <div class="kl__pad">
      <button type="button" class="kl__key" data-dir="up" aria-label="Slide up">▲</button>
      <button type="button" class="kl__key" data-dir="left" aria-label="Slide left">◀</button>
      <button type="button" class="kl__key" data-dir="down" aria-label="Slide down">▼</button>
      <button type="button" class="kl__key" data-dir="right" aria-label="Slide right">▶</button>
    </div>`;
  root.append(wrap);

  const overlay = makeOverlay(root);
  const boardEl = wrap.querySelector("[data-grid]");
  const movesEl = wrap.querySelector("[data-moves]");
  const boardNoEl = wrap.querySelector("[data-board]");

  let pieces = [];
  let selected = -1;
  let moves = 0;
  let totalMoves = 0;
  let layoutIndex = 0;
  let done = false;

  function loadBoard(index) {
    pieces = LAYOUTS[index].pieces.map((piece, i) => ({ ...piece, id: i }));
    selected = -1;
    moves = 0;
    done = false;
    boardNoEl.textContent = String(index + 1);
    paint();
  }

  function occupancy() {
    const grid = Array.from({ length: ROWS }, () => new Array(COLS).fill(-1));
    for (const piece of pieces) {
      for (let y = piece.y; y < piece.y + piece.h; y += 1) {
        for (let x = piece.x; x < piece.x + piece.w; x += 1) grid[y][x] = piece.id;
      }
    }
    return grid;
  }

  function canMove(piece, dx, dy) {
    const nx = piece.x + dx;
    const ny = piece.y + dy;
    if (nx < 0 || ny < 0 || nx + piece.w > COLS || ny + piece.h > ROWS) return false;
    const grid = occupancy();
    for (let y = ny; y < ny + piece.h; y += 1) {
      for (let x = nx; x < nx + piece.w; x += 1) {
        if (grid[y][x] !== -1 && grid[y][x] !== piece.id) return false;
      }
    }
    return true;
  }

  function paint() {
    boardEl.innerHTML = "";
    for (let i = 0; i < COLS * ROWS; i += 1) {
      const cell = document.createElement("span");
      cell.className = "kl__cell";
      cell.style.left = `${(i % COLS) * 25}%`;
      cell.style.top = `${Math.floor(i / COLS) * 20}%`;
      boardEl.append(cell);
    }
    for (const piece of pieces) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "kl__piece";
      if (piece.big) el.classList.add("is-big");
      if (piece.w > 1 && piece.h === 1) el.classList.add("is-wide");
      if (piece.w === 1 && piece.h > 1) el.classList.add("is-tall");
      if (piece.w === 1 && piece.h === 1) el.classList.add("is-single");
      if (piece.id === selected) el.classList.add("is-selected");
      el.dataset.piece = String(piece.id);
      el.style.left = `${piece.x * 25}%`;
      el.style.top = `${piece.y * 20}%`;
      el.style.width = `${piece.w * 25}%`;
      el.style.height = `${piece.h * 20}%`;
      el.textContent = piece.big ? "★" : "";
      el.setAttribute("aria-label", `${piece.big ? "Large block" : "Block"} at row ${piece.y + 1}, column ${piece.x + 1}`);
      boardEl.append(el);
    }
    movesEl.textContent = String(moves);
    api.setScore(totalMoves + moves);
  }

  function finish() {
    done = true;
    totalMoves += moves;
    const last = layoutIndex === LAYOUTS.length - 1;
    if (last) {
      api.submit(totalMoves);
      overlay.show({
        titleText: "Exit cleared",
        copyText: `Three boards unlocked in ${totalMoves} moves all told. Fewer moves is the score.`,
        action: "Start over",
        onAction: restart,
      });
      return;
    }
    overlay.show({
      titleText: "Board cleared",
      copyText: `The big block is out in ${moves} moves. The next board is tighter.`,
      action: "Next board",
      onAction: () => {
        layoutIndex += 1;
        overlay.hide();
        loadBoard(layoutIndex);
      },
    });
  }

  function slide(dir) {
    if (done || selected < 0 || !overlay.el.hidden) return;
    const step = STEP[dir];
    if (!step) return;
    const piece = pieces[selected];
    if (!canMove(piece, step[0], step[1])) return;
    piece.x += step[0];
    piece.y += step[1];
    moves += 1;
    paint();
    const big = pieces.find((p) => p.big);
    if (big && big.x === 1 && big.y === 3) finish();
  }

  function onBoardClick(event) {
    const pieceEl = event.target.closest(".kl__piece");
    if (!pieceEl || done) return;
    const id = Number(pieceEl.dataset.piece);
    selected = selected === id ? -1 : id;
    paint();
  }

  function onPadClick(event) {
    const key = event.target.closest(".kl__key");
    if (!key) return;
    slide(key.dataset.dir);
  }

  function onKeyDown(event) {
    const map = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
    const dir = map[event.key];
    if (!dir) return;
    event.preventDefault();
    slide(dir);
  }

  boardEl.addEventListener("click", onBoardClick);
  wrap.querySelector(".kl__pad").addEventListener("click", onPadClick);
  window.addEventListener("keydown", onKeyDown);

  function restart() {
    layoutIndex = 0;
    totalMoves = 0;
    overlay.hide();
    loadBoard(0);
  }

  restart();
  overlay.show({
    titleText: "Klotski",
    copyText: "Clear a path to the bottom exit and slide the big star block out. Click a block to lift it, then use the arrows or the pad to slide it into the gap.",
    action: "Open the board",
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
      boardEl.removeEventListener("click", onBoardClick);
      window.removeEventListener("keydown", onKeyDown);
      root.innerHTML = "";
    },
  };
}
