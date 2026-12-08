import { makeOverlay } from "./shared.js";

const SIZE = 4;

export function create(root, api) {
  const boardEl = document.createElement("div");
  boardEl.className = "g2048";
  const cells = [];
  for (let i = 0; i < SIZE * SIZE; i += 1) {
    const cell = document.createElement("div");
    cell.className = "g2048__cell";
    boardEl.append(cell);
    cells.push(cell);
  }
  root.append(boardEl);
  const overlay = makeOverlay(root);

  let board = [];
  let score = 0;
  let state = "play";
  let newIndex = -1;
  let merged = new Set();
  let pointerStart = null;

  function emptyCells() {
    const list = [];
    board.forEach((value, index) => {
      if (value === 0) list.push(index);
    });
    return list;
  }

  function addTile() {
    const free = emptyCells();
    if (!free.length) return;
    const index = free[Math.floor(Math.random() * free.length)];
    board[index] = Math.random() < 0.9 ? 2 : 4;
    newIndex = index;
  }

  function reset() {
    board = new Array(SIZE * SIZE).fill(0);
    score = 0;
    state = "play";
    newIndex = -1;
    merged = new Set();
    addTile();
    addTile();
    api.setScore(0);
    overlay.hide();
    render();
  }

  function render() {
    cells.forEach((cell, index) => {
      const value = board[index];
      cell.classList.remove("is-new", "is-merged");
      cell.textContent = value ? String(value) : "";
      if (!value) {
        cell.removeAttribute("data-v");
        return;
      }
      cell.dataset.v = value > 2048 ? "super" : String(value);
      if (index === newIndex) {
        void cell.offsetWidth;
        cell.classList.add("is-new");
      } else if (merged.has(index)) {
        void cell.offsetWidth;
        cell.classList.add("is-merged");
      }
    });
    newIndex = -1;
    merged = new Set();
  }

  function slideLine(values) {
    const filled = values.filter((value) => value !== 0);
    const out = [];
    let gained = 0;
    for (let i = 0; i < filled.length; i += 1) {
      if (filled[i] === filled[i + 1]) {
        const sum = filled[i] * 2;
        out.push(sum);
        gained += sum;
        i += 1;
      } else {
        out.push(filled[i]);
      }
    }
    while (out.length < SIZE) out.push(0);
    return { line: out, gained };
  }

  function lineIndices(direction) {
    const lines = [];
    for (let i = 0; i < SIZE; i += 1) {
      const indices = [];
      for (let j = 0; j < SIZE; j += 1) {
        if (direction === "left") indices.push(i * SIZE + j);
        else if (direction === "right") indices.push(i * SIZE + (SIZE - 1 - j));
        else if (direction === "up") indices.push(j * SIZE + i);
        else indices.push((SIZE - 1 - j) * SIZE + i);
      }
      lines.push(indices);
    }
    return lines;
  }

  function movesLeft() {
    if (board.includes(0)) return true;
    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        const value = board[y * SIZE + x];
        if (x + 1 < SIZE && board[y * SIZE + x + 1] === value) return true;
        if (y + 1 < SIZE && board[(y + 1) * SIZE + x] === value) return true;
      }
    }
    return false;
  }

  function move(direction) {
    if (state !== "play") return;
    let changed = false;
    let gained = 0;
    const nextMerged = new Set();

    for (const indices of lineIndices(direction)) {
      const values = indices.map((index) => board[index]);
      const result = slideLine(values);
      gained += result.gained;
      result.line.forEach((value, position) => {
        const index = indices[position];
        if (board[index] !== value) changed = true;
        if (value !== 0 && value !== board[index]) nextMerged.add(index);
        board[index] = value;
      });
    }

    if (!changed) return;

    merged = nextMerged;
    score += gained;
    api.setScore(score);
    addTile();
    render();

    if (board.includes(2048) && state === "play") {
      state = "cleared";
      api.submit(score);
      overlay.show({
        titleText: "2048 reached",
        copyText: `You built 2048 with ${board.filter(Boolean).length} tiles on the board. Keep going for a bigger number, or start clean.`,
        action: "Keep playing",
        onAction: () => {
          state = "play";
          overlay.hide();
        },
      });
      return;
    }

    if (!movesLeft()) {
      state = "over";
      api.submit(score);
      overlay.show({
        titleText: "Board full",
        copyText: `No two neighbours match. Final score: ${score}.`,
        action: "New board",
        onAction: reset,
      });
    }
  }

  function onKey(event) {
    const map = {
      ArrowLeft: "left",
      ArrowRight: "right",
      ArrowUp: "up",
      ArrowDown: "down",
      a: "left",
      d: "right",
      w: "up",
      s: "down",
    };
    const direction = map[event.key];
    if (!direction) return;
    event.preventDefault();
    move(direction);
  }

  function onPointerDown(event) {
    pointerStart = { x: event.clientX, y: event.clientY };
  }

  function onPointerUp(event) {
    if (!pointerStart) return;
    const dx = event.clientX - pointerStart.x;
    const dy = event.clientY - pointerStart.y;
    pointerStart = null;
    if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? "right" : "left");
    else move(dy > 0 ? "down" : "up");
  }

  window.addEventListener("keydown", onKey);
  boardEl.addEventListener("pointerdown", onPointerDown);
  boardEl.addEventListener("pointerup", onPointerUp);

  reset();

  return {
    restart() {
      reset();
    },
    destroy() {
      window.removeEventListener("keydown", onKey);
      boardEl.removeEventListener("pointerdown", onPointerDown);
      boardEl.removeEventListener("pointerup", onPointerUp);
      root.innerHTML = "";
    },
  };
}
