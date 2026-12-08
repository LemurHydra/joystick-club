import { makeOverlay } from "./shared.js";

const SIZE = 10;
const WORDS = [
  "anchor", "banjo", "cabin", "dagger", "engine", "fabric", "galaxy", "harbor", "island", "jungle",
  "kitten", "ladder", "magnet", "nectar", "oyster", "puzzle", "quartz", "ribbon", "saddle", "temple",
  "umpire", "valley", "wizard", "yellow", "zephyr", "breeze", "candle", "dragon", "forest", "garden",
  "hollow", "insect", "jacket", "kettle", "lemon", "meadow", "needle", "orange", "pepper", "rocket",
];
const PICK = 6;
const DIRECTIONS = [
  [0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, -1], [-1, 1],
];

function buildGrid() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const base = WORDS.slice().sort(() => Math.random() - 0.5).slice(0, PICK);
    const cells = Array.from({ length: SIZE * SIZE }, () => "");
    const placed = [];
    for (const word of base) {
      let done = false;
      for (let tries = 0; tries < 200 && !done; tries += 1) {
        const [dr, dc] = DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)];
        const row = Math.floor(Math.random() * SIZE);
        const col = Math.floor(Math.random() * SIZE);
        const endRow = row + dr * (word.length - 1);
        const endCol = col + dc * (word.length - 1);
        if (endRow < 0 || endRow >= SIZE || endCol < 0 || endCol >= SIZE) continue;
        let fits = true;
        for (let i = 0; i < word.length && fits; i += 1) {
          const cell = cells[(row + dr * i) * SIZE + (col + dc * i)];
          if (cell && cell !== word[i]) fits = false;
        }
        if (!fits) continue;
        const path = [];
        for (let i = 0; i < word.length; i += 1) {
          const index = (row + dr * i) * SIZE + (col + dc * i);
          cells[index] = word[i];
          path.push(index);
        }
        placed.push({ word, path });
        done = true;
      }
    }
    if (placed.length < 4) continue;
    const filler = "abcdefghijklmnopqrstuvwxyz";
    const filled = cells.map((cell) => cell || filler[Math.floor(Math.random() * filler.length)]);
    return { letters: filled, placed };
  }
  return null;
}

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "ws";
  wrap.innerHTML = `
    <div class="ws__bar">
      <span class="ws__timer" aria-live="polite">0:00</span>
      <span class="ws__left">0 of 0 found</span>
    </div>
    <div class="ws-grid" role="grid" aria-label="Word search grid"></div>
    <ul class="ws__words" aria-label="Words to find"></ul>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const gridEl = wrap.querySelector(".ws-grid");
  const wordsEl = wrap.querySelector(".ws__words");
  const timerEl = wrap.querySelector(".ws__timer");
  const leftEl = wrap.querySelector(".ws__left");

  let letters = [];
  let placed = [];
  let found = new Set();
  let anchor = null;
  let running = false;
  let seconds = 0;
  let clock = 0;
  const cells = [];

  for (let i = 0; i < SIZE * SIZE; i += 1) {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "ws-cell";
    cell.dataset.index = String(i);
    cell.addEventListener("click", () => pick(i));
    gridEl.append(cell);
    cells.push(cell);
  }

  function paint() {
    cells.forEach((cell, index) => {
      cell.textContent = letters[index] ? letters[index].toUpperCase() : "";
      cell.classList.toggle("is-start", anchor === index);
      cell.classList.toggle("is-found", [...found].some((word) => {
        const entry = placed.find((item) => item.word === word);
        return entry ? entry.path.includes(index) : false;
      }));
    });
    leftEl.textContent = `${found.size} of ${placed.length} found`;
    wordsEl.innerHTML = placed
      .map((entry) => `<li class="ws__word${found.has(entry.word) ? " is-found" : ""}">${entry.word.toUpperCase()}</li>`)
      .join("");
  }

  function finish() {
    running = false;
    clearInterval(clock);
    api.submit(seconds);
    overlay.show({
      titleText: "Grid cleared",
      copyText: `Six words found in ${timerEl.textContent}. Faster is better.`,
      action: "New grid",
      onAction: start,
    });
  }

  function pick(index) {
    if (!running) return;
    if (anchor === null) {
      anchor = index;
      paint();
      return;
    }
    if (anchor === index) {
      anchor = null;
      paint();
      return;
    }
    const rowA = Math.floor(anchor / SIZE);
    const colA = anchor % SIZE;
    const rowB = Math.floor(index / SIZE);
    const colB = index % SIZE;
    const dr = Math.sign(rowB - rowA);
    const dc = Math.sign(colB - colA);
    const distance = Math.max(Math.abs(rowB - rowA), Math.abs(colB - colA));
    const straight = rowA === rowB || colA === colB || Math.abs(rowB - rowA) === Math.abs(colB - colA);
    const path = [];
    if (straight) {
      for (let step = 0; step <= distance; step += 1) {
        path.push((rowA + dr * step) * SIZE + (colA + dc * step));
      }
    }
    const word = path.map((cell) => letters[cell]).join("");
    const reversed = word.split("").reverse().join("");
    const match = placed.find(
      (entry) => !found.has(entry.word) && (entry.word === word || entry.word === reversed) && entry.path.length === path.length
    );
    if (match) {
      found.add(match.word);
      anchor = null;
      paint();
      if (found.size === placed.length) finish();
      return;
    }
    anchor = null;
    paint();
  }

  function start() {
    clearInterval(clock);
    const built = buildGrid();
    if (!built) return;
    letters = built.letters;
    placed = built.placed;
    found = new Set();
    anchor = null;
    seconds = 0;
    running = true;
    overlay.hide();
    timerEl.textContent = "0:00";
    api.setScore(0);
    paint();
    clock = setInterval(() => {
      seconds += 1;
      timerEl.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
      api.setScore(seconds);
    }, 1000);
  }

  const opening = buildGrid();
  if (opening) {
    letters = opening.letters;
    placed = opening.placed;
    paint();
  }

  overlay.show({
    titleText: "Word Search",
    copyText: "Six words are hidden across, down and diagonally. Click the first letter and then the last letter of a word to claim it.",
    action: "Start looking",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      running = false;
      clearInterval(clock);
      root.innerHTML = "";
    },
  };
}
