import { COLORS, clamp, makeCanvas, makeOverlay, roundedRect } from "./shared.js";

const COLS = 10;
const ROWS = 20;
const CELL = 30;

const SHAPES = {
  I: { cells: [[1, 1, 1, 1]], color: COLORS.cream },
  O: { cells: [[1, 1], [1, 1]], color: COLORS.paper },
  T: { cells: [[0, 1, 0], [1, 1, 1]], color: "#8a5cf6" },
  S: { cells: [[0, 1, 1], [1, 1, 0]], color: "#3f9b58" },
  Z: { cells: [[1, 1, 0], [0, 1, 1]], color: COLORS.red },
  J: { cells: [[1, 0, 0], [1, 1, 1]], color: COLORS.blue },
  L: { cells: [[0, 0, 1], [1, 1, 1]], color: "#de7b3c" },
};
const KEYS = Object.keys(SHAPES);
const LINE_SCORE = [0, 100, 300, 500, 800];

export function create(root, api) {
  const canvas = makeCanvas(root, COLS * CELL, ROWS * CELL, "Falling Blocks board");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let board = [];
  let piece = null;
  let score = 0;
  let lines = 0;
  let dropMs = 620;
  let acc = 0;
  let last = 0;
  let raf = 0;
  let state = "idle";
  let touchStart = null;

  function emptyBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(""));
  }

  function shapeCells(name) {
    return SHAPES[name].cells.map((row) => row.slice());
  }

  function rotate(cells) {
    return cells[0].map((_, index) => cells.map((row) => row[index]).reverse());
  }

  function collides(cells, x, y) {
    for (let ry = 0; ry < cells.length; ry += 1) {
      for (let rx = 0; rx < cells[ry].length; rx += 1) {
        if (!cells[ry][rx]) continue;
        const bx = x + rx;
        const by = y + ry;
        if (bx < 0 || bx >= COLS || by >= ROWS) return true;
        if (by >= 0 && board[by][bx]) return true;
      }
    }
    return false;
  }

  function spawn() {
    const name = KEYS[Math.floor(Math.random() * KEYS.length)];
    const cells = shapeCells(name);
    piece = {
      cells,
      color: SHAPES[name].color,
      x: Math.floor((COLS - cells[0].length) / 2),
      y: 0,
    };
    if (collides(piece.cells, piece.x, piece.y)) {
      gameOver();
    }
  }

  function merge() {
    piece.cells.forEach((row, ry) => {
      row.forEach((value, rx) => {
        if (!value) return;
        const by = piece.y + ry;
        const bx = piece.x + rx;
        if (by >= 0) board[by][bx] = piece.color;
      });
    });
  }

  function clearLines() {
    let cleared = 0;
    for (let y = ROWS - 1; y >= 0; y -= 1) {
      if (board[y].every((cell) => cell)) {
        board.splice(y, 1);
        board.unshift(Array(COLS).fill(""));
        cleared += 1;
        y += 1;
      }
    }
    if (cleared) {
      lines += cleared;
      score += LINE_SCORE[cleared] || 0;
      api.setScore(score);
      dropMs = Math.max(110, 620 - Math.floor(lines / 4) * 55);
    }
  }

  function lock() {
    merge();
    clearLines();
    if (state === "playing") spawn();
  }

  function stepDown() {
    if (!piece) return;
    if (collides(piece.cells, piece.x, piece.y + 1)) lock();
    else piece.y += 1;
  }

  function drawCell(x, y, color) {
    ctx.fillStyle = color;
    roundedRect(ctx, x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2, 4);
    ctx.fill();
    ctx.fillStyle = "rgba(255,252,240,0.14)";
    ctx.fillRect(x * CELL + 4, y * CELL + 4, CELL - 8, 3);
  }

  function draw() {
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "rgba(255,252,240,0.06)";
    ctx.lineWidth = 1;
    for (let x = 1; x < COLS; x += 1) {
      ctx.beginPath();
      ctx.moveTo(x * CELL + 0.5, 0);
      ctx.lineTo(x * CELL + 0.5, canvas.height);
      ctx.stroke();
    }
    for (let y = 1; y < ROWS; y += 1) {
      ctx.beginPath();
      ctx.moveTo(0, y * CELL + 0.5);
      ctx.lineTo(canvas.width, y * CELL + 0.5);
      ctx.stroke();
    }

    board.forEach((row, y) => {
      row.forEach((cell, x) => {
        if (cell) drawCell(x, y, cell);
      });
    });

    if (piece) {
      piece.cells.forEach((row, ry) => {
        row.forEach((value, rx) => {
          if (!value) return;
          const y = piece.y + ry;
          if (y >= 0) drawCell(piece.x + rx, y, piece.color);
        });
      });
    }

    if (state === "over") {
      ctx.fillStyle = "rgba(10,8,7,0.55)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  function gameOver() {
    state = "over";
    cancelAnimationFrame(raf);
    api.submit(score);
    overlay.show({
      titleText: "Stack topped out",
      copyText: `You cleared ${lines} line${lines === 1 ? "" : "s"} for ${score} points.`,
      action: "Play again",
      onAction: reset,
    });
    draw();
  }

  function reset() {
    board = emptyBoard();
    score = 0;
    lines = 0;
    dropMs = 620;
    acc = 0;
    last = 0;
    state = "playing";
    api.setScore(0);
    overlay.hide();
    spawn();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  function loop(time) {
    if (state !== "playing") return;
    raf = requestAnimationFrame(loop);
    if (!last) last = time;
    const dt = Math.min(120, time - last);
    last = time;
    acc += dt;
    if (acc >= dropMs) {
      acc = 0;
      stepDown();
    }
    draw();
  }

  function move(dx) {
    if (!piece || state !== "playing") return;
    if (!collides(piece.cells, piece.x + dx, piece.y)) piece.x += dx;
  }

  function rotatePiece() {
    if (!piece || state !== "playing") return;
    const next = rotate(piece.cells);
    for (const kick of [0, -1, 1, -2, 2]) {
      if (!collides(next, piece.x + kick, piece.y)) {
        piece.cells = next;
        piece.x += kick;
        return;
      }
    }
  }

  function hardDrop() {
    if (!piece || state !== "playing") return;
    while (!collides(piece.cells, piece.x, piece.y + 1)) {
      piece.y += 1;
      score += 1;
    }
    api.setScore(score);
    lock();
  }

  function onKey(event) {
    if (state !== "playing") {
      if (event.key === " " || event.code === "Space") {
        event.preventDefault();
        reset();
      }
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "a") {
      event.preventDefault();
      move(-1);
    } else if (event.key === "ArrowRight" || event.key === "d") {
      event.preventDefault();
      move(1);
    } else if (event.key === "ArrowUp" || event.key === "w") {
      event.preventDefault();
      rotatePiece();
    } else if (event.key === "ArrowDown" || event.key === "s") {
      event.preventDefault();
      if (!collides(piece.cells, piece.x, piece.y + 1)) {
        piece.y += 1;
        score += 1;
        api.setScore(score);
      }
    } else if (event.key === " " || event.code === "Space") {
      event.preventDefault();
      hardDrop();
    }
  }

  function onPointerDown(event) {
    touchStart = { x: event.clientX, y: event.clientY };
  }

  function onPointerUp(event) {
    if (!touchStart) return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) < 16 && Math.abs(dy) < 16) {
      rotatePiece();
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 1 : -1);
    else if (dy > 0) hardDrop();
  }

  window.addEventListener("keydown", onKey);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);

  board = emptyBoard();
  spawn();
  state = "idle";
  piece = null;
  draw();
  overlay.show({
    titleText: "Falling Blocks",
    copyText: "Fill a row to clear it. Arrows move and turn, space drops. Speed climbs as lines pile up.",
    action: "Start stacking",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      state = "idle";
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointerup", onPointerUp);
      root.innerHTML = "";
    },
  };
}
