import { makeOverlay } from "./shared.js";

const N = 8;
const idx = (r, c) => r * 8 + c;
const DIRS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

const WEIGHTS = [
  120, -20, 20, 5, 5, 20, -20, 120,
  -20, -40, -5, -5, -5, -5, -40, -20,
  20, -5, 15, 3, 3, 15, -5, 20,
  5, -5, 3, 3, 3, 3, -5, 5,
  5, -5, 3, 3, 3, 3, -5, 5,
  20, -5, 15, 3, 3, 15, -5, 20,
  -20, -40, -5, -5, -5, -5, -40, -20,
  120, -20, 20, 5, 5, 20, -20, 120,
];

export function create(root, api) {
  const boardEl = document.createElement("div");
  boardEl.className = "rv";
  boardEl.setAttribute("role", "grid");
  boardEl.setAttribute("aria-label", "Reversi board");
  root.append(boardEl);

  const status = document.createElement("p");
  status.className = "rv-status";
  root.append(status);

  const overlay = makeOverlay(root);

  const cells = [];
  for (let i = 0; i < 64; i += 1) {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "rv-cell";
    cell.dataset.index = String(i);
    cell.setAttribute("aria-label", `Square ${i + 1}`);
    boardEl.append(cell);
    cells.push(cell);
  }

  let board = [];
  let turn = "R";
  let lock = false;
  let wins = 0;
  let streak = 0;
  let timer = 0;

  function flips(bd, index, color) {
    const r = Math.floor(index / 8);
    const c = index % 8;
    if (bd[index]) return [];
    const found = [];
    for (const [dr, dc] of DIRS) {
      const line = [];
      let rr = r + dr;
      let cc = c + dc;
      while (rr >= 0 && rr < N && cc >= 0 && cc < N) {
        const other = bd[idx(rr, cc)];
        if (!other) {
          line.length = 0;
          break;
        }
        if (other === color) break;
        line.push(idx(rr, cc));
        rr += dr;
        cc += dc;
      }
      if (line.length && rr >= 0 && rr < N && cc >= 0 && cc < N && bd[idx(rr, cc)] === color) {
        found.push(...line);
      }
    }
    return found;
  }

  function legal(bd, color) {
    const moves = [];
    for (let i = 0; i < 64; i += 1) {
      if (flips(bd, i, color).length) moves.push(i);
    }
    return moves;
  }

  function apply(bd, index, color) {
    const next = bd.slice();
    next[index] = color;
    for (const i of flips(bd, index, color)) next[i] = color;
    return next;
  }

  function count(bd, color) {
    return bd.filter((cell) => cell === color).length;
  }

  function houseMove() {
    const moves = legal(board, "B");
    if (!moves.length) return -1;
    if (Math.random() < 0.12) return moves[Math.floor(Math.random() * moves.length)];
    let best = -Infinity;
    let pick = moves[0];
    for (const move of moves) {
      const next = apply(board, move, "B");
      const flipped = flips(board, move, "B").length;
      const mobility = legal(next, "R").length;
      const corners = [0, 7, 56, 63].filter((i) => next[i] === "B").length;
      const value = WEIGHTS[move] + flipped * 2 - mobility * 3 + corners * 40;
      if (value > best) {
        best = value;
        pick = move;
      }
    }
    return pick;
  }

  function paint() {
    const options = turn === "R" && !lock ? legal(board, "R") : [];
    cells.forEach((cell, i) => {
      cell.className = `rv-cell${board[i] ? ` is-${board[i].toLowerCase()}` : ""}`;
      if (options.includes(i)) cell.classList.add("is-option");
      cell.disabled = lock || turn !== "R" || !options.includes(i);
      const label = board[i] === "R" ? "your disc" : board[i] === "B" ? "house disc" : "empty";
      cell.setAttribute("aria-label", `Square ${i + 1}, ${label}`);
    });
    const red = count(board, "R");
    const black = count(board, "B");
    status.textContent = `You ${red} · House ${black} · ${turn === "R" ? "your move" : "house move"}`;
  }

  function finish() {
    lock = true;
    paint();
    const red = count(board, "R");
    const black = count(board, "B");
    if (red > black) {
      wins += 1;
      streak += 1;
      api.setScore(wins);
      api.submit(streak);
      overlay.show({
        titleText: "Board is yours",
        copyText: `${red} discs to ${black}. Streak: ${streak}.`,
        action: "Play again",
        onAction: reset,
      });
    } else if (black > red) {
      streak = 0;
      overlay.show({
        titleText: "House wins",
        copyText: `${black} discs to ${red}. Streak reset.`,
        action: "Try again",
        onAction: reset,
      });
    } else {
      overlay.show({
        titleText: "Drawn",
        copyText: `${red} discs each. The streak holds.`,
        action: "Play again",
        onAction: reset,
      });
    }
  }

  function advance(next) {
    board = next;
    const other = turn === "R" ? "B" : "R";
    turn = other;
    paint();
    if (!legal(board, turn).length) {
      if (!legal(board, other).length) {
        finish();
        return;
      }
      turn = other;
      paint();
    }
    if (turn === "B") timer = setTimeout(houseTurn, 400);
  }

  function houseTurn() {
    if (lock) return;
    const move = houseMove();
    if (move < 0) {
      advance(board);
      return;
    }
    advance(apply(board, move, "B"));
  }

  function reset() {
    clearTimeout(timer);
    board = new Array(64).fill(null);
    board[idx(3, 3)] = "R";
    board[idx(4, 4)] = "R";
    board[idx(3, 4)] = "B";
    board[idx(4, 3)] = "B";
    turn = "R";
    lock = false;
    overlay.hide();
    api.setScore(wins);
    paint();
  }

  boardEl.addEventListener("click", (event) => {
    const cell = event.target.closest(".rv-cell");
    if (!cell || lock || turn !== "R") return;
    const index = Number(cell.dataset.index);
    if (!flips(board, index, "R").length) return;
    advance(apply(board, index, "R"));
  });

  reset();
  overlay.show({
    titleText: "Reversi",
    copyText: "You play red and move first. Trap the house between two of your discs to flip a line. Corners are worth everything.",
    action: "Open the board",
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
