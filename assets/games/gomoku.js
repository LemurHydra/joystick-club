import { makeOverlay } from "./shared.js";

const N = 13;
const DIRS = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];
const idx = (r, c) => r * N + c;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "gmk";
  const boardEl = document.createElement("div");
  boardEl.className = "gmk-board";
  boardEl.setAttribute("role", "grid");
  boardEl.setAttribute("aria-label", "Five in a row board");
  const status = document.createElement("p");
  status.className = "gmk-status";
  wrap.append(boardEl, status);
  root.append(wrap);

  const overlay = makeOverlay(root);
  const cells = [];
  for (let i = 0; i < N * N; i += 1) {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "gmk-cell";
    cell.dataset.index = String(i);
    cell.setAttribute("aria-label", `Row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}`);
    boardEl.append(cell);
    cells.push(cell);
  }

  let board = new Array(N * N).fill("");
  let lock = false;
  let wins = 0;
  let streak = 0;
  let timer = 0;

  function run(bd, r, c, dr, dc, color) {
    let n = 0;
    let rr = r + dr;
    let cc = c + dc;
    while (rr >= 0 && rr < N && cc >= 0 && cc < N && bd[idx(rr, cc)] === color) {
      n += 1;
      rr += dr;
      cc += dc;
    }
    return n;
  }

  function winsAt(bd, i, color) {
    const r = Math.floor(i / N);
    const c = i % N;
    return DIRS.some(
      ([dr, dc]) => 1 + run(bd, r, c, dr, dc, color) + run(bd, r, c, -dr, -dc, color) >= 5
    );
  }

  function threat(bd, i, color) {
    const r = Math.floor(i / N);
    const c = i % N;
    let score = 0;
    for (const [dr, dc] of DIRS) {
      const len = 1 + run(bd, r, c, dr, dc, color) + run(bd, r, c, -dr, -dc, color);
      if (len >= 5) score += 100000;
      else if (len === 4) score += 4000;
      else if (len === 3) score += 260;
      else if (len === 2) score += 22;
    }
    return score;
  }

  function houseMove() {
    let best = -Infinity;
    let pick = -1;
    for (let i = 0; i < N * N; i += 1) {
      if (board[i]) continue;
      const attack = threat(board, i, "B");
      const defend = threat(board, i, "R");
      const centre = 12 - (Math.abs(Math.floor(i / N) - 6) + Math.abs((i % N) - 6));
      const value = attack * 1.15 + defend + centre;
      if (value > best) {
        best = value;
        pick = i;
      }
    }
    return pick;
  }

  function paint() {
    cells.forEach((cell, i) => {
      cell.className = "gmk-cell";
      if (board[i] === "R") cell.classList.add("is-r");
      if (board[i] === "B") cell.classList.add("is-b");
      cell.disabled = lock || Boolean(board[i]);
      cell.setAttribute(
        "aria-label",
        `Row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}${
          board[i] === "R" ? ", yours" : board[i] === "B" ? ", house" : ", empty"
        }`
      );
    });
    status.textContent = lock ? "House thinking…" : board.some(Boolean) ? "Your move" : "You are red, click to open";
    api.setScore(wins);
  }

  function finish(result) {
    lock = true;
    paint();
    if (result === "R") {
      wins += 1;
      streak += 1;
      api.submit(streak);
      overlay.show({
        titleText: "Five in a row",
        copyText: `Line closed. Streak: ${streak}. The house was counting cells, not stones.`,
        action: "Play again",
        onAction: reset,
      });
      return;
    }
    streak = 0;
    overlay.show({
      titleText: "House line",
      copyText: "The machine closed five before you did. Streak reset.",
      action: "Try again",
      onAction: reset,
    });
  }

  function houseTurn() {
    const move = houseMove();
    if (move < 0) return;
    board[move] = "B";
    if (winsAt(board, move, "B")) {
      finish("B");
      return;
    }
    lock = false;
    paint();
  }

  function play(i) {
    if (lock || board[i]) return;
    board[i] = "R";
    if (winsAt(board, i, "R")) {
      finish("R");
      return;
    }
    if (board.every(Boolean)) {
      lock = true;
      paint();
      overlay.show({
        titleText: "Board full",
        copyText: "No five either way. The streak holds where it was.",
        action: "Play again",
        onAction: reset,
      });
      return;
    }
    lock = true;
    paint();
    timer = setTimeout(houseTurn, 260);
  }

  function reset() {
    clearTimeout(timer);
    board = new Array(N * N).fill("");
    lock = false;
    overlay.hide();
    paint();
  }

  boardEl.addEventListener("click", (event) => {
    const cell = event.target.closest(".gmk-cell");
    if (!cell || lock) return;
    play(Number(cell.dataset.index));
  });

  reset();
  overlay.show({
    titleText: "Five In A Row",
    copyText:
      "Thirteen squares each way. You are red and move first: five of your stones in an unbroken line, any direction, wins. The house scores every open run it can see.",
    action: "Place the first stone",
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
