import { makeOverlay } from "./shared.js";

const COLS = 7;
const ROWS = 6;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "c4";
  wrap.setAttribute("role", "grid");
  wrap.setAttribute("aria-label", "Four in a row board");
  root.append(wrap);
  const overlay = makeOverlay(root);

  const cells = [];
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "c4__cell";
      cell.dataset.col = String(col);
      cell.dataset.row = String(row);
      cell.setAttribute("aria-label", `Column ${col + 1}, row ${row + 1}`);
      wrap.append(cell);
      cells.push(cell);
    }
  }

  let board = [];
  let lock = false;
  let wins = 0;
  let streak = 0;
  let state = "play";
  let timer = 0;

  const indexOf = (row, col) => row * COLS + col;

  function rowFor(col) {
    for (let row = ROWS - 1; row >= 0; row -= 1) {
      if (!board[indexOf(row, col)]) return row;
    }
    return -1;
  }

  function winnerAt(cells, row, col, who) {
    const dirs = [
      [0, 1],
      [1, 0],
      [1, 1],
      [1, -1],
    ];
    for (const [dr, dc] of dirs) {
      let count = 1;
      for (const sign of [1, -1]) {
        let r = row + dr * sign;
        let c = col + dc * sign;
        while (r >= 0 && r < ROWS && c >= 0 && c < COLS && cells[indexOf(r, c)] === who) {
          count += 1;
          r += dr * sign;
          c += dc * sign;
        }
      }
      if (count >= 4) return true;
    }
    return false;
  }

  function anyWin(cells, who) {
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        if (cells[indexOf(row, col)] === who && winnerAt(cells, row, col, who)) return true;
      }
    }
    return false;
  }

  function drop(cells, col, who) {
    const row = rowForIn(cells, col);
    if (row < 0) return -1;
    cells[indexOf(row, col)] = who;
    return row;
  }

  function rowForIn(cells, col) {
    for (let row = ROWS - 1; row >= 0; row -= 1) {
      if (!cells[indexOf(row, col)]) return row;
    }
    return -1;
  }

  function houseChoice() {
    for (let col = 0; col < COLS; col += 1) {
      const test = board.slice();
      if (drop(test, col, "O") >= 0 && anyWin(test, "O")) return col;
    }
    for (let col = 0; col < COLS; col += 1) {
      const test = board.slice();
      if (drop(test, col, "X") >= 0 && anyWin(test, "X")) return col;
    }
    const order = [3, 2, 4, 1, 5, 0, 6];
    const safe = order.filter((col) => {
      if (rowFor(col) < 0) return false;
      const test = board.slice();
      const row = drop(test, col, "O");
      for (let c = 0; c < COLS; c += 1) {
        const reply = test.slice();
        if (drop(reply, c, "X") >= 0 && winnerAt(reply, rowForIn(test, c), c, "X")) return false;
      }
      return true;
    });
    return (safe.length ? safe : order.filter((col) => rowFor(col) >= 0))[0] ?? -1;
  }

  function paint() {
    cells.forEach((cell) => {
      const row = Number(cell.dataset.row);
      const col = Number(cell.dataset.col);
      const mark = board[indexOf(row, col)];
      cell.classList.toggle("is-x", mark === "X");
      cell.classList.toggle("is-o", mark === "O");
      cell.disabled = state !== "play" || lock || rowFor(col) !== row;
      cell.setAttribute(
        "aria-label",
        `Column ${col + 1}, row ${row + 1}${mark ? `, ${mark === "X" ? "yours" : "house"}` : ""}`
      );
    });
  }

  function finish(result) {
    state = "done";
    paint();
    if (result === "X") {
      wins += 1;
      streak += 1;
      api.setScore(wins);
      api.submit(streak);
      overlay.show({
        titleText: "Four in a row",
        copyText: `Line landed. That is ${streak} in a row for you.`,
        action: "Play again",
        onAction: reset,
      });
    } else if (result === "O") {
      streak = 0;
      overlay.show({
        titleText: "House wins",
        copyText: "The machine built a line first. Streak reset.",
        action: "Try again",
        onAction: reset,
      });
    } else {
      overlay.show({
        titleText: "Board full",
        copyText: "No line either way. The streak holds where it was.",
        action: "Play again",
        onAction: reset,
      });
    }
  }

  function houseTurn() {
    if (state !== "play") return;
    const col = houseChoice();
    if (col < 0) {
      finish("draw");
      return;
    }
    const row = rowFor(col);
    board[indexOf(row, col)] = "O";
    if (winnerAt(board, row, col, "O")) {
      finish("O");
      return;
    }
    if (board.every(Boolean)) {
      finish("draw");
      return;
    }
    lock = false;
    paint();
  }

  function play(col) {
    if (state !== "play" || lock) return;
    const row = rowFor(col);
    if (row < 0) return;
    board[indexOf(row, col)] = "X";
    if (winnerAt(board, row, col, "X")) {
      finish("X");
      return;
    }
    if (board.every(Boolean)) {
      finish("draw");
      return;
    }
    lock = true;
    paint();
    timer = setTimeout(houseTurn, 340);
  }

  function reset() {
    clearTimeout(timer);
    board = new Array(COLS * ROWS).fill("");
    lock = false;
    state = "play";
    api.setScore(wins);
    overlay.hide();
    paint();
  }

  wrap.addEventListener("click", (event) => {
    const cell = event.target.closest(".c4__cell");
    if (!cell) return;
    play(Number(cell.dataset.col));
  });

  reset();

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
