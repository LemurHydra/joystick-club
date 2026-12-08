import { COLORS, clamp, makeCanvas, makeOverlay, roundedRect } from "./shared.js";

const W = 420;
const H = 560;
const GROUND = 46;
const BIRD_X = 108;
const BIRD_R = 11;
const GRAVITY = 0.5;
const FLAP = -7.8;
const PIPE_W = 62;
const GAP = 152;
const SPEED = 2.7;
const SPACING = 205;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Cave Flap game board");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let bird = { x: BIRD_X, y: H / 2, vy: 0 };
  let pipes = [];
  let score = 0;
  let state = "idle";
  let raf = 0;
  let last = 0;

  function reset() {
    bird = { x: BIRD_X, y: H / 2 - 40, vy: 0 };
    pipes = [
      { x: W + 40, gapY: 150 + Math.random() * 160, passed: false },
      { x: W + 40 + SPACING, gapY: 150 + Math.random() * 160, passed: false },
    ];
    score = 0;
    state = "playing";
    api.setScore(0);
    overlay.hide();
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  function gameOver() {
    state = "over";
    cancelAnimationFrame(raf);
    api.submit(score);
    overlay.show({
      titleText: "Cave wall",
      copyText: `You cleared ${score} wall${score === 1 ? "" : "s"}. Tap again and try to beat it.`,
      action: "Flap again",
      onAction: reset,
    });
    draw();
  }

  function flap() {
    if (state !== "playing") {
      reset();
      return;
    }
    bird.vy = FLAP;
  }

  function drawBird() {
    ctx.fillStyle = COLORS.paper;
    ctx.beginPath();
    ctx.arc(bird.x, bird.y, BIRD_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.ink;
    ctx.beginPath();
    ctx.arc(bird.x + 5, bird.y - 3, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.red;
    ctx.beginPath();
    ctx.moveTo(bird.x + BIRD_R - 2, bird.y + 1);
    ctx.lineTo(bird.x + BIRD_R + 7, bird.y + 4);
    ctx.lineTo(bird.x + BIRD_R - 2, bird.y + 6);
    ctx.closePath();
    ctx.fill();
  }

  function draw() {
    ctx.fillStyle = "#12100d";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255,252,240,0.08)";
    for (let i = 0; i < 22; i += 1) {
      ctx.fillRect((i * 71) % W, (i * 43) % (H - GROUND), 2, 2);
    }

    for (const pipe of pipes) {
      ctx.fillStyle = COLORS.blue;
      roundedRect(ctx, pipe.x, 0, PIPE_W, pipe.gapY, 4);
      ctx.fill();
      roundedRect(ctx, pipe.x, pipe.gapY + GAP, PIPE_W, H - GROUND - pipe.gapY - GAP, 4);
      ctx.fill();
      ctx.fillStyle = "rgba(255,252,240,0.16)";
      ctx.fillRect(pipe.x + 6, 0, 5, pipe.gapY);
      ctx.fillRect(pipe.x + 6, pipe.gapY + GAP, 5, H - GROUND - pipe.gapY - GAP);
    }

    ctx.fillStyle = COLORS.paper;
    ctx.fillRect(0, H - GROUND, W, GROUND);
    ctx.fillStyle = "rgba(20,17,14,0.25)";
    for (let x = 0; x < W; x += 18) ctx.fillRect(x, H - GROUND, 9, GROUND);

    drawBird();

    ctx.fillStyle = "rgba(255,252,240,0.9)";
    ctx.font = '400 44px "Anton", "Arial Narrow", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(String(score), W / 2, 64);
    ctx.textAlign = "left";
  }

  function step() {
    bird.vy = Math.min(12, bird.vy + GRAVITY);
    bird.y += bird.vy;

    if (bird.y - BIRD_R < 0) {
      bird.y = BIRD_R;
      bird.vy = 0;
    }

    for (const pipe of pipes) {
      pipe.x -= SPEED;
      if (!pipe.passed && pipe.x + PIPE_W < bird.x - BIRD_R) {
        pipe.passed = true;
        score += 1;
        api.setScore(score);
      }
    }
    if (pipes.length && pipes[0].x + PIPE_W < -20) pipes.shift();
    const lastPipe = pipes[pipes.length - 1];
    if (!lastPipe || lastPipe.x < W - SPACING) {
      pipes.push({ x: Math.max(W + 20, (lastPipe ? lastPipe.x : W) + SPACING), gapY: 130 + Math.random() * 190, passed: false });
    }

    for (const pipe of pipes) {
      const inX = bird.x + BIRD_R > pipe.x && bird.x - BIRD_R < pipe.x + PIPE_W;
      if (!inX) continue;
      if (bird.y - BIRD_R < pipe.gapY || bird.y + BIRD_R > pipe.gapY + GAP) {
        gameOver();
        return;
      }
    }

    if (bird.y + BIRD_R > H - GROUND) {
      bird.y = H - GROUND - BIRD_R;
      gameOver();
      return;
    }
  }

  function loop(time) {
    if (state !== "playing") return;
    raf = requestAnimationFrame(loop);
    if (!last) last = time;
    const dt = clamp((time - last) / 16.667 || 1, 0.5, 2);
    last = time;
    for (let i = 0; i < Math.round(dt); i += 1) {
      step();
      if (state !== "playing") return;
    }
    draw();
  }

  function onKey(event) {
    if (event.key === " " || event.code === "Space" || event.key === "ArrowUp") {
      event.preventDefault();
      flap();
    }
  }

  function onPointer(event) {
    event.preventDefault();
    flap();
  }

  window.addEventListener("keydown", onKey);
  canvas.addEventListener("pointerdown", onPointer);

  draw();
  overlay.show({
    titleText: "Cave Flap",
    copyText: "Press space or tap to flap. Gravity is always on. Thread the gaps and keep going.",
    action: "Start flying",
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
      canvas.removeEventListener("pointerdown", onPointer);
      root.innerHTML = "";
    },
  };
}
