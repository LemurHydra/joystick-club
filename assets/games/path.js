import { makeOverlay } from "./shared.js";

const LEVELS = [
  { size: 5, label: "5 × 5" },
  { size: 6, label: "6 × 6" },
  { size: 7, label: "7 × 7" },
];

const NEIGHBOURS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function buildPath(size) {
  const total = size * size;
  const neighboursOf = (at) => {
    const x = at % size;
    const y = Math.floor(at / size);
    const out = [];
    for (const [dx, dy] of NEIGHBOURS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      out.push(ny * size + nx);
    }
    return out;
  };

  for (let attempt = 0; attempt < 120; attempt += 1) {
    const visited = new Array(total).fill(false);
    const path = [];
    const start = Math.floor(Math.random() * total);
    const walk = (at) => {
      visited[at] = true;
      path.push(at);
      if (path.length === total) return true;
      const options = neighboursOf(at)
        .filter((n) => !visited[n])
        .map((n) => ({ n, onward: neighboursOf(n).filter((m) => !visited[m]).length }))
        .sort((a, b) => a.onward - b.onward);
      for (const option of options) {
        if (walk(option.n)) return true;
      }
      visited[at] = false;
      path.pop();
      return false;
    };
    if (walk(start)) return path;
  }
  return null;
}

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "pth";
  wrap.innerHTML = `
    <div class="pth__bar">
      <span class="pth__stat">Filled <strong data-filled>1</strong></span>
      <span class="pth__stat">Left <strong data-left>0</strong></span>
      <span class="pth__stat">Level <strong data-level>1</strong></span>
      <button type="button" class="btn pth__undo" data-action="undo">Undo</button>
    </div>
    <div class="pth__grid" data-grid role="grid" aria-label="Path painter grid"></div>
    <p class="pth__note">Tap a square next to the end of your line. Fill every square once.</p>`;
  root.append(wrap);

  const overlay = makeOverlay(root);
  const gridEl = wrap.querySelector("[data-grid]");
  const filledEl = wrap.querySelector("[data-filled]");
  const leftEl = wrap.querySelector("[data-left]");
  const levelEl = wrap.querySelector("[data-level]");
  const undoBtn = wrap.querySelector('[data-action="undo"]');

  let size = LEVELS[0].size;
  let levelIndex = 0;
  let route = [];
  let painted = [];
  let cells = [];
  let totalFilled = 0;
  let ended = false;

  function isAdjacent(a, b) {
    const ax = a % size;
    const ay = Math.floor(a / size);
    const bx = b % size;
    const by = Math.floor(b / size);
    return Math.abs(ax - bx) + Math.abs(ay - by) === 1;
  }

  function paint() {
    const last = painted[painted.length - 1];
    cells.forEach((cell, i) => {
      cell.className = "pth__cell";
      cell.textContent = "";
      if (painted.includes(i)) {
        cell.classList.add("is-painted");
        if (i === painted[0]) cell.classList.add("is-start");
        if (i === last) cell.classList.add("is-end");
      }
      if (last !== undefined && isAdjacent(last, i) && !painted.includes(i)) cell.classList.add("is-next");
    });
    filledEl.textContent = String(painted.length);
    leftEl.textContent = String(Math.max(0, size * size - painted.length));
    levelEl.textContent = `${levelIndex + 1} · ${LEVELS[levelIndex].label}`;
    undoBtn.disabled = painted.length <= 1 || ended;
    api.setScore(totalFilled + painted.length - 1);
  }

  function load(index) {
    levelIndex = index;
    size = LEVELS[index].size;
    route = buildPath(size);
    if (!route) route = Array.from({ length: size * size }, (_, i) => i);
    painted = [route[0]];
    ended = false;
    gridEl.innerHTML = "";
    gridEl.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    cells = [];
    for (let i = 0; i < size * size; i += 1) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "pth__cell";
      cell.dataset.at = String(i);
      cell.setAttribute("aria-label", `Square ${i + 1}`);
      gridEl.append(cell);
      cells.push(cell);
    }
    paint();
  }

  function deadEnd() {
    ended = true;
    paint();
    overlay.show({
      titleText: "Dead end",
      copyText: `${painted.length} of ${size * size} squares painted. The line cannot reach the rest — undo a step or start the grid again.`,
      action: "Retry grid",
      onAction: restart,
    });
  }

  function hasMove() {
    const last = painted[painted.length - 1];
    return cells.some((_, i) => !painted.includes(i) && isAdjacent(last, i));
  }

  function step(at) {
    if (ended) return;
    const last = painted[painted.length - 1];
    if (painted.includes(at) || !isAdjacent(last, at)) return;
    painted.push(at);
    paint();
    if (painted.length === size * size) {
      ended = true;
      totalFilled += painted.length - 1;
      paint();
      const lastLevel = levelIndex === LEVELS.length - 1;
      if (lastLevel) {
        api.submit(totalFilled);
        overlay.show({
          titleText: "Every square painted",
          copyText: `Three grids in ${totalFilled} steps. Fewer steps is a cleaner line.`,
          action: "Start again",
          onAction: restart,
        });
      } else {
        overlay.show({
          titleText: "Grid painted",
          copyText: `${painted.length - 1} steps for the ${LEVELS[levelIndex].label} grid. The next one is larger.`,
          action: "Next grid",
          onAction: () => {
            overlay.hide();
            load(levelIndex + 1);
          },
        });
      }
      return;
    }
    if (!hasMove()) deadEnd();
  }

  function undo() {
    if (painted.length <= 1 || ended) return;
    painted.pop();
    paint();
  }

  function onGridClick(event) {
    const cell = event.target.closest(".pth__cell");
    if (!cell) return;
    step(Number(cell.dataset.at));
  }

  function restart() {
    overlay.hide();
    totalFilled = 0;
    load(0);
  }

  gridEl.addEventListener("click", onGridClick);
  undoBtn.addEventListener("click", undo);

  load(0);
  overlay.show({
    titleText: "Path Painter",
    copyText: "Start where the dot is and walk the grid without lifting your brush or crossing your own line. Every square must be painted exactly once.",
    action: "Start painting",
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
      gridEl.removeEventListener("click", onGridClick);
      undoBtn.removeEventListener("click", undo);
      root.innerHTML = "";
    },
  };
}
