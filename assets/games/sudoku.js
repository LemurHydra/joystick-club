import { makeOverlay } from "./shared.js";

const SIZE = 6;
const BOX_ROWS = 2;
const BOX_COLS = 3;
const GIVENS = 20;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "sd";
  root.append(wrap);

  const stats = document.createElement("div");
  stats.className = "sd__stats";
  stats.innerHTML =
    '<span class="sd__stat">Time <strong data-stat="time">0</strong></span>' +
    '<span class="sd__stat">Filled <strong data-stat="filled">0</strong></span>';
  wrap.append(stats);

  const grid = document.createElement("div");
  grid.className = "sd__grid";
  grid.setAttribute("role", "grid");
  grid.setAttribute("aria-label", "Six by six number grid");
  wrap.append(grid);

  const padEl = document.createElement("div");
  padEl.className = "sd__pad";
  padEl.innerHTML = Array.from({ length: SIZE }, (_, i) => `<button type="button" class="sd__num" data-num="${i + 1}">${i + 1}</button>`).join("") + '<button type="button" class="sd__num sd__num--erase" data-num="0">Erase</button>';
  wrap.append(padEl);

  const overlay = makeOverlay(root);
  const timeEl = stats.querySelector('[data-stat="time"]');
  const filledEl = stats.querySelector('[data-stat="filled"]');

  let puzzle = [];
  let solution = [];
  let current = [];
  let selected = -1;
  let cells = [];
  let seconds = 0;
  let clock = 0;
  let solved = false;

  const rowOf = (i) => Math.floor(i / SIZE);
  const colOf = (i) => i % SIZE;
  const boxOf = (i) => Math.floor(rowOf(i) / BOX_ROWS) * (SIZE / BOX_COLS) + Math.floor(colOf(i) / BOX_COLS);

  function canPlace(board, index, value) {
    const row = rowOf(index);
    const col = colOf(index);
    const box = boxOf(index);
    for (let i = 0; i < SIZE * SIZE; i += 1) {
      if (i === index || board[i] !== value) continue;
      if (rowOf(i) === row || colOf(i) === col || boxOf(i) === box) return false;
    }
    return true;
  }

  function fill(board, index = 0) {
    if (index === SIZE * SIZE) return true;
    const options = [];
    for (let value = 1; value <= SIZE; value += 1) options.push(value);
    for (let i = options.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    for (const value of options) {
      if (!canPlace(board, index, value)) continue;
      board[index] = value;
      if (fill(board, index + 1)) return true;
      board[index] = 0;
    }
    return false;
  }

  function buildPuzzle() {
    const board = new Array(SIZE * SIZE).fill(0);
    fill(board);
    solution = board.slice();
    puzzle = board.slice();
    const spots = Array.from({ length: SIZE * SIZE }, (_, i) => i);
    for (let i = spots.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [spots[i], spots[j]] = [spots[j], spots[i]];
    }
    for (const index of spots.slice(0, SIZE * SIZE - GIVENS)) puzzle[index] = 0;
  }

  function buildGrid() {
    grid.innerHTML = "";
    cells = [];
    for (let i = 0; i < SIZE * SIZE; i += 1) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "sd__cell";
      cell.dataset.index = String(i);
      if (colOf(i) % BOX_COLS === BOX_COLS - 1 && colOf(i) !== SIZE - 1) cell.classList.add("is-edge-x");
      if (rowOf(i) % BOX_ROWS === BOX_ROWS - 1 && rowOf(i) !== SIZE - 1) cell.classList.add("is-edge-y");
      grid.append(cell);
      cells.push(cell);
    }
  }

  function paint() {
    let filled = 0;
    cells.forEach((cell, i) => {
      const value = current[i];
      const given = puzzle[i] !== 0;
      cell.textContent = value ? String(value) : "";
      cell.className = "sd__cell";
      if (colOf(i) % BOX_COLS === BOX_COLS - 1 && colOf(i) !== SIZE - 1) cell.classList.add("is-edge-x");
      if (rowOf(i) % BOX_ROWS === BOX_ROWS - 1 && rowOf(i) !== SIZE - 1) cell.classList.add("is-edge-y");
      if (given) cell.classList.add("is-given");
      if (i === selected) cell.classList.add("is-selected");
      if (value) {
        filled += 1;
        if (value !== solution[i]) cell.classList.add("is-wrong");
      }
      cell.setAttribute("aria-label", `Row ${rowOf(i) + 1}, column ${colOf(i) + 1}${value ? `, ${value}` : ", empty"}`);
    });
    filledEl.textContent = `${filled}/${SIZE * SIZE}`;
    timeEl.textContent = String(seconds);
    api.setScore(seconds);
  }

  function checkSolved() {
    if (current.some((value, i) => value !== solution[i])) return;
    solved = true;
    clearInterval(clock);
    api.submit(seconds);
    overlay.show({
      titleText: "Grid solved",
      copyText: `Every row, column and block adds up in ${seconds} second${seconds === 1 ? "" : "s"}.`,
      action: "New grid",
      onAction: restart,
    });
  }

  function place(value) {
    if (solved || selected < 0 || !overlay.el.hidden) return;
    if (puzzle[selected] !== 0) return;
    current[selected] = value;
    paint();
    if (value) checkSolved();
  }

  function select(index) {
    if (solved) return;
    if (index === selected) {
      selected = -1;
    } else {
      selected = index;
    }
    paint();
  }

  function onGridClick(event) {
    const cell = event.target.closest(".sd__cell");
    if (!cell) return;
    select(Number(cell.dataset.index));
  }

  function onPadClick(event) {
    const button = event.target.closest(".sd__num");
    if (!button) return;
    place(Number(button.dataset.num));
  }

  function onKeyDown(event) {
    const value = Number(event.key);
    if (Number.isInteger(value) && value >= 1 && value <= SIZE) place(value);
    if (event.key === "Backspace" || event.key === "Delete" || event.key === "0") place(0);
  }

  window.addEventListener("keydown", onKeyDown);
  grid.addEventListener("click", onGridClick);
  padEl.addEventListener("click", onPadClick);

  function startClock() {
    clearInterval(clock);
    clock = setInterval(() => {
      if (solved) return;
      seconds += 1;
      paint();
    }, 1000);
  }

  function restart(withClock = true) {
    clearInterval(clock);
    buildPuzzle();
    current = puzzle.slice();
    selected = -1;
    solved = false;
    seconds = 0;
    overlay.hide();
    buildGrid();
    paint();
    if (withClock) startClock();
    api.setScore(0);
  }

  restart(false);
  overlay.show({
    titleText: "Number Grid",
    copyText: "Fill the six by six grid so every row, every column and every block of six holds each number once.",
    action: "Start the clock",
    onAction: () => {
      overlay.hide();
      startClock();
    },
  });

  return {
    restart() {
      restart();
    },
    destroy() {
      clearInterval(clock);
      window.removeEventListener("keydown", onKeyDown);
      grid.removeEventListener("click", onGridClick);
      padEl.removeEventListener("click", onPadClick);
      root.innerHTML = "";
    },
  };
}
