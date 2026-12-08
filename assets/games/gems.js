import { makeOverlay } from "./shared.js";

const SIZE = 8;
const TYPES = 6;
const SECONDS = 60;
const SHAPES = ["◆", "●", "▲", "■", "★", "✦"];

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "gem";
  wrap.innerHTML = `
    <div class="gem__bar">
      <span class="gem__stat">Score <strong data-score>0</strong></span>
      <span class="gem__stat">Time <strong data-time>${SECONDS}</strong></span>
      <button type="button" class="btn gem__shuffle" data-action="shuffle">Shuffle</button>
    </div>
    <div class="gem__grid" data-grid role="grid" aria-label="Gem board"></div>
    <p class="gem__note">Swap two touching gems to line up three or more.</p>`;
  root.append(wrap);

  const overlay = makeOverlay(root);
  const gridEl = wrap.querySelector("[data-grid]");
  const scoreEl = wrap.querySelector("[data-score]");
  const timeEl = wrap.querySelector("[data-time]");
  const shuffleBtn = wrap.querySelector('[data-action="shuffle"]');

  let board = [];
  let cells = [];
  let selected = -1;
  let score = 0;
  let left = SECONDS;
  let clock = 0;
  let busy = false;
  let playing = false;

  const at = (x, y) => y * SIZE + x;
  const inGrid = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;

  function randomType() {
    return Math.floor(Math.random() * TYPES);
  }

  function newBoard() {
    board = new Array(SIZE * SIZE).fill(0);
    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        let type = randomType();
        let guard = 0;
        while (guard < 40 && createsMatch(x, y, type)) {
          type = randomType();
          guard += 1;
        }
        board[at(x, y)] = type;
      }
    }
    if (!hasMove()) newBoard();
  }

  function createsMatch(x, y, type) {
    const left1 = x >= 1 ? board[at(x - 1, y)] : -1;
    const left2 = x >= 2 ? board[at(x - 2, y)] : -1;
    const up1 = y >= 1 ? board[at(x, y - 1)] : -1;
    const up2 = y >= 2 ? board[at(x, y - 2)] : -1;
    return (left1 === type && left2 === type) || (up1 === type && up2 === type);
  }

  function matches() {
    const hit = new Set();
    for (let y = 0; y < SIZE; y += 1) {
      let run = 1;
      for (let x = 1; x <= SIZE; x += 1) {
        const same = x < SIZE && board[at(x, y)] >= 0 && board[at(x, y)] === board[at(x - 1, y)];
        if (same) run += 1;
        else {
          if (run >= 3) for (let k = x - run; k < x; k += 1) hit.add(at(k, y));
          run = 1;
        }
      }
    }
    for (let x = 0; x < SIZE; x += 1) {
      let run = 1;
      for (let y = 1; y <= SIZE; y += 1) {
        const same = y < SIZE && board[at(x, y)] >= 0 && board[at(x, y)] === board[at(x, y - 1)];
        if (same) run += 1;
        else {
          if (run >= 3) for (let k = y - run; k < y; k += 1) hit.add(at(x, k));
          run = 1;
        }
      }
    }
    return hit;
  }

  function paint() {
    cells.forEach((cell, i) => {
      const type = board[i];
      cell.className = "gem__cell";
      cell.dataset.type = String(Math.max(0, type));
      cell.textContent = type >= 0 ? SHAPES[type] : "";
      if (i === selected) cell.classList.add("is-selected");
      cell.setAttribute("aria-label", `Row ${Math.floor(i / SIZE) + 1}, column ${(i % SIZE) + 1}`);
    });
    scoreEl.textContent = String(score);
    timeEl.textContent = String(Math.max(0, left));
    shuffleBtn.disabled = !playing;
    api.setScore(score);
  }

  function collapse() {
    for (let x = 0; x < SIZE; x += 1) {
      const stack = [];
      for (let y = SIZE - 1; y >= 0; y -= 1) {
        const type = board[at(x, y)];
        if (type >= 0) stack.push(type);
      }
      for (let y = SIZE - 1, i = 0; y >= 0; y -= 1, i += 1) {
        board[at(x, y)] = i < stack.length ? stack[i] : randomType();
      }
    }
  }

  function resolve() {
    let combo = 0;
    let hit = matches();
    while (hit.size && combo < 30) {
      combo += 1;
      score += hit.size * 10 * combo;
      for (const i of hit) board[i] = -1;
      paint();
      collapse();
      hit = matches();
    }
    if (!hasMove()) {
      newBoard();
      paint();
    }
  }

  function swap(a, b) {
    const tmp = board[a];
    board[a] = board[b];
    board[b] = tmp;
  }

  function hasMove() {
    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        for (const [dx, dy] of [[1, 0], [0, 1]]) {
          if (!inGrid(x + dx, y + dy)) continue;
          const a = at(x, y);
          const b = at(x + dx, y + dy);
          swap(a, b);
          const ok = matches().size > 0;
          swap(a, b);
          if (ok) return true;
        }
      }
    }
    return false;
  }

  function trySwap(a, b) {
    if (busy || !playing) return;
    swap(a, b);
    if (!matches().size) {
      swap(a, b);
      selected = -1;
      paint();
      return;
    }
    busy = true;
    selected = -1;
    paint();
    resolve();
    busy = false;
    if (left <= 0) finish();
  }

  function finish() {
    playing = false;
    clearInterval(clock);
    paint();
    api.submit(score);
    overlay.show({
      titleText: "Time on the gems",
      copyText: `${score} points in sixty seconds. Longer cascades pay more, so set them up.`,
      action: "Play again",
      onAction: restart,
    });
  }

  function buildGrid() {
    gridEl.innerHTML = "";
    cells = [];
    for (let i = 0; i < SIZE * SIZE; i += 1) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "gem__cell";
      cell.dataset.index = String(i);
      gridEl.append(cell);
      cells.push(cell);
    }
  }

  function onGridClick(event) {
    const cell = event.target.closest(".gem__cell");
    if (!cell || busy || !playing) return;
    const index = Number(cell.dataset.index);
    if (selected < 0) {
      selected = index;
      paint();
      return;
    }
    if (selected === index) {
      selected = -1;
      paint();
      return;
    }
    const sx = selected % SIZE;
    const sy = Math.floor(selected / SIZE);
    const tx = index % SIZE;
    const ty = Math.floor(index / SIZE);
    if (Math.abs(sx - tx) + Math.abs(sy - ty) !== 1) {
      selected = index;
      paint();
      return;
    }
    const from = selected;
    selected = -1;
    trySwap(from, index);
  }

  function shuffle() {
    if (!playing) return;
    newBoard();
    resolve();
    paint();
  }

  function start() {
    clearInterval(clock);
    score = 0;
    left = SECONDS;
    selected = -1;
    busy = false;
    playing = true;
    newBoard();
    paint();
    clock = setInterval(() => {
      if (!playing) return;
      left -= 1;
      paint();
      if (left <= 0) finish();
    }, 1000);
  }

  function restart() {
    overlay.hide();
    start();
  }

  gridEl.addEventListener("click", onGridClick);
  shuffleBtn.addEventListener("click", shuffle);

  buildGrid();
  newBoard();
  paint();
  overlay.show({
    titleText: "Gem Swap",
    copyText: "Click one gem, then a touching one to swap them. Three in a row clears, tiles fall, and chains keep paying while your sixty seconds last.",
    action: "Start the clock",
    onAction: restart,
  });

  return {
    restart() {
      restart();
    },
    destroy() {
      clearInterval(clock);
      gridEl.removeEventListener("click", onGridClick);
      shuffleBtn.removeEventListener("click", shuffle);
      root.innerHTML = "";
    },
  };
}
