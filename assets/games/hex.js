import { makeOverlay } from "./shared.js";

const N = 9;
const idx = (r, c) => r * N + c;

function neighbours(r, c) {
  const list = [
    [r - 1, c],
    [r + 1, c],
    [r, c - 1],
    [r, c + 1],
    [r - 1, c + 1],
    [r + 1, c - 1],
  ];
  return list.filter(([rr, cc]) => rr >= 0 && rr < N && cc >= 0 && cc < N).map(([rr, cc]) => idx(rr, cc));
}

const ADJ = Array.from({ length: N * N }, (_, i) => neighbours(Math.floor(i / N), i % N));

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "hx";
  const boardEl = document.createElement("div");
  boardEl.className = "hx-board";
  boardEl.setAttribute("role", "grid");
  boardEl.setAttribute("aria-label", "Hex board");
  const status = document.createElement("p");
  status.className = "hx-status";
  wrap.append(boardEl, status);
  root.append(wrap);

  const overlay = makeOverlay(root);
  const cells = [];
  for (let i = 0; i < N * N; i += 1) {
    const r = Math.floor(i / N);
    const c = i % N;
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "hx-cell";
    cell.dataset.index = String(i);
    cell.style.left = `${((c + r / 2) * 100) / 13}%`;
    cell.style.top = `${(r * 100) / 10}%`;
    cell.setAttribute("aria-label", `Row ${r + 1}, column ${c + 1}`);
    boardEl.append(cell);
    cells.push(cell);
  }

  let board = new Array(N * N).fill("");
  let lock = false;
  let wins = 0;
  let streak = 0;
  let timer = 0;

  function connected(bd, color) {
    const seen = new Array(N * N).fill(false);
    const queue = [];
    for (let k = 0; k < N; k += 1) {
      const start = color === "R" ? idx(0, k) : idx(k, 0);
      if (bd[start] === color) {
        seen[start] = true;
        queue.push(start);
      }
    }
    while (queue.length) {
      const current = queue.shift();
      const r = Math.floor(current / N);
      const c = current % N;
      if (color === "R" ? r === N - 1 : c === N - 1) return true;
      for (const next of ADJ[current]) {
        if (!seen[next] && bd[next] === color) {
          seen[next] = true;
          queue.push(next);
        }
      }
    }
    return false;
  }

  function distance(bd, color) {
    const cost = new Array(N * N).fill(Infinity);
    const deque = [];
    for (let k = 0; k < N; k += 1) {
      const start = color === "R" ? idx(0, k) : idx(k, 0);
      if (bd[start] && bd[start] !== color) continue;
      const base = bd[start] === color ? 0 : 1;
      cost[start] = base;
      deque.push(start);
    }
    while (deque.length) {
      let bestAt = 0;
      for (let i = 1; i < deque.length; i += 1) if (cost[deque[i]] < cost[deque[bestAt]]) bestAt = i;
      const current = deque.splice(bestAt, 1)[0];
      const r = Math.floor(current / N);
      const c = current % N;
      if (color === "R" ? r === N - 1 : c === N - 1) return cost[current];
      for (const next of ADJ[current]) {
        if (bd[next] && bd[next] !== color) continue;
        const step = bd[next] === color ? 0 : 1;
        if (cost[current] + step < cost[next]) {
          cost[next] = cost[current] + step;
          deque.push(next);
        }
      }
    }
    return Infinity;
  }

  function houseMove() {
    let best = -Infinity;
    let pick = -1;
    for (let i = 0; i < N * N; i += 1) {
      if (board[i]) continue;
      const test = board.slice();
      test[i] = "B";
      const mine = distance(test, "B");
      test[i] = "R";
      const theirs = distance(test, "R");
      const value = -mine * 2.2 - theirs;
      if (value > best) {
        best = value;
        pick = i;
      }
    }
    return pick;
  }

  function paint() {
    cells.forEach((cell, i) => {
      cell.className = "hx-cell";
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
    status.textContent = lock ? "House thinking…" : "Your move · join the top edge to the bottom";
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
        titleText: "Top to bottom",
        copyText: `Your chain reached the far edge. Streak: ${streak}.`,
        action: "Play again",
        onAction: reset,
      });
      return;
    }
    streak = 0;
    overlay.show({
      titleText: "Left to right",
      copyText: "The house joined its two edges first. Streak reset.",
      action: "Try again",
      onAction: reset,
    });
  }

  function houseTurn() {
    if (stateDone()) return;
    const move = houseMove();
    if (move < 0) return;
    board[move] = "B";
    if (connected(board, "B")) {
      finish("B");
      return;
    }
    lock = false;
    paint();
  }

  function stateDone() {
    return board.every(Boolean);
  }

  function play(i) {
    if (lock || board[i]) return;
    board[i] = "R";
    if (connected(board, "R")) {
      finish("R");
      return;
    }
    if (stateDone()) {
      lock = true;
      paint();
      overlay.show({
        titleText: "Grid full",
        copyText: "Neither edge is joined. The streak holds.",
        action: "Play again",
        onAction: reset,
      });
      return;
    }
    lock = true;
    paint();
    timer = setTimeout(houseTurn, 280);
  }

  function reset() {
    clearTimeout(timer);
    board = new Array(N * N).fill("");
    lock = false;
    overlay.hide();
    paint();
  }

  boardEl.addEventListener("click", (event) => {
    const cell = event.target.closest(".hx-cell");
    if (!cell || lock) return;
    play(Number(cell.dataset.index));
  });

  reset();
  overlay.show({
    titleText: "Hex",
    copyText:
      "You are red and own the top and bottom edges: join them with an unbroken chain. The house joins left to right. Corners touch on six sides, and the board can never draw.",
    action: "Claim a hex",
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
