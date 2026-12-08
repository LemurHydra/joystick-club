import { makeOverlay } from "./shared.js";

const PTS = [
  [0, 0], [3, 0], [6, 0],
  [1, 1], [3, 1], [5, 1],
  [2, 2], [3, 2], [4, 2],
  [0, 3], [1, 3], [2, 3], [4, 3], [5, 3], [6, 3],
  [2, 4], [3, 4], [4, 4],
  [1, 5], [3, 5], [5, 5],
  [0, 6], [3, 6], [6, 6],
];

const ADJ = [
  [1, 9], [0, 2, 4], [1, 14],
  [4, 10], [1, 3, 5, 7], [4, 13],
  [7, 11], [4, 6, 8], [7, 12],
  [0, 10, 21], [3, 9, 11, 18], [6, 10, 15], [8, 13, 17], [5, 12, 14, 20], [2, 13, 23],
  [11, 16], [15, 17, 19], [12, 16],
  [10, 19], [16, 18, 20, 22], [13, 19],
  [9, 22], [21, 19, 23], [22, 14],
];

const MILLS = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11], [12, 13, 14], [15, 16, 17], [18, 19, 20], [21, 22, 23],
  [0, 9, 21], [3, 10, 18], [6, 11, 15], [1, 4, 7], [16, 19, 22], [8, 12, 17], [5, 13, 20], [2, 14, 23],
];

const EDGES = (() => {
  const seen = new Set();
  const list = [];
  ADJ.forEach((list2, a) => {
    for (const b of list2) {
      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
      if (seen.has(key)) continue;
      seen.add(key);
      list.push([a, b]);
    }
  });
  return list;
})();

