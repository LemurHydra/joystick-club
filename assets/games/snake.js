import { COLORS, clamp, makeCanvas, makeOverlay, roundedRect } from "./shared.js";

const CELL = 30;
const COLS = 20;
const ROWS = 15;
const START_MS = 145;
const MIN_MS = 72;

export function create(root, api) {
  const canvas = makeCanvas(root, COLS * CELL, ROWS * CELL, "Worm Run board");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  const KEYS = {
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    w: { x: 0, y: -1 },
    s: { x: 0, y: 1 },
    a: { x: -1, y: 0 },
    d: { x: 1, y: 0 },
  };

  let snake = [];
  let dir = { x: 1, y: 0 };
  let queued = [];
  let food = { x: 0, y: 0 };
  let score = 0;
  let stepMs = START_MS;
  let acc = 0;
  let last = 0;
  let raf = 0;
  let state = "idle";
  let pointerStart = null;

  function spawnFood() {
    const free = [];
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        if (!snake.some((part) => part.x === x && part.y === y)) free.push({ x, y });
      }
    }
    food = free[Math.floor(Math.random() * free.length)] || { x: 0, y: 0 };
  }

  function reset() {
    snake = [
      { x: 9, y: 7 },
      { x: 8, y: 7 },
      { x: 7, y: 7 },
    ];
    dir = { x: 1, y: 0 };
    queued = [];
    score = 0;
    stepMs = START_MS;
    acc = 0;
    api.setScore(0);
    spawnFood();
    draw();
  }

  function draw() {
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "rgba(255,252,240,0.055)";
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

    const pulse = 0.75 + Math.sin(performance.now() / 260) * 0.25;
    ctx.fillStyle = COLORS.red;
    ctx.beginPath();
    ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, (CELL / 2 - 5) * pulse + 2, 0, Math.PI * 2);
    ctx.fill();

    snake.forEach((part, index) => {
      const head = index === 0;
      ctx.fillStyle = head ? COLORS.blue : COLORS.cream;
      roundedRect(ctx, part.x * CELL + 2, part.y * CELL + 2, CELL - 4, CELL - 4, head ? 8 : 5);
      ctx.fill();
      if (head) {
        ctx.fillStyle = COLORS.cream;
        const eye = 3;
        ctx.fillRect(part.x * CELL + 10, part.y * CELL + 11, eye, eye);
        ctx.fillRect(part.x * CELL + 18, part.y * CELL + 11, eye, eye);
      }
    });
  }

  function gameOver() {
    state = "over";
    cancelAnimationFrame(raf);
    api.submit(score);
    overlay.show({
      titleText: "Tail bit",
      copyText: `You ate ${score} dot${score === 1 ? "" : "s"} and grew to ${snake.length} segments.`,
      action: "Run again",
      onAction: start,
    });
  }

  function step() {
    if (queued.length) {
      const next = queued.shift();
      if (next.x !== -dir.x || next.y !== -dir.y) dir = next;
    }
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    const hitWall = head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS;
    const hitBody = snake.some((part, index) => index < snake.length - 1 && part.x === head.x && part.y === head.y);
    if (hitWall || hitBody) {
      gameOver();
      return;
    }
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      score += 1;
      api.setScore(score);
      stepMs = Math.max(MIN_MS, START_MS - score * 4);
      spawnFood();
    } else {
      snake.pop();
    }
    draw();
  }

  function loop(time) {
    if (state !== "running") return;
    raf = requestAnimationFrame(loop);
    if (!last) last = time;
    acc += time - last;
    last = time;
    let guard = 0;
    while (acc >= stepMs && guard < 5) {
      acc -= stepMs;
      guard += 1;
      step();
      if (state !== "running") return;
    }
    draw();
  }

  function start() {
    overlay.hide();
    reset();
    state = "running";
    last = 0;
    acc = 0;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  function queueDir(next) {
    if (!next) return;
    const lastDir = queued.length ? queued[queued.length - 1] : dir;
    if (next.x === -lastDir.x && next.y === -lastDir.y) return;
    if (next.x === lastDir.x && next.y === lastDir.y) return;
    if (queued.length < 3) queued.push(next);
  }

  function onKey(event) {
    if (event.key === " " || event.code === "Space") {
      event.preventDefault();
      if (state !== "running") start();
      return;
    }
    const next = KEYS[event.key];
    if (!next) return;
    event.preventDefault();
    queueDir(next);
  }

  function onPointerDown(event) {
    pointerStart = { x: event.clientX, y: event.clientY };
  }

  function onPointerUp(event) {
    if (!pointerStart) return;
    const dx = event.clientX - pointerStart.x;
    const dy = event.clientY - pointerStart.y;
    pointerStart = null;
    if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
    if (Math.abs(dx) > Math.abs(dy)) queueDir({ x: Math.sign(dx), y: 0 });
    else queueDir({ x: 0, y: Math.sign(dy) });
  }

  window.addEventListener("keydown", onKey);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);

  reset();
  overlay.show({
    titleText: "Worm Run",
    copyText: "Eat the dot, grow longer, and keep off the walls and your own tail.",
    action: "Start run",
    onAction: start,
  });

  return {
    restart() {
      start();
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
