import { makeOverlay } from "./shared.js";

const SIZE = 5;

export const PIECES = [
  { name: "Slab", cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]] },
  { name: "Hook", cells: [[0, 0], [1, 0], [0, 1], [1, 1], [1, 2]] },
  { name: "Wall", cells: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]] },
  { name: "Square", cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { name: "Corner", cells: [[2, 0], [0, 1], [1, 1], [2, 1]] },
];

const key = (x, y) => y * SIZE + x;

function rotate(cells) {
  const turned = cells.map(([x, y]) => [-y, x]);
  const minX = Math.min(...turned.map(([x]) => x));
  const minY = Math.min(...turned.map(([, y]) => y));
  return turned.map(([x, y]) => [x - minX, y - minY]);
}

function normalise(cells) {
  const minX = Math.min(...cells.map(([x]) => x));
  const minY = Math.min(...cells.map(([, y]) => y));
  return cells.map(([x, y]) => [x - minX, y - minY]);
}

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "blk";
  wrap.innerHTML = `
    <div class="blk__bar">
      <span class="blk__stat">Pieces <strong data-left>5</strong></span>
      <span class="blk__stat">Moves <strong data-moves>0</strong></span>
      <button type="button" class="btn blk__rotate" data-action="rotate">Rotate</button>
      <button type="button" class="btn blk__reset" data-action="reset">Reset</button>
    </div>
    <div class="blk__tray" data-tray role="group" aria-label="Pieces to place"></div>
    <div class="blk__grid" data-grid role="grid" aria-label="Block fit board"></div>
    <p class="blk__note">Pick a piece, rotate it if you need, then tap a square to drop it in.</p>`;
  root.append(wrap);

  const overlay = makeOverlay(root);
  const trayEl = wrap.querySelector("[data-tray]");
  const gridEl = wrap.querySelector("[data-grid]");
  const leftEl = wrap.querySelector("[data-left]");
  const movesEl = wrap.querySelector("[data-moves]");
  const rotateBtn = wrap.querySelector('[data-action="rotate"]');
  const resetBtn = wrap.querySelector('[data-action="reset"]');

  let pieces = [];
  let selected = -1;
  let cells = [];
  let moves = 0;
  let done = false;

  function setup() {
    pieces = PIECES.map((piece, i) => ({ ...piece, id: i, shape: normalise(piece.cells), placed: null }));
    selected = -1;
    moves = 0;
    done = false;
    buildGrid();
    paint();
  }

  function buildGrid() {
    gridEl.innerHTML = "";
    cells = [];
    for (let i = 0; i < SIZE * SIZE; i += 1) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "blk__cell";
      cell.dataset.at = String(i);
      gridEl.append(cell);
      cells.push(cell);
    }
  }

  function occupied() {
    const map = new Map();
    for (const piece of pieces) {
      if (!piece.placed) continue;
      for (const [dx, dy] of piece.placed.shape) {
        map.set(key(piece.placed.x + dx, piece.placed.y + dy), piece.id);
      }
    }
    return map;
  }

  function fits(shape, x, y) {
    const map = occupied();
    return shape.every(([dx, dy]) => {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) return false;
      return !map.has(key(nx, ny));
    });
  }

  function paint() {
    const map = occupied();
    cells.forEach((cell, i) => {
      cell.className = "blk__cell";
      cell.textContent = "";
      if (map.has(i)) {
        cell.classList.add("is-filled");
        cell.dataset.piece = String(map.get(i));
      } else {
        delete cell.dataset.piece;
      }
      cell.setAttribute("aria-label", `Square ${i + 1}${map.has(i) ? ", filled" : ", empty"}`);
    });
    trayEl.innerHTML = "";
    pieces.forEach((piece) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "blk__piece";
      if (piece.placed) button.classList.add("is-placed");
      if (piece.id === selected) button.classList.add("is-selected");
      button.dataset.piece = String(piece.id);
      button.disabled = !!piece.placed;
      button.setAttribute("aria-label", `${piece.name} piece${piece.placed ? ", placed" : ""}`);
      const shape = document.createElement("span");
      shape.className = "blk__shape";
      const width = Math.max(...piece.shape.map(([x]) => x)) + 1;
      const height = Math.max(...piece.shape.map(([, y]) => y)) + 1;
      shape.style.gridTemplateColumns = `repeat(${width}, 1fr)`;
      const taken = new Set(piece.shape.map(([x, y]) => y * width + x));
      for (let i = 0; i < width * height; i += 1) {
        const dot = document.createElement("span");
        dot.className = "blk__dot";
        if (taken.has(i)) dot.classList.add("is-on");
        shape.append(dot);
      }
      button.append(shape);
      trayEl.append(button);
    });
    const placedCount = pieces.filter((piece) => piece.placed).length;
    leftEl.textContent = String(pieces.length - placedCount);
    movesEl.textContent = String(moves);
    rotateBtn.disabled = selected < 0;
    api.setScore(moves);
  }

  function rotateSelected() {
    if (selected < 0 || done) return;
    const piece = pieces[selected];
    piece.shape = rotate(piece.shape);
    moves += 1;
    paint();
  }

  function pick(id) {
    if (done) return;
    const piece = pieces[id];
    if (!piece || piece.placed) return;
    selected = selected === id ? -1 : id;
    paint();
  }

  function place(x, y) {
    if (done || selected < 0) return;
    const piece = pieces[selected];
    if (!fits(piece.shape, x, y)) return;
    piece.placed = { x, y, shape: piece.shape };
    selected = -1;
    moves += 1;
    paint();
    if (pieces.every((p) => p.placed)) finish();
  }

  function finish() {
    done = true;
    paint();
    api.submit(moves);
    overlay.show({
      titleText: "Everything fits",
      copyText: `Five pieces packed into the board in ${moves} moves. Fewer moves and fewer rotations is the tighter fit.`,
      action: "Pack it again",
      onAction: restart,
    });
  }

  function onGridClick(event) {
    const cell = event.target.closest(".blk__cell");
    if (!cell) return;
    const at = Number(cell.dataset.at);
    if (cell.dataset.piece !== undefined && selected < 0) {
      const piece = pieces[Number(cell.dataset.piece)];
      if (piece) {
        piece.placed = null;
        moves += 1;
        paint();
      }
      return;
    }
    place(at % SIZE, Math.floor(at / SIZE));
  }

  function onTrayClick(event) {
    const button = event.target.closest(".blk__piece");
    if (!button) return;
    pick(Number(button.dataset.piece));
  }

  function restart() {
    overlay.hide();
    setup();
  }

  trayEl.addEventListener("click", onTrayClick);
  gridEl.addEventListener("click", onGridClick);
  rotateBtn.addEventListener("click", rotateSelected);
  resetBtn.addEventListener("click", restart);

  setup();
  overlay.show({
    titleText: "Block Fit",
    copyText: "Five odd shapes, one square board, no overlapping. Choose a piece, rotate it if it helps, then tap where its top-left corner should sit. Tap a placed piece to lift it again.",
    action: "Start packing",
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
      trayEl.removeEventListener("click", onTrayClick);
      gridEl.removeEventListener("click", onGridClick);
      rotateBtn.removeEventListener("click", rotateSelected);
      resetBtn.removeEventListener("click", restart);
      root.innerHTML = "";
    },
  };
}
