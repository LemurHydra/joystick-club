import { makeOverlay } from "./shared.js";

const SIZE = 7;
const HOLES = [];
for (let y = 0; y < SIZE; y += 1) {
  for (let x = 0; x < SIZE; x += 1) {
    const inCross = (x >= 2 && x <= 4) || (y >= 2 && y <= 4);
    if (inCross) HOLES.push({ x, y });
  }
}
const CENTER = 3 * SIZE + 3;
const DIRECTIONS = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
];

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "peg";
  wrap.innerHTML = `
    <div class="peg__bar">
      <span class="peg__stat">Pegs left <strong data-pegs>32</strong></span>
      <span class="peg__stat">Jumps <strong data-jumps>0</strong></span>
      <button type="button" class="btn peg__restart" data-action="reset">Reset</button>
    </div>
    <div class="peg__board" data-board role="grid" aria-label="Peg solitaire board"></div>
    <p class="peg__note">Jump one peg over another into a hole. The jumped peg is removed.</p>`;
  root.append(wrap);

  const overlay = makeOverlay(root);
  const boardEl = wrap.querySelector("[data-board]");
  const pegsEl = wrap.querySelector("[data-pegs]");
  const jumpsEl = wrap.querySelector("[data-jumps]");
  const resetBtn = wrap.querySelector('[data-action="reset"]');

  const idx = (x, y) => y * SIZE + x;
  const inBoard = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE && (((x >= 2 && x <= 4) || (y >= 2 && y <= 4)));

  let filled = new Set();
  let picked = -1;
  let jumps = 0;
  let ended = false;
  let cells = new Map();

  function startBoard() {
    filled = new Set();
    for (const hole of HOLES) filled.add(idx(hole.x, hole.y));
    filled.delete(CENTER);
    picked = -1;
    jumps = 0;
    ended = false;
    paint();
  }

  function buildBoard() {
    boardEl.innerHTML = "";
    cells = new Map();
    for (const hole of HOLES) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "peg__cell";
      cell.style.gridColumn = String(hole.x + 1);
      cell.style.gridRow = String(hole.y + 1);
      cell.dataset.hole = String(idx(hole.x, hole.y));
      boardEl.append(cell);
      cells.set(idx(hole.x, hole.y), cell);
    }
  }

  function legalJumpsFrom(from) {
    const x = from % SIZE;
    const y = Math.floor(from / SIZE);
    const out = [];
    for (const [dx, dy] of DIRECTIONS) {
      const mid = idx(x + dx, y + dy);
      const to = idx(x + 2 * dx, y + 2 * dy);
      if (!inBoard(x + dx, y + dy) || !inBoard(x + 2 * dx, y + 2 * dy)) continue;
      if (filled.has(mid) && !filled.has(to)) out.push({ mid, to });
    }
    return out;
  }

  function anyJump() {
    for (const at of filled) if (legalJumpsFrom(at).length) return true;
    return false;
  }

  function paint() {
    for (const [at, cell] of cells) {
      cell.className = "peg__cell";
      cell.textContent = "";
      if (filled.has(at)) {
        cell.classList.add("is-peg");
        cell.setAttribute("aria-label", "Peg");
      } else {
        cell.classList.add("is-hole");
        cell.setAttribute("aria-label", "Empty hole");
      }
      if (at === picked) cell.classList.add("is-picked");
      if (picked >= 0 && legalJumpsFrom(picked).some((jump) => jump.to === at)) cell.classList.add("is-target");
    }
    pegsEl.textContent = String(filled.size);
    jumpsEl.textContent = String(jumps);
    resetBtn.disabled = ended;
    api.setScore(filled.size);
  }

  function finishLeft() {
    ended = true;
    api.submit(filled.size);
    overlay.show({
      titleText: filled.size === 1 ? "One peg left" : "No jumps left",
      copyText:
        filled.size === 1
          ? `A perfect finish: one peg in ${jumps} jumps. Fewer pegs left is a better game.`
          : `${filled.size} pegs left after ${jumps} jumps. Reset and try to finish with a single peg.`,
      action: "Play again",
      onAction: restart,
    });
  }

  function onBoardClick(event) {
    const cell = event.target.closest(".peg__cell");
    if (!cell || ended) return;
    const at = Number(cell.dataset.hole);
    if (filled.has(at)) {
      picked = picked === at ? -1 : at;
      paint();
      return;
    }
    if (picked < 0) return;
    const jump = legalJumpsFrom(picked).find((option) => option.to === at);
    if (!jump) return;
    filled.delete(jump.mid);
    filled.delete(picked);
    filled.add(at);
    jumps += 1;
    picked = -1;
    paint();
    if (filled.size === 1 || !anyJump()) finishLeft();
  }

  function restart() {
    overlay.hide();
    startBoard();
  }

  boardEl.addEventListener("click", onBoardClick);
  resetBtn.addEventListener("click", restart);

  buildBoard();
  startBoard();
  overlay.show({
    titleText: "Peg Solitaire",
    copyText: "The centre hole starts empty. Jump a peg over its neighbour into an empty hole to remove the neighbour. Leave as few pegs on the cross as you can — one is perfect.",
    action: "Start jumping",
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
      resetBtn.removeEventListener("click", restart);
      root.innerHTML = "";
    },
  };
}
