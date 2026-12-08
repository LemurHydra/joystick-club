import { makeOverlay } from "./shared.js";

const N = 7;
const DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

const valid = (r, c) => r >= 0 && r < N && c >= 0 && c < N && (r >= 2 && r <= 4 || c >= 2 && c <= 4);
const idx = (r, c) => r * N + c;
const START_GEESE = [
  [0, 2], [0, 3], [0, 4],
  [1, 2], [1, 3], [1, 4],
  [2, 0], [2, 1], [2, 2], [2, 3], [2, 4], [2, 5], [2, 6],
];
const FOX_START = idx(6, 3);

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "fgs";

  const boardEl = document.createElement("div");
  boardEl.className = "fgs-board";
  boardEl.setAttribute("role", "grid");
  boardEl.setAttribute("aria-label", "Fox and geese board");

  const cells = new Map();
  for (let r = 0; r < N; r += 1) {
    for (let c = 0; c < N; c += 1) {
      if (!valid(r, c)) {
        const blank = document.createElement("span");
        blank.className = "fgs-blank";
        boardEl.append(blank);
        continue;
      }
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "fgs-cell";
      cell.dataset.index = String(idx(r, c));
      cell.setAttribute("aria-label", `Row ${r + 1}, column ${c + 1}`);
      boardEl.append(cell);
      cells.set(idx(r, c), cell);
    }
  }

  const status = document.createElement("p");
  status.className = "fgs-status";
  wrap.append(boardEl, status);
  root.append(wrap);
  const overlay = makeOverlay(root);

  let board = new Array(N * N).fill("");
  let turn = "F";
  let selected = -1;
  let targets = [];
  let lock = false;
  let wins = 0;
  let streak = 0;
  let timer = 0;

  const geese = () => board.filter((cell) => cell === "G").length;

  function foxMoves(bd, from) {
    const r = Math.floor(from / N);
    const c = from % N;
    const list = [];
    for (const [dr, dc] of DIRS) {
      const r1 = r + dr;
      const c1 = c + dc;
      if (!valid(r1, c1)) continue;
      const first = idx(r1, c1);
      if (!bd[first]) {
        list.push({ to: first, capture: -1 });
        continue;
      }
      if (bd[first] === "G") {
        const r2 = r1 + dr;
        const c2 = c1 + dc;
        if (valid(r2, c2) && !bd[idx(r2, c2)]) list.push({ to: idx(r2, c2), capture: first });
      }
    }
    return list;
  }

  function gooseMoves(bd) {
    const list = [];
    for (let i = 0; i < N * N; i += 1) {
      if (bd[i] !== "G") continue;
      const r = Math.floor(i / N);
      const c = i % N;
      for (const [dr, dc] of [[1, 0], [0, -1], [0, 1]]) {
        const rr = r + dr;
        const cc = c + dc;
        if (!valid(rr, cc) || bd[idx(rr, cc)]) continue;
        list.push({ from: i, to: idx(rr, cc) });
      }
    }
    return list;
  }

  function foxOptions(bd) {
    let total = 0;
    for (let i = 0; i < N * N; i += 1) if (bd[i] === "F") total += foxMoves(bd, i).length;
    return total;
  }

  function paint() {
    cells.forEach((cell, i) => {
      cell.className = "fgs-cell";
      if (board[i] === "F") cell.classList.add("is-fox");
      if (board[i] === "G") cell.classList.add("is-goose");
      if (i === selected) cell.classList.add("is-selected");
      if (targets.includes(i)) cell.classList.add("is-target");
      cell.textContent = board[i] === "F" ? "◆" : board[i] === "G" ? "●" : "";
      cell.disabled = lock || turn !== "F";
      cell.setAttribute(
        "aria-label",
        `Row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}${
          board[i] === "F" ? ", the fox" : board[i] === "G" ? ", goose" : ", empty"
        }`
      );
    });
    if (lock) status.textContent = "Geese moving…";
    else if (turn !== "F") status.textContent = "Geese moving…";
    else if (selected >= 0) status.textContent = "Click a marked point";
    else
      status.textContent = `Your fox · ${geese()} geese left · you win by capturing them or leaving them stuck`;
    api.setScore(wins);
  }

  function finish(winner) {
    lock = true;
    paint();
    if (winner === "F") {
      wins += 1;
      streak += 1;
      api.submit(streak);
      overlay.show({
        titleText: "The flock is stuck",
        copyText: `Fox wins. Streak: ${streak}. ${geese()} geese were still on the board.`,
        action: "Play again",
        onAction: reset,
      });
      return;
    }
    streak = 0;
    overlay.show({
      titleText: "The fox is trapped",
      copyText: "No point left to move to. The geese win this one; streak reset.",
      action: "Try again",
      onAction: reset,
    });
  }

  function gooseTurn() {
    const options = gooseMoves(board);
    if (!options.length) {
      finish("F");
      return;
    }
    let best = options[0];
    let bestValue = Infinity;
    for (const move of options) {
      const test = board.slice();
      test[move.from] = "";
      test[move.to] = "G";
      const mobility = foxOptions(test);
      const value = mobility + Math.random() * 0.5;
      if (value < bestValue) {
        bestValue = value;
        best = move;
      }
    }
    board[best.from] = "";
    board[best.to] = "G";
    if (!foxMoves(board, board.indexOf("F")).length) {
      finish("G");
      return;
    }
    turn = "F";
    lock = false;
    selected = -1;
    targets = [];
    paint();
  }

  function play(to) {
    const move = foxMoves(board, selected).find((entry) => entry.to === to);
    if (!move) return;
    board[selected] = "";
    board[to] = "F";
    if (move.capture >= 0) board[move.capture] = "";
    selected = -1;
    targets = [];
    paint();
    if (geese() === 0) {
      finish("F");
      return;
    }
    if (!gooseMoves(board).length) {
      finish("F");
      return;
    }
    turn = "G";
    lock = true;
    paint();
    timer = setTimeout(gooseTurn, 420);
  }

  function reset() {
    clearTimeout(timer);
    board = new Array(N * N).fill("");
    for (const [r, c] of START_GEESE) board[idx(r, c)] = "G";
    board[FOX_START] = "F";
    turn = "F";
    selected = -1;
    targets = [];
    lock = false;
    overlay.hide();
    paint();
  }

  boardEl.addEventListener("click", (event) => {
    const cell = event.target.closest(".fgs-cell");
    if (!cell || lock || turn !== "F") return;
    const i = Number(cell.dataset.index);
    if (targets.includes(i)) {
      play(i);
      return;
    }
    if (board[i] === "F") {
      selected = i;
      targets = foxMoves(board, i).map((move) => move.to);
      paint();
    }
  });

  reset();
  overlay.show({
    titleText: "Fox and Geese",
    copyText:
      "You are the fox at the bottom of the cross. Move one point at a time, or jump a goose to eat it. The geese shuffle forward to pen you in. Escape, and eat what you can.",
    action: "Move the fox",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      clearTimeout(timer);
      root.innerHTML = "";
    },
  };
}
