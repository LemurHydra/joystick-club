import { makeOverlay } from "./shared.js";

const SIZE = 6;
const N = 1;
const E = 2;
const S = 4;
const W = 8;

const GLYPH = {
  0: "·",
  1: "│",
  4: "│",
  5: "│",
  2: "─",
  8: "─",
  10: "─",
  3: "└",
  9: "┘",
  6: "┌",
  12: "┐",
  7: "├",
  13: "┤",
  11: "┴",
  14: "┬",
  15: "┼",
};

const OPPOSITE = { 1: S, 2: W, 4: N, 8: E };
const STEP = {
  1: [0, -1],
  2: [1, 0],
  4: [0, 1],
  8: [-1, 0],
};

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "pipe";
  root.append(wrap);

  const bar = document.createElement("div");
  bar.className = "pipe__bar";
  bar.innerHTML = '<span class="pipe__stat">Turns <strong data-stat="moves">0</strong></span><span class="pipe__hint">Connect the tap to the drain</span>';
  wrap.append(bar);

  const gridEl = document.createElement("div");
  gridEl.className = "pipe__grid";
  gridEl.setAttribute("role", "grid");
  gridEl.setAttribute("aria-label", "Pipe grid");
  wrap.append(gridEl);

  const overlay = makeOverlay(root);
  const movesEl = bar.querySelector('[data-stat="moves"]');

  let pieces = [];
  let cells = [];
  let moves = 0;
  let solved = false;

  const index = (x, y) => y * SIZE + x;

  function rotate(mask) {
    return ((mask << 1) | (mask >> 3)) & 15;
  }

  function buildTree() {
    const masks = new Array(SIZE * SIZE).fill(0);
    const seen = new Array(SIZE * SIZE).fill(false);
    const start = Math.floor(Math.random() * SIZE * SIZE);
    const stack = [start];
    seen[start] = true;
    while (stack.length) {
      const at = stack[stack.length - 1];
      const x = at % SIZE;
      const y = Math.floor(at / SIZE);
      const options = [];
      if (y > 0 && !seen[index(x, y - 1)]) options.push([0, -1, N]);
      if (x < SIZE - 1 && !seen[index(x + 1, y)]) options.push([1, 0, E]);
      if (y < SIZE - 1 && !seen[index(x, y + 1)]) options.push([0, 1, S]);
      if (x > 0 && !seen[index(x - 1, y)]) options.push([-1, 0, W]);
      if (!options.length) {
        stack.pop();
        continue;
      }
      const [dx, dy, dir] = options[Math.floor(Math.random() * options.length)];
      const next = index(x + dx, y + dy);
      masks[at] |= dir;
      masks[next] |= OPPOSITE[dir];
      seen[next] = true;
      stack.push(next);
    }
    return masks;
  }

  function watered() {
    const wet = new Set([0]);
    const queue = [0];
    while (queue.length) {
      const at = queue.pop();
      const x = at % SIZE;
      const y = Math.floor(at / SIZE);
      const mask = current(at);
      for (const dir of [N, E, S, W]) {
        if (!(mask & dir)) continue;
        const [dx, dy] = STEP[dir];
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) continue;
        const next = index(nx, ny);
        if (wet.has(next)) continue;
        if (!(current(next) & OPPOSITE[dir])) continue;
        wet.add(next);
        queue.push(next);
      }
    }
    return wet;
  }

  function current(at) {
    let mask = pieces[at].base;
    for (let i = 0; i < pieces[at].rot; i += 1) mask = rotate(mask);
    return mask;
  }

  function paint() {
    const wet = watered();
    cells.forEach((cell, at) => {
      const mask = current(at);
      cell.textContent = GLYPH[mask] || "·";
      cell.dataset.mask = String(mask);
      cell.classList.toggle("is-wet", wet.has(at));
      cell.classList.toggle("is-source", at === 0);
      cell.classList.toggle("is-drain", at === SIZE * SIZE - 1);
      cell.setAttribute("aria-label", `Row ${Math.floor(at / SIZE) + 1}, column ${(at % SIZE) + 1}, rotate pipe`);
    });
    movesEl.textContent = String(moves);
    api.setScore(moves);
  }

  function check() {
    if (solved) return;
    if (!watered().has(SIZE * SIZE - 1)) return;
    solved = true;
    api.submit(moves);
    overlay.show({
      titleText: "Water runs",
      copyText: `The tap reached the drain in ${moves} turn${moves === 1 ? "" : "s"}. Fewer turns is a cleaner run.`,
      action: "New pipes",
      onAction: restart,
    });
  }

  function rotateAt(at) {
    if (solved || !overlay.el.hidden) return;
    pieces[at].rot = (pieces[at].rot + 1) % 4;
    moves += 1;
    paint();
    check();
  }

  function build() {
    const masks = buildTree();
    pieces = masks.map((base) => ({ base, rot: Math.floor(Math.random() * 4) }));
    let guard = 0;
    while (watered().has(SIZE * SIZE - 1) && guard < 60) {
      pieces[SIZE * SIZE - 1].rot = (pieces[SIZE * SIZE - 1].rot + 1) % 4;
      guard += 1;
    }
    cells = [];
    gridEl.innerHTML = "";
    for (let i = 0; i < SIZE * SIZE; i += 1) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "pipe__cell";
      cell.dataset.at = String(i);
      cell.setAttribute("role", "gridcell");
      gridEl.append(cell);
      cells.push(cell);
    }
  }

  function onGridClick(event) {
    const cell = event.target.closest(".pipe__cell");
    if (!cell) return;
    rotateAt(Number(cell.dataset.at));
  }

  gridEl.addEventListener("click", onGridClick);

  function restart() {
    solved = false;
    moves = 0;
    overlay.hide();
    build();
    paint();
  }

  restart();
  overlay.show({
    titleText: "Pipe Dream",
    copyText: "Every pipe can spin. Turn them so the tap in the corner feeds a chain all the way to the drain. Water flows only through joined ends.",
    action: "Start turning",
    onAction: restart,
  });

  return {
    restart() {
      restart();
    },
    destroy() {
      gridEl.removeEventListener("click", onGridClick);
      root.innerHTML = "";
    },
  };
}
