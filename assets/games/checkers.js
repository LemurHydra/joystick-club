import { makeOverlay } from "./shared.js";

const N = 8;
const idx = (r, c) => r * 8 + c;
const inBoard = (r, c) => r >= 0 && r < N && c >= 0 && c < N;

export function create(root, api) {
  const boardEl = document.createElement("div");
  boardEl.className = "chk";
  boardEl.setAttribute("role", "grid");
  boardEl.setAttribute("aria-label", "Draughts board");
  root.append(boardEl);

  const status = document.createElement("p");
  status.className = "chk-status";
  status.textContent = "Your move";
  root.append(status);

  const overlay = makeOverlay(root);

  const cells = [];
  for (let r = 0; r < N; r += 1) {
    for (let c = 0; c < N; c += 1) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = `chk-cell ${(r + c) % 2 ? "chk-cell--dark" : "chk-cell--light"}`;
      cell.dataset.row = String(r);
      cell.dataset.col = String(c);
      cell.setAttribute("aria-label", `${String.fromCharCode(97 + c)}${8 - r}`);
      boardEl.append(cell);
      cells.push(cell);
    }
  }

  let board = [];
  let turn = "R";
  let selected = -1;
  let targets = [];
  let chain = -1;
  let lock = false;
  let wins = 0;
  let streak = 0;
  let timer = 0;

  function start() {
    board = new Array(64).fill(null);
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < N; c += 1) {
        if ((r + c) % 2 === 1) board[idx(r, c)] = { color: "B", king: false };
      }
    }
    for (let r = 5; r < 8; r += 1) {
      for (let c = 0; c < N; c += 1) {
        if ((r + c) % 2 === 1) board[idx(r, c)] = { color: "R", king: false };
      }
    }
    turn = "R";
    selected = -1;
    targets = [];
    chain = -1;
    lock = false;
    status.textContent = "Your move";
  }

  function pieceMoves(bd, from) {
    const piece = bd[from];
    const r = Math.floor(from / 8);
    const c = from % 8;
    const dirs = piece.king
      ? [
          [-1, -1],
          [-1, 1],
          [1, -1],
          [1, 1],
        ]
      : piece.color === "R"
        ? [
            [-1, -1],
            [-1, 1],
          ]
        : [
            [1, -1],
            [1, 1],
          ];
    const caps = [];
    const quiet = [];
    for (const [dr, dc] of dirs) {
      const r1 = r + dr;
      const c1 = c + dc;
      if (!inBoard(r1, c1)) continue;
      const mid = bd[idx(r1, c1)];
      const r2 = r + 2 * dr;
      const c2 = c + 2 * dc;
      if (mid && mid.color !== piece.color && inBoard(r2, c2) && !bd[idx(r2, c2)]) {
        caps.push({ from, to: idx(r2, c2), capture: idx(r1, c1) });
      }
      if (!mid) quiet.push({ from, to: idx(r1, c1), capture: -1 });
    }
    return { caps, quiet };
  }

  function allMoves(bd, color) {
    const caps = [];
    const quiet = [];
    for (let i = 0; i < 64; i += 1) {
      const piece = bd[i];
      if (!piece || piece.color !== color) continue;
      const { caps: c, quiet: q } = pieceMoves(bd, i);
      caps.push(...c);
      quiet.push(...q);
    }
    return caps.length ? caps : quiet;
  }

  function movesFor(bd, from) {
    const piece = bd[from];
    if (!piece) return [];
    const { caps, quiet } = pieceMoves(bd, from);
    if (caps.length) return caps;
    return allMoves(bd, piece.color).some((m) => m.capture >= 0) ? [] : quiet;
  }

  function apply(bd, move) {
    const next = bd.slice();
    const piece = { ...next[move.from] };
    next[move.from] = null;
    if (move.capture >= 0) next[move.capture] = null;
    const row = Math.floor(move.to / 8);
    if (!piece.king && ((piece.color === "R" && row === 0) || (piece.color === "B" && row === 7))) {
      piece.king = true;
    }
    next[move.to] = piece;
    return next;
  }

  function evaluate(bd, color) {
    let score = 0;
    for (let i = 0; i < 64; i += 1) {
      const piece = bd[i];
      if (!piece) continue;
      const row = Math.floor(i / 8);
      let value = piece.king ? 1.8 : 1;
      if (!piece.king) value += piece.color === "R" ? (7 - row) * 0.04 : row * 0.04;
      score += piece.color === color ? value : -value;
    }
    return score;
  }

  function negamax(bd, color, depth, alpha, beta) {
    const moves = allMoves(bd, color);
    if (!moves.length) return -10000 - depth;
    if (depth === 0) return evaluate(bd, color);
    let best = -Infinity;
    for (const move of moves) {
      const value = -negamax(apply(bd, move), color === "R" ? "B" : "R", depth - 1, -beta, -alpha);
      if (value > best) best = value;
      if (value > alpha) alpha = value;
      if (alpha >= beta) break;
    }
    return best;
  }

  function houseMove() {
    const moves = allMoves(board, "B");
    if (!moves.length) return null;
    if (Math.random() < 0.15) return moves[Math.floor(Math.random() * moves.length)];
    let best = -Infinity;
    let pick = moves[0];
    for (const move of moves) {
      const value = -negamax(apply(board, move), "R", 2, -Infinity, Infinity);
      if (value > best) {
        best = value;
        pick = move;
      }
    }
    return pick;
  }

  function paint() {
    cells.forEach((cell, i) => {
      const piece = board[i];
      cell.className = `chk-cell ${(Math.floor(i / 8) + (i % 8)) % 2 ? "chk-cell--dark" : "chk-cell--light"}`;
      if (piece) {
        cell.classList.add(piece.color === "R" ? "is-red" : "is-black");
        if (piece.king) cell.classList.add("is-king");
        cell.textContent = piece.king ? "♛" : "";
      } else {
        cell.textContent = "";
      }
      if (i === selected) cell.classList.add("is-selected");
      if (targets.some((move) => move.to === i)) cell.classList.add("is-target");
      cell.disabled = lock || turn !== "R";
      cell.setAttribute(
        "aria-label",
        `${String.fromCharCode(97 + (i % 8))}${8 - Math.floor(i / 8)}${piece ? (piece.color === "R" ? ", yours" : ", house") : ""}`
      );
    });
  }

  function finish(result) {
    lock = true;
    paint();
    if (result === "R") {
      wins += 1;
      streak += 1;
      api.setScore(wins);
      api.submit(streak);
      overlay.show({
        titleText: "House swept",
        copyText: `You took the board. Streak: ${streak}.`,
        action: "Play again",
        onAction: reset,
      });
    } else {
      streak = 0;
      overlay.show({
        titleText: "House wins",
        copyText: "No moves left for you. The streak resets.",
        action: "Try again",
        onAction: reset,
      });
    }
  }

  function afterMove(next, movedTo, captured) {
    board = next;
    selected = -1;
    targets = [];
    if (captured >= 0) {
      const follow = pieceMoves(board, movedTo).caps;
      if (follow.length) {
        chain = movedTo;
        selected = movedTo;
        targets = follow;
        paint();
        return;
      }
    }
    chain = -1;
    turn = "B";
    paint();
    if (!allMoves(board, "R").length) {
      finish("B");
      return;
    }
    status.textContent = "House thinking…";
    timer = setTimeout(() => {
      const move = houseMove();
      if (!move) {
        finish("R");
        return;
      }
      const capturedIndex = move.capture;
      board = apply(board, move);
      let cursor = move.to;
      let chained = capturedIndex >= 0;
      while (chained) {
        const follow = pieceMoves(board, cursor).caps;
        if (!follow.length) break;
        const pick = follow[Math.floor(Math.random() * follow.length)];
        board = apply(board, pick);
        cursor = pick.to;
      }
      if (!allMoves(board, "B").length) {
        finish("R");
        return;
      }
      turn = "R";
      status.textContent = "Your move";
      paint();
    }, 340);
  }

  function play(from, to) {
    if (lock || turn !== "R") return;
    const move = targets.find((entry) => entry.to === to);
    if (!move) return;
    afterMove(apply(board, move), move.to, move.capture);
  }

  function reset() {
    clearTimeout(timer);
    overlay.hide();
    start();
    paint();
    api.setScore(wins);
  }

  boardEl.addEventListener("click", (event) => {
    const cell = event.target.closest(".chk-cell");
    if (!cell) return;
    const index = idx(Number(cell.dataset.row), Number(cell.dataset.col));
    if (chain !== -1) {
      play(chain, index);
      return;
    }
    if (board[index] && board[index].color === "R") {
      selected = index;
      targets = movesFor(board, index);
      paint();
      return;
    }
    if (selected >= 0) play(selected, index);
  });

  reset();
  overlay.show({
    titleText: "Draughts",
    copyText: "You are red at the bottom. Captures are forced and chain into multi-jumps. Reach the far row to crown a king. Beat the house.",
    action: "Set the board",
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
