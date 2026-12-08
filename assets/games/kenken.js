import { makeOverlay } from "./shared.js";

const SIZE = 4;
const OP_LABEL = { "+": "+", "-": "−", "*": "×", "/": "÷" };

export const PUZZLES = [
  {
    solution: [1, 2, 3, 4, 3, 4, 1, 2, 2, 1, 4, 3, 4, 3, 2, 1],
    cages: [
      { cells: [0, 4], op: "+", target: 4 },
      { cells: [8, 12], op: "+", target: 6 },
      { cells: [1, 2], op: "+", target: 5 },
      { cells: [3], op: "", target: 4 },
      { cells: [5, 6], op: "-", target: 3 },
      { cells: [7, 11], op: "-", target: 1 },
      { cells: [9, 10], op: "-", target: 3 },
      { cells: [13, 14], op: "-", target: 1 },
      { cells: [15], op: "", target: 1 },
    ],
  },
  {
    solution: [4, 3, 2, 1, 2, 1, 4, 3, 3, 4, 1, 2, 1, 2, 3, 4],
    cages: [
      { cells: [0, 1], op: "*", target: 12 },
      { cells: [2, 3], op: "*", target: 2 },
      { cells: [4, 8], op: "+", target: 5 },
      { cells: [12], op: "", target: 1 },
      { cells: [5, 6], op: "-", target: 3 },
      { cells: [7, 11], op: "-", target: 1 },
      { cells: [9, 10, 13], op: "+", target: 7 },
      { cells: [14, 15], op: "+", target: 7 },
    ],
  },
];

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "kk";
  wrap.innerHTML = `
    <div class="kk__bar">
      <span class="kk__stat">Time <strong data-time>0</strong></span>
      <span class="kk__stat">Filled <strong data-filled>0/16</strong></span>
      <span class="kk__stat">Puzzle <strong data-puzzle>1</strong></span>
      <button type="button" class="btn kk__clear" data-action="clear">Clear</button>
    </div>
    <div class="kk__grid" data-grid role="grid" aria-label="KenKen grid"></div>
    <div class="kk__pad" data-pad>
      ${[1, 2, 3, 4].map((n) => `<button type="button" class="kk__num" data-num="${n}">${n}</button>`).join("")}
      <button type="button" class="kk__num kk__num--erase" data-num="0">Erase</button>
    </div>
    <p class="kk__note">Each row and column holds 1 to 4 once. Cages must hit their target with the given operation.</p>`;
  root.append(wrap);

  const overlay = makeOverlay(root);
  const gridEl = wrap.querySelector("[data-grid]");
  const padEl = wrap.querySelector("[data-pad]");
  const timeEl = wrap.querySelector("[data-time]");
  const filledEl = wrap.querySelector("[data-filled]");
  const puzzleEl = wrap.querySelector("[data-puzzle]");
  const clearBtn = wrap.querySelector('[data-action="clear"]');

  let puzzleIndex = 0;
  let solution = [];
  let cages = [];
  let values = [];
  let cells = [];
  let selected = -1;
  let seconds = 0;
  let totalSeconds = 0;
  let clock = 0;
  let solved = false;

  function cageOf(index) {
    return cages.find((cage) => cage.cells.includes(index));
  }

  function cageLabel(cage) {
    if (!cage.op) return String(cage.target);
    return `${cage.target}${OP_LABEL[cage.op]}`;
  }

  function buildGrid() {
    gridEl.innerHTML = "";
    cells = [];
    for (let i = 0; i < SIZE * SIZE; i += 1) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "kk__cell";
      cell.dataset.index = String(i);
      const cage = cageOf(i);
      const anchor = cage ? cage.cells[0] : -1;
      if (cage && anchor === i) {
        const label = document.createElement("span");
        label.className = "kk__cage";
        label.textContent = cageLabel(cage);
        cell.append(label);
      }
      gridEl.append(cell);
      cells.push(cell);
    }
  }

  function paint() {
    let filled = 0;
    cells.forEach((cell, i) => {
      const value = values[i];
      const cage = cageOf(i);
      const anchor = cage ? cage.cells[0] : -1;
      const label = cell.querySelector(".kk__cage");
      cell.className = "kk__cell";
      if (cage && anchor === i) cell.classList.add("is-anchor");
      if (i === selected) cell.classList.add("is-selected");
      if (cage && new Set(cage.cells).has(i)) cell.classList.add("is-in-cage");
      const valueEl = cell.querySelector(".kk__value");
      if (valueEl) valueEl.remove();
      if (value) {
        filled += 1;
        const span = document.createElement("span");
        span.className = "kk__value";
        span.textContent = String(value);
        cell.append(span);
      }
      if (label) cell.append(label);
      cell.setAttribute("aria-label", `Row ${Math.floor(i / SIZE) + 1}, column ${(i % SIZE) + 1}${value ? `, ${value}` : ", empty"}`);
    });
    filledEl.textContent = `${filled}/16`;
    timeEl.textContent = String(seconds);
    api.setScore(totalSeconds + seconds);
  }

  function checkComplete() {
    if (values.some((value) => !value)) return;
    const wrong = [];
    values.forEach((value, i) => {
      if (value !== solution[i]) wrong.push(i);
    });
    if (!wrong.length) {
      solved = true;
      clearInterval(clock);
      totalSeconds += seconds;
      const last = puzzleIndex === PUZZLES.length - 1;
      api.submit(totalSeconds);
      if (last) {
        overlay.show({
          titleText: "Both grids cracked",
          copyText: `All sixteen squares right, twice, in ${totalSeconds} seconds.`,
          action: "New puzzles",
          onAction: restart,
        });
      } else {
        overlay.show({
          titleText: "Cage cleared",
          copyText: `Solved in ${seconds} seconds. The second grid mixes in multiplication.`,
          action: "Next puzzle",
          onAction: () => {
            puzzleIndex += 1;
            overlay.hide();
            load(puzzleIndex);
          },
        });
      }
      return;
    }
    for (const at of wrong) {
      cells[at].classList.add("is-wrong");
      values[at] = 0;
    }
    overlay.show({
      titleText: "Not quite",
      copyText: `${wrong.length} square${wrong.length === 1 ? "" : "s"} broke a row, column or cage. Those squares are cleared — take another look.`,
      action: "Keep going",
      onAction: () => {
        overlay.hide();
        paint();
      },
    });
  }

  function place(value) {
    if (solved || selected < 0 || !overlay.el.hidden) return;
    values[selected] = value;
    paint();
    if (value) checkComplete();
  }

  function onGridClick(event) {
    const cell = event.target.closest(".kk__cell");
    if (!cell || solved) return;
    const index = Number(cell.dataset.index);
    selected = selected === index ? -1 : index;
    paint();
  }

  function onPadClick(event) {
    const button = event.target.closest(".kk__num");
    if (!button) return;
    place(Number(button.dataset.num));
  }

  function clearBoard() {
    values = new Array(SIZE * SIZE).fill(0);
    paint();
  }

  function load(index) {
    clearInterval(clock);
    puzzleIndex = index;
    solution = PUZZLES[index].solution.slice();
    cages = PUZZLES[index].cages;
    values = new Array(SIZE * SIZE).fill(0);
    selected = -1;
    seconds = 0;
    solved = false;
    puzzleEl.textContent = String(index + 1);
    buildGrid();
    paint();
    clock = setInterval(() => {
      if (solved || !overlay.el.hidden) return;
      seconds += 1;
      paint();
    }, 1000);
  }

  function restart() {
    overlay.hide();
    totalSeconds = 0;
    load(0);
  }

  gridEl.addEventListener("click", onGridClick);
  padEl.addEventListener("click", onPadClick);
  clearBtn.addEventListener("click", clearBoard);

  load(0);
  overlay.show({
    titleText: "KenKen",
    copyText: "Fill the four by four grid so every row and column holds 1 to 4 once. Each outlined cage must reach its target using the operation shown.",
    action: "Start the clock",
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
      clearInterval(clock);
      gridEl.removeEventListener("click", onGridClick);
      padEl.removeEventListener("click", onPadClick);
      clearBtn.removeEventListener("click", clearBoard);
      root.innerHTML = "";
    },
  };
}
