import { makeOverlay } from "./shared.js";

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function create(root, api) {
  const boardEl = document.createElement("div");
  boardEl.className = "ttt";
  boardEl.setAttribute("role", "grid");
  root.append(boardEl);
  const overlay = makeOverlay(root);

  const buttons = [];
  for (let i = 0; i < 9; i += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ttt__cell";
    button.dataset.index = String(i);
    button.setAttribute("aria-label", `Square ${i + 1}`);
    boardEl.append(button);
    buttons.push(button);
  }

  let board = [];
  let lock = false;
  let wins = 0;
  let streak = 0;
  let state = "play";
  let timer = 0;

  function winner(cells) {
    for (const [a, b, c] of LINES) {
      if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) return cells[a];
    }
    return null;
  }

  function isFull(cells) {
    return cells.every(Boolean);
  }

  function minimax(cells, aiTurn) {
    const won = winner(cells);
    if (won === "O") return 1;
    if (won === "X") return -1;
    if (isFull(cells)) return 0;
    const scores = [];
    for (let i = 0; i < 9; i += 1) {
      if (cells[i]) continue;
      cells[i] = aiTurn ? "O" : "X";
      scores.push(minimax(cells, !aiTurn));
      cells[i] = "";
    }
    return aiTurn ? Math.max(...scores) : Math.min(...scores);
  }

  function bestMove() {
    const options = [];
    for (let i = 0; i < 9; i += 1) {
      if (board[i]) continue;
      board[i] = "O";
      options.push({ index: i, score: minimax(board, false) });
      board[i] = "";
    }
    if (!options.length) return -1;
    if (Math.random() < 0.18) return options[Math.floor(Math.random() * options.length)].index;
    const max = Math.max(...options.map((option) => option.score));
    const top = options.filter((option) => option.score === max);
    return top[Math.floor(Math.random() * top.length)].index;
  }

  function paint() {
    buttons.forEach((button, index) => {
      const mark = board[index];
      button.textContent = mark;
      button.classList.toggle("is-x", mark === "X");
      button.classList.toggle("is-o", mark === "O");
      button.disabled = Boolean(mark) || state !== "play" || lock;
    });
  }

  function reset() {
    clearTimeout(timer);
    board = new Array(9).fill("");
    lock = false;
    state = "play";
    api.setScore(wins);
    overlay.hide();
    paint();
  }

  function finish(result) {
    state = "done";
    if (result === "X") {
      wins += 1;
      streak += 1;
      api.setScore(wins);
      api.submit(streak);
      overlay.show({
        titleText: "You win",
        copyText: `Three in a row, and a streak of ${streak}. The house wants another game.`,
        action: "Play again",
        onAction: reset,
      });
    } else if (result === "O") {
      streak = 0;
      overlay.show({
        titleText: "House wins",
        copyText: "The machine found the line first. Your streak is back to zero.",
        action: "Try again",
        onAction: reset,
      });
    } else {
      overlay.show({
        titleText: "Draw",
        copyText: "Nobody lined up three. A draw keeps the streak where it was.",
        action: "Play again",
        onAction: reset,
      });
    }
  }

  function houseTurn() {
    if (state !== "play") return;
    const move = bestMove();
    if (move < 0) return;
    board[move] = "O";
    paint();
    const won = winner(board);
    if (won) finish(won);
    else if (isFull(board)) finish("draw");
    else {
      lock = false;
      paint();
    }
  }

  function play(index) {
    if (state !== "play" || lock || board[index]) return;
    board[index] = "X";
    paint();
    const won = winner(board);
    if (won) {
      finish(won);
      return;
    }
    if (isFull(board)) {
      finish("draw");
      return;
    }
    lock = true;
    paint();
    timer = setTimeout(houseTurn, 320);
  }

  boardEl.addEventListener("click", (event) => {
    const button = event.target.closest(".ttt__cell");
    if (!button) return;
    play(Number(button.dataset.index));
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
