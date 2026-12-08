import { makeOverlay } from "./shared.js";

const SIZE = 5;

const PUZZLES = [
  {
    name: "Cross",
    rows: [
      [0, 0, 1, 0, 0],
      [0, 0, 1, 0, 0],
      [1, 1, 1, 1, 1],
      [0, 0, 1, 0, 0],
      [0, 0, 1, 0, 0],
    ],
  },
  {
    name: "Heart",
    rows: [
      [0, 1, 0, 1, 0],
      [1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1],
      [0, 1, 1, 1, 0],
      [0, 0, 1, 0, 0],
    ],
  },
  {
    name: "Arrow",
    rows: [
      [0, 0, 1, 0, 0],
      [0, 1, 1, 0, 0],
      [1, 1, 1, 1, 1],
      [0, 1, 1, 0, 0],
      [0, 0, 1, 0, 0],
    ],
  },
];

function cluesFor(line) {
  const runs = [];
  let count = 0;
  for (const value of line) {
    if (value) count += 1;
    else if (count) {
      runs.push(count);
      count = 0;
    }
  }
  if (count) runs.push(count);
  return runs.length ? runs.join(" ") : "0";
}

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "ng";
  wrap.innerHTML = `
    <div class="ng__bar">
      <span class="ng__moves">Moves 0</span>
      <span class="ng__target">Target: cross</span>
    </div>
    <div class="ng__grid" role="grid" aria-label="Pixel grid"></div>
    <div class="ng__actions">
      <button type="button" class="btn" data-action="mode">Mark mode: off</button>
      <button type="button" class="btn btn--primary" data-action="new">New picture</button>
    </div>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const gridEl = wrap.querySelector(".ng__grid");
  const movesEl = wrap.querySelector(".ng__moves");
  const targetEl = wrap.querySelector(".ng__target");
  const modeBtn = wrap.querySelector('[data-action="mode"]');

  let puzzle = null;
  let filled = new Set();
  let marked = new Set();
  let moves = 0;
  let markMode = false;
  let solved = false;
  let cellButtons = [];

  function build(which) {
    puzzle = PUZZLES[which % PUZZLES.length];
    filled = new Set();
    marked = new Set();
    moves = 0;
    solved = false;
    targetEl.textContent = `Target: ${puzzle.name.toLowerCase()}`;
    gridEl.innerHTML = "";
    cellButtons = [];

    const blank = document.createElement("span");
    blank.className = "ng__corner";
    gridEl.append(blank);

    for (let col = 0; col < SIZE; col += 1) {
      const clue = document.createElement("span");
      clue.className = "ng__col-clue";
      clue.textContent = cluesFor(puzzle.rows.map((row) => row[col]));
      gridEl.append(clue);
    }

    for (let row = 0; row < SIZE; row += 1) {
      const clue = document.createElement("span");
      clue.className = "ng__row-clue";
      clue.textContent = cluesFor(puzzle.rows[row]);
      gridEl.append(clue);
      for (let col = 0; col < SIZE; col += 1) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "ng-cell";
        button.dataset.index = String(row * SIZE + col);
        button.addEventListener("click", () => toggle(row * SIZE + col));
        button.addEventListener("contextmenu", (event) => {
          event.preventDefault();
          mark(row * SIZE + col);
        });
        gridEl.append(button);
        cellButtons.push(button);
      }
    }
    api.setScore(0);
    paint();
  }

  function paint() {
    cellButtons.forEach((button, index) => {
      button.classList.toggle("is-filled", filled.has(index));
      button.classList.toggle("is-marked", marked.has(index));
      const row = Math.floor(index / SIZE) + 1;
      const col = (index % SIZE) + 1;
      button.setAttribute(
        "aria-label",
        `Row ${row} column ${col}${filled.has(index) ? ", filled" : marked.has(index) ? ", marked empty" : ""}`
      );
    });
    movesEl.textContent = `Moves ${moves}`;
    modeBtn.textContent = `Mark mode: ${markMode ? "on" : "off"}`;
    modeBtn.setAttribute("aria-pressed", String(markMode));
  }

  function check() {
    const target = new Set();
    puzzle.rows.forEach((row, r) => row.forEach((value, c) => {
      if (value) target.add(r * SIZE + c);
    }));
    const same = target.size === filled.size && [...target].every((index) => filled.has(index));
    if (!same) return;
    solved = true;
    api.submit(moves);
    overlay.show({
      titleText: "Picture complete",
      copyText: `${puzzle.name} in ${moves} move${moves === 1 ? "" : "s"}. Fewer moves is the score.`,
      action: "Another picture",
      onAction: () => build(PUZZLES.indexOf(puzzle) + 1),
    });
  }

  function toggle(index) {
    if (solved) return;
    if (markMode) {
      mark(index);
      return;
    }
    if (filled.has(index)) filled.delete(index);
    else {
      filled.add(index);
      marked.delete(index);
    }
    moves += 1;
    api.setScore(moves);
    paint();
    check();
  }

  function mark(index) {
    if (solved) return;
    if (marked.has(index)) marked.delete(index);
    else {
      marked.add(index);
      filled.delete(index);
    }
    moves += 1;
    api.setScore(moves);
    paint();
  }

  modeBtn.addEventListener("click", () => {
    markMode = !markMode;
    paint();
  });

  wrap.querySelector('[data-action="new"]').addEventListener("click", () => {
    build(Math.floor(Math.random() * PUZZLES.length));
  });

  build(0);

  overlay.show({
    titleText: "Grid Pixels",
    copyText: "The numbers say how many filled squares sit in each run. Click a square to fill it; right-click or mark mode crosses it out. Match the picture.",
    action: "Start filling",
    onAction: () => overlay.hide(),
  });

  return {
    restart() {
      build(Math.floor(Math.random() * PUZZLES.length));
    },
    destroy() {
      root.innerHTML = "";
    },
  };
}
