import { COLORS, clamp, makeCanvas, makeOverlay, roundedRect } from "./shared.js";

const W = 660;
const H = 480;
const PADDLE_W = 104;
const PADDLE_H = 13;
const BALL_R = 7;
const COLS = 8;
const ROWS = 5;
const GAP = 8;
const SIDE = 26;
const TOP = 62;
const BRICK_H = 22;
const BRICK_W = (W - SIDE * 2 - GAP * (COLS - 1)) / COLS;
const ROW_COLORS = [COLORS.red, "#de7b3c", COLORS.paper, COLORS.blue, COLORS.cream];

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Brick Shift game board");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let bricks = [];
  let paddleX = (W - PADDLE_W) / 2;
  let ball = { x: W / 2, y: H - 60, vx: 0, vy: 0 };
  let attached = true;
  let score = 0;
  let lives = 3;
  let state = "idle";
  let raf = 0;
  const keys = { left: false, right: false };

  function buildBricks() {
    bricks = [];
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        bricks.push({
          x: SIDE + col * (BRICK_W + GAP),
          y: TOP + row * (BRICK_H + GAP),
          alive: true,
          color: ROW_COLORS[row % ROW_COLORS.length],
        });
      }
    }
  }

  function resetBall() {
    attached = true;
    ball = { x: paddleX + PADDLE_W / 2, y: H - 44, vx: 0, vy: 0 };
  }

  function launch() {
    if (!attached || state !== "play") return;
    attached = false;
    const angle = (-60 + Math.random() * 40) * (Math.PI / 180);
    const speed = 6.2;
    ball.vx = Math.sin(angle) * speed * (Math.random() < 0.5 ? -1 : 1);
    ball.vy = -Math.abs(Math.cos(angle) * speed);
  }

  function reset() {
    buildBricks();
    paddleX = (W - PADDLE_W) / 2;
    score = 0;
    lives = 3;
    state = "play";
    resetBall();
    api.setScore(0);
    overlay.hide();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  function gameOver(won) {
    state = won ? "won" : "over";
    cancelAnimationFrame(raf);
    if (won) api.submit(score);
    overlay.show({
      titleText: won ? "Wall cleared" : "Out of balls",
      copyText: won ? `Every brick gone with ${lives} ball${lives === 1 ? "" : "s"} to spare. Score: ${score}.` : `The ball hit the floor three times. Score: ${score}.`,
      action: won ? "Play again" : "Try again",
      onAction: reset,
    });
  }

  function draw() {
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255,252,240,0.05)";
    for (let i = 0; i < 24; i += 1) {
      ctx.fillRect((i * 97) % W, (i * 151) % H, 2, 2);
    }

    for (const brick of bricks) {
      if (!brick.alive) continue;
      ctx.fillStyle = brick.color;
      roundedRect(ctx, brick.x, brick.y, BRICK_W, BRICK_H, 3);
      ctx.fill();
      ctx.fillStyle = "rgba(20,17,14,0.18)";
      ctx.fillRect(brick.x + 4, brick.y + BRICK_H - 5, BRICK_W - 8, 2);
    }

    ctx.fillStyle = COLORS.cream;
    roundedRect(ctx, paddleX, H - 30, PADDLE_W, PADDLE_H, 6);
    ctx.fill();

    ctx.fillStyle = COLORS.paper;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255,252,240,0.75)";
    ctx.font = '600 15px "Instrument Sans", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText(`Score ${score}`, 24, 34);
    ctx.textAlign = "right";
    ctx.fillText("Balls", W - 24 - lives * 20, 34);
    for (let i = 0; i < lives; i += 1) {
      ctx.fillStyle = COLORS.paper;
      roundedRect(ctx, W - 24 - (i + 1) * 16 + 4, 22, 10, 10, 3);
      ctx.fill();
    }
    ctx.textAlign = "left";

    if (attached && state === "play") {
      ctx.fillStyle = "rgba(255,252,240,0.55)";
      ctx.font = '600 14px "Instrument Sans", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("Click or press space to serve", W / 2, H - 70);
      ctx.textAlign = "left";
    }
  }

  function hitBrick() {
    for (const brick of bricks) {
      if (!brick.alive) continue;
      if (
        ball.x + BALL_R > brick.x &&
        ball.x - BALL_R < brick.x + BRICK_W &&
        ball.y + BALL_R > brick.y &&
        ball.y - BALL_R < brick.y + BRICK_H
      ) {
        brick.alive = false;
        score += 10;
        api.setScore(score);
        const overlapX = Math.min(ball.x + BALL_R - brick.x, brick.x + BRICK_W - ball.x + BALL_R);
        const overlapY = Math.min(ball.y + BALL_R - brick.y, brick.y + BRICK_H - ball.y + BALL_R);
        if (overlapX < overlapY) ball.vx *= -1;
        else ball.vy *= -1;
        if (bricks.every((item) => !item.alive)) gameOver(true);
        return;
      }
    }
  }

  function update() {
    if (keys.left) paddleX -= 7.5;
    if (keys.right) paddleX += 7.5;
    paddleX = clamp(paddleX, 10, W - PADDLE_W - 10);

    if (attached) {
      ball.x = paddleX + PADDLE_W / 2;
      ball.y = H - 44;
      return;
    }

    ball.x += ball.vx;
    ball.y += ball.vy;

    if (ball.x - BALL_R < 6) {
      ball.x = 6 + BALL_R;
      ball.vx = Math.abs(ball.vx);
    } else if (ball.x + BALL_R > W - 6) {
      ball.x = W - 6 - BALL_R;
      ball.vx = -Math.abs(ball.vx);
    }
    if (ball.y - BALL_R < 6) {
      ball.y = 6 + BALL_R;
      ball.vy = Math.abs(ball.vy);
    }

    hitBrick();
    if (state !== "play") return;

    const paddleY = H - 30;
    if (
      ball.vy > 0 &&
      ball.y + BALL_R > paddleY &&
      ball.y - BALL_R < paddleY + PADDLE_H &&
      ball.x > paddleX - BALL_R &&
      ball.x < paddleX + PADDLE_W + BALL_R
    ) {
      const offset = (ball.x - (paddleX + PADDLE_W / 2)) / (PADDLE_W / 2);
      const speed = clamp(Math.hypot(ball.vx, ball.vy) * 1.02, 6, 12);
      const angle = clamp(offset, -1, 1) * (Math.PI / 3);
      ball.vx = Math.sin(angle) * speed;
      ball.vy = -Math.cos(angle) * speed;
      ball.y = paddleY - BALL_R;
    }

    if (ball.y - BALL_R > H) {
      lives -= 1;
      if (lives <= 0) {
        gameOver(false);
        return;
      }
      resetBall();
    }
  }

  function loop() {
    if (state !== "play") return;
    raf = requestAnimationFrame(loop);
    update();
    draw();
  }

  function onKeyDown(event) {
    if (event.key === "ArrowLeft" || event.key === "a") {
      keys.left = true;
      event.preventDefault();
    } else if (event.key === "ArrowRight" || event.key === "d") {
      keys.right = true;
      event.preventDefault();
    } else if (event.key === " " || event.code === "Space") {
      event.preventDefault();
      if (state !== "play") reset();
      else launch();
    }
  }

  function onKeyUp(event) {
    if (event.key === "ArrowLeft" || event.key === "a") keys.left = false;
    if (event.key === "ArrowRight" || event.key === "d") keys.right = false;
  }

  function onPointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * W;
    paddleX = clamp(x - PADDLE_W / 2, 10, W - PADDLE_W - 10);
  }

  function onPointerDown(event) {
    if (event.button !== 0) return;
    onPointerMove(event);
    if (state !== "play") reset();
    else launch();
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerdown", onPointerDown);

  buildBricks();
  draw();
  overlay.show({
    titleText: "Brick Shift",
    copyText: "Five rows of bricks, three balls. Move the paddle with the mouse or arrow keys.",
    action: "Start game",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      state = "idle";
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onPointerDown);
      root.innerHTML = "";
    },
  };
}
