import { makeOverlay } from "./shared.js";

const SIZE = 4;
const SOLUTION = ["gave", "oral", "less", "date"];
const NUMBERS = { 0: "1", 1: "2", 2: "3", 3: "4", 4: "5", 8: "6", 12: "7" };

const CLUES = {
  across: [
    { no: 1, row: 0, text: "Handed over" },
    { no: 5, row: 1, text: "Spoken, not written" },
    { no: 6, row: 2, text: "Smaller in amount" },
    { no: 7, row: 3, text: "Calendar figure, or a night out" },
  ],
  down: [
    { no: 1, col: 0, text: "First-place metal" },
    { no: 2, col: 1, text: "A region, or the size of a surface" },
    { no: 3, col: 2, text: "Enormous" },
    { no: 4, col: 3, text: "Otherwise" },
  ],
};

const ANSWER = SOLUTION.join("").split("");

const rowCells = (row) => [0, 1, 2, 3].map((col) => row * SIZE + col);
const colCells = (col) => [0, 1, 2, 3].map((row) => row * SIZE + col);

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "cwd";
  wrap.innerHTML = `
    <div class="cwd-bar">
      <span class="cwd-stat"><span>Time</span><strong data-time>0:00</strong></span>
      <span class="cwd-stat"><span>Clue</span><strong data-clue>Across 1</strong></span>
    </div>
    <div class="cwd-grid" data-grid role="grid" aria-label="Crossword grid"></div>
    <div class="cwd-clues">
      <div class="cwd-clue-col">
        <h4>Across</h4>
        <ul data-across></ul>
      </div>
      <div class="cwd-clue-col">
        <h4>Down</h4>
        <ul data-down></ul>
      </div>
    </div>
    <div class="cwd-actions">
      <button type="button" class="btn btn--primary" data-action="check">Check letters</button>
      <button type="button" class="btn" data-action="clear">Clear grid</button>
    </div>
    <p class="cwd-flash" data-flash aria-live="polite"></p>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const gridEl = wrap.querySelector("[data-grid]");
  const acrossEl = wrap.querySelector("[data-across]");
  const downEl = wrap.querySelector("[data-down]");
  const flashEl = wrap.querySelector("[data-flash]");
  const timeEl = wrap.querySelector("[data-time]");
  const clueEl = wrap.querySelector("[data-clue]");

  let letters = Array(SIZE * SIZE).fill("");
  let selected = 0;
  let direction = "across";
  let wrongCells = new Set();
  let picked = false;
  let seconds = 0;
  let running = false;
  let clock = 0;
  let flashTimer = 0;
  let solved = false;

  function wordCells() {
    const row = Math.floor(selected / SIZE);
    const col = selected % SIZE;
    return direction === "across" ? rowCells(row) : colCells(col);
  }

  function currentClue() {
    const row = Math.floor(selected / SIZE);
    const col = selected % SIZE;
    const list = CLUES[direction];
    return direction === "across" ? list.find((clue) => clue.row === row) : list.find((clue) => clue.col === col);
  }

  function clockText() {
    const minutes = Math.floor(seconds / 60);
    return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
  }

  function flash(text, good) {
    flashEl.textContent = text;
    flashEl.classList.toggle("is-good", Boolean(good));
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      flashEl.textContent = "";
    }, 2000);
  }

  function paintClues() {
    for (const [key, el] of [["across", acrossEl], ["down", downEl]]) {
      el.innerHTML = "";
      const active = currentClue();
      for (const clue of CLUES[key]) {
        const li = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "cwd-clue";
        button.dataset.dir = key;
        button.dataset.no = String(clue.no);
        if (active && active.no === clue.no && key === direction) button.classList.add("is-active");
        button.innerHTML = `<span class="cwd-clue-no">${clue.no}</span>${clue.text}`;
        li.append(button);
        el.append(li);
      }
    }
  }

  function paint() {
    gridEl.innerHTML = "";
    const active = wordCells();
    for (let index = 0; index < SIZE * SIZE; index += 1) {
      const cell = document.createElement("div");
      cell.className = "cwd-cell";
      cell.dataset.index = String(index);
      cell.setAttribute("role", "gridcell");
      const row = Math.floor(index / SIZE);
      const col = index % SIZE;
      if (NUMBERS[index]) {
        const num = document.createElement("span");
        num.className = "cwd-num";
        num.textContent = NUMBERS[index];
        cell.append(num);
      }
      const letter = document.createElement("span");
      letter.className = "cwd-letter";
      letter.textContent = letters[index].toUpperCase();
      cell.append(letter);
      if (active.includes(index)) cell.classList.add("is-word");
      if (index === selected) cell.classList.add("is-selected");
      if (wrongCells.has(index)) cell.classList.add("is-wrong");
      cell.setAttribute("aria-label", `Row ${row + 1} column ${col + 1}${letters[index] ? `, ${letters[index].toUpperCase()}` : ", empty"}`);
      gridEl.append(cell);
    }
    const clue = currentClue();
    clueEl.textContent = clue ? `${direction === "across" ? "Across" : "Down"} ${clue.no}` : "—";
    paintClues();
    timeEl.textContent = clockText();
    api.setScore(seconds);
  }

  function complete() {
    return letters.every((letter, index) => letter === ANSWER[index]);
  }

  function checkWin() {
    if (solved || !complete()) return;
    solved = true;
    running = false;
    clearInterval(clock);
    api.submit(seconds);
    overlay.show({
      titleText: "Grid complete",
      copyText: `Solved in ${clockText()}. The fastest solve is the score.`,
      action: "New grid",
      onAction: start,
    });
  }

  function place(letter) {
    if (solved) return;
    const cells = wordCells();
    letters[selected] = letter;
    wrongCells.delete(selected);
    const at = cells.indexOf(selected);
    if (at >= 0 && at < cells.length - 1) selected = cells[at + 1];
    paint();
    checkWin();
  }

  function back() {
    if (solved) return;
    if (letters[selected]) {
      letters[selected] = "";
      wrongCells.delete(selected);
    } else {
      const cells = wordCells();
      const at = cells.indexOf(selected);
      if (at > 0) {
        selected = cells[at - 1];
        letters[selected] = "";
        wrongCells.delete(selected);
      }
    }
    paint();
  }

  function check() {
    if (solved) return;
    wrongCells = new Set();
    letters.forEach((letter, index) => {
      if (letter && letter !== ANSWER[index]) wrongCells.add(index);
    });
    paint();
    if (!letters.some((letter) => letter)) {
      flash("Grid is empty");
      return;
    }
    if (!wrongCells.size) {
      flash("All filled letters are right", true);
      checkWin();
      return;
    }
    flash(`${wrongCells.size} letter${wrongCells.size === 1 ? "" : "s"} to fix`);
    setTimeout(() => {
      wrongCells = new Set();
      paint();
    }, 2400);
  }

  function move(delta) {
    if (solved) return;
    const row = Math.floor(selected / SIZE);
    const col = selected % SIZE;
    if (delta === "left" && col > 0) selected -= 1;
    if (delta === "right" && col < SIZE - 1) selected += 1;
    if (delta === "up" && row > 0) selected -= SIZE;
    if (delta === "down" && row < SIZE - 1) selected += SIZE;
    paint();
  }

  function onKey(event) {
    if (!running || solved) return;
    if (/^[a-zA-Z]$/.test(event.key)) {
      event.preventDefault();
      place(event.key.toLowerCase());
      return;
    }
    if (event.key === "Backspace") {
      event.preventDefault();
      back();
      return;
    }
    const arrows = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
    if (arrows[event.key]) {
      event.preventDefault();
      move(arrows[event.key]);
      return;
    }
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      direction = direction === "across" ? "down" : "across";
      paint();
    }
  }

  gridEl.addEventListener("click", (event) => {
    if (solved) return;
    const cell = event.target.closest(".cwd-cell");
    if (!cell) return;
    const index = Number(cell.dataset.index);
    if (index === selected && picked) direction = direction === "across" ? "down" : "across";
    selected = index;
    picked = true;
    paint();
  });

  wrap.addEventListener("click", (event) => {
    const clue = event.target.closest(".cwd-clue");
    if (clue) {
      direction = clue.dataset.dir;
      selected = direction === "across" ? CLUES.across.find((item) => item.no === Number(clue.dataset.no)).row * SIZE : CLUES.down.find((item) => item.no === Number(clue.dataset.no)).col;
      paint();
      return;
    }
    if (event.target.closest('[data-action="check"]')) check();
    if (event.target.closest('[data-action="clear"]')) {
      letters = Array(SIZE * SIZE).fill("");
      wrongCells = new Set();
      paint();
    }
  });

  window.addEventListener("keydown", onKey);

  function start() {
    clearInterval(clock);
    clearTimeout(flashTimer);
    letters = Array(SIZE * SIZE).fill("");
    wrongCells = new Set();
    selected = 0;
    picked = false;
    direction = "across";
    seconds = 0;
    solved = false;
    running = true;
    flashEl.textContent = "";
    overlay.hide();
    paint();
    clock = setInterval(() => {
      if (!running) return;
      seconds += 1;
      timeEl.textContent = clockText();
      api.setScore(seconds);
    }, 1000);
  }

  paint();

  overlay.show({
    titleText: "Mini Crossword",
    copyText: "A four-by-four crossword with eight clues. Click a square and type; a second click on the same square turns the answer direction.",
    action: "Start solving",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      running = false;
      clearInterval(clock);
      clearTimeout(flashTimer);
      window.removeEventListener("keydown", onKey);
      root.innerHTML = "";
    },
  };
}