const other = (color) => (color === "R" ? "B" : "R");

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "mrs";
  const boardEl = document.createElement("div");
  boardEl.className = "mrs-board";
  boardEl.setAttribute("role", "grid");
  boardEl.setAttribute("aria-label", "Nine men's morris board");

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 6 6");
  svg.setAttribute("class", "mrs-lines");
  svg.setAttribute("aria-hidden", "true");
  for (const [a, b] of EDGES) {
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("x1", String(PTS[a][0]));
    line.setAttribute("y1", String(PTS[a][1]));
    line.setAttribute("x2", String(PTS[b][0]));
    line.setAttribute("y2", String(PTS[b][1]));
    svg.append(line);
  }
  boardEl.append(svg);

  const cells = PTS.map(([x, y], i) => {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "mrs-pt";
    cell.dataset.index = String(i);
    cell.style.left = `${(x * 100) / 6}%`;
    cell.style.top = `${(y * 100) / 6}%`;
    cell.setAttribute("aria-label", `Point ${i + 1}`);
    boardEl.append(cell);
    return cell;
  });

  const status = document.createElement("p");
  status.className = "mrs-status";
  wrap.append(boardEl, status);
  root.append(wrap);
  const overlay = makeOverlay(root);

  let board = [];
  let toPlace = { R: 9, B: 9 };
  let phase = "place";
  let turn = "R";
  let selected = -1;
  let pending = null;
  let lock = false;
  let wins = 0;
  let streak = 0;
  let timer = 0;

  const count = (bd, color) => bd.filter((cell) => cell === color).length;

  function millsOf(bd, i, color) {
    return MILLS.filter((mill) => mill.includes(i) && mill.every((p) => bd[p] === color));
  }

  function inMill(bd, i) {
    return MILLS.some((mill) => mill.includes(i) && mill.every((p) => bd[p] === bd[i]));
  }

  function removable(bd, color) {
    const free = [];
    for (let i = 0; i < 24; i += 1) if (bd[i] === color && !inMill(bd, i)) free.push(i);
    if (free.length) return free;
    return bd.map((cell, i) => (cell === color ? i : -1)).filter((i) => i >= 0);
  }

  function moves(bd, color, flying) {
    const list = [];
    for (let i = 0; i < 24; i += 1) {
      if (bd[i] !== color) continue;
      if (flying) {
        for (let j = 0; j < 24; j += 1) if (!bd[j]) list.push([i, j]);
      } else {
        for (const j of ADJ[i]) if (!bd[j]) list.push([i, j]);
      }
    }
    return list;
  }

  function canFly(bd, color) {
    return phase === "move" && count(bd, color) === 3;
  }

  function linePressure(bd, color) {
    let score = 0;
    for (const mill of MILLS) {
      const own = mill.filter((p) => bd[p] === color).length;
      const empty = mill.filter((p) => !bd[p]).length;
      if (own === 2 && empty === 1) score += 6;
      if (own === 1 && empty === 2) score += 1;
    }
    return score;
  }

  function bestPlacement(color) {
    let best = -Infinity;
    let pick = -1;
    for (let i = 0; i < 24; i += 1) {
      if (board[i]) continue;
      const test = board.slice();
      test[i] = color;
      const mill = millsOf(test, i, color).length * 1000;
      const mine = linePressure(test, color);
      const theirs = linePressure(board, other(color));
      const value = mill + mine * 1.4 - theirs + Math.random();
      if (value > best) {
        best = value;
        pick = i;
      }
    }
    return pick;
  }

  function bestMove(color) {
    const options = moves(board, color, canFly(board, color));
    if (!options.length) return null;
    let best = -Infinity;
    let pick = options[0];
    for (const [from, to] of options) {
      const test = board.slice();
      test[from] = "";
      test[to] = color;
      const mill = millsOf(test, to, color).length * 1000;
      const value = mill + linePressure(test, color) * 1.4 - linePressure(board, other(color)) + Math.random();
      if (value > best) {
        best = value;
        pick = [from, to];
      }
    }
    return pick;
  }

  function bestRemoval(color) {
    const targets = removable(board, color);
    if (!targets.length) return -1;
    let best = -Infinity;
    let pick = targets[0];
    for (const i of targets) {
      const test = board.slice();
      test[i] = "";
      const value = linePressure(board, color) + linePressure(test, other(color)) + Math.random();
      if (value > best) {
        best = value;
        pick = i;
      }
    }
    return pick;
  }

  function paint() {
    const flying = canFly(board, turn === "R" ? "R" : "B");
    cells.forEach((cell, i) => {
      cell.className = "mrs-pt";
      if (board[i] === "R") cell.classList.add("is-r");
      if (board[i] === "B") cell.classList.add("is-b");
      if (i === selected) cell.classList.add("is-selected");
      if (pending === "R" && board[i] === "B" && removable(board, "B").includes(i)) cell.classList.add("is-target");
      if (!pending && turn === "R" && !lock) {
        const legalTarget =
          phase === "place"
            ? !board[i]
            : board[selected] === "R" && (flying ? true : ADJ[selected].includes(i)) && !board[i];
        if (phase === "move" && selected >= 0 && legalTarget && board[selected] === "R") cell.classList.add("is-target");
        if (phase === "move" && board[i] === "R") cell.classList.add("is-pick");
        if (phase === "place" && legalTarget) cell.classList.add("is-pick");
      }
      cell.disabled = lock || turn !== "R";
      cell.setAttribute(
        "aria-label",
        `Point ${i + 1}${board[i] === "R" ? ", yours" : board[i] === "B" ? ", house" : ", empty"}`
      );
    });
    if (pending === "R") status.textContent = "Mill closed — click a house piece to remove";
    else if (lock || turn !== "R") status.textContent = "House thinking…";
    else if (phase === "place") status.textContent = `Placing · you have ${toPlace.R} to place · ${count(board, "R")} on the board`;
    else status.textContent = selected >= 0 ? "Click an empty point joined to that piece" : "Move a piece · click one of yours";
    api.setScore(wins);
  }

  function endGame(winner) {
    lock = true;
    paint();
    if (winner === "R") {
      wins += 1;
      streak += 1;
      api.submit(streak);
      overlay.show({
        titleText: "House ground down",
        copyText: `Streak: ${streak}. Fewer than three pieces or nowhere to move — that is how the mill grinds.`,
        action: "Play again",
        onAction: reset,
      });
    } else {
      streak = 0;
      overlay.show({
        titleText: "House wins",
        copyText: "Your pieces ran out of board. Streak reset.",
        action: "Try again",
        onAction: reset,
      });
    }
  }

  function checkEnd(nextTurn) {
    if (count(board, "R") + toPlace.R < 3) {
      endGame("B");
      return true;
    }
    if (count(board, "B") + toPlace.B < 3) {
      endGame("R");
      return true;
    }
    if (phase === "move" && !moves(board, nextTurn, canFly(board, nextTurn)).length) {
      endGame(nextTurn === "R" ? "B" : "R");
      return true;
    }
    return false;
  }

  function handOver() {
    if (toPlace.R === 0 && toPlace.B === 0 && phase === "place") phase = "move";
    turn = other(turn);
    selected = -1;
    pending = null;
    lock = false;
    if (checkEnd(turn)) return;
    if (turn === "R") {
      paint();
      return;
    }
    lock = true;
    paint();
    timer = setTimeout(houseTurn, 400);
  }

  function houseTurn() {
    if (turn !== "B") return;
    if (phase === "place") {
      const pick = bestPlacement("B");
      if (pick < 0) return;
      board[pick] = "B";
      toPlace.B -= 1;
      if (millsOf(board, pick, "B").length) {
        timer = setTimeout(() => {
          const take = bestRemoval("R");
          if (take >= 0) board[take] = "";
          handOver();
        }, 420);
        return;
      }
      handOver();
      return;
    }
    const move = bestMove("B");
    if (!move) {
      endGame("R");
      return;
    }
    board[move[0]] = "";
    board[move[1]] = "B";
    if (millsOf(board, move[1], "B").length) {
      timer = setTimeout(() => {
        const take = bestRemoval("R");
        if (take >= 0) board[take] = "";
        handOver();
      }, 420);
      return;
    }
    handOver();
  }

  function resolveRemoval(i) {
    board[i] = "";
    handOver();
  }

  function place(i) {
    if (board[i] || toPlace.R === 0) return;
    board[i] = "R";
    toPlace.R -= 1;
    if (millsOf(board, i, "R").length) {
      pending = "R";
      if (removable(board, "B").length) {
        paint();
        return;
      }
      pending = null;
    }
    handOver();
  }

  function move(from, to) {
    board[from] = "";
    board[to] = "R";
    selected = -1;
    if (millsOf(board, to, "R").length) {
      pending = "R";
      if (removable(board, "B").length) {
        paint();
        return;
      }
      pending = null;
    }
    handOver();
  }

  function reset() {
    clearTimeout(timer);
    board = new Array(24).fill("");
    toPlace = { R: 9, B: 9 };
    phase = "place";
    turn = "R";
    selected = -1;
    pending = null;
    lock = false;
    overlay.hide();
    paint();
  }

  boardEl.addEventListener("click", (event) => {
    const cell = event.target.closest(".mrs-pt");
    if (!cell || lock || turn !== "R") return;
    const i = Number(cell.dataset.index);
    if (pending === "R") {
      if (board[i] === "B" && removable(board, "B").includes(i)) resolveRemoval(i);
      return;
    }
    if (phase === "place") {
      if (!board[i]) place(i);
      return;
    }
    if (board[i] === "R") {
      selected = i;
      paint();
      return;
    }
    if (selected >= 0 && !board[i] && (canFly(board, "R") || ADJ[selected].includes(i))) {
      move(selected, i);
    }
  });

  reset();
  overlay.show({
    titleText: "Nine Men's Morris",
    copyText:
      "Place nine pieces, then slide them along the lines. Three in a line is a mill and takes a house piece. Down to two pieces, or no move left, and the game is gone.",
    action: "Place a piece",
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
