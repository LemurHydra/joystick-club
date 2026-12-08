import { COLORS, clamp, makeCanvas, makeOverlay, roundedRect } from "./shared.js";

const W = 660;
const H = 480;
const PADDLE_W = 12;
const PADDLE_H = 86;
const BALL_R = 8;
const TARGET = 7;
const MARGIN = 26;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Night Pong court");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let playerY = H / 2 - PADDLE_H / 2;
  let cpuY = H / 2 - PADDLE_H / 2;
  let ball = { x: W / 2, y: H / 2, vx: 0, vy: 0, speed: 6 };
  let you = 0;
  let cpu = 0;
  let state = "idle";
  let raf = 0;
  let last = 0;
  const keys = { up: false, down: false };
  const cpuTarget = { y: H / 2 };

  function serve(towardPlayer) {
    ball = {
      x: W / 2,
      y: H / 2,
      vx: (towardPlayer ? -1 : 1) * 5.4,
      vy: (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 2),
      speed: 5.4,
    };
  }

  function reset() {
    you = 0;
    cpu = 0;
    playerY = H / 2 - PADDLE_H / 2;
    cpuY = H / 2 - PADDLE_H / 2;
    state = "play";
    api.setScore(0);
    overlay.hide();
    serve(Math.random() < 0.5);
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  function point(who) {
    if (who === "you") {
      you += 1;
      api.setScore(you);
    } else {
      cpu += 1;
    }
    if (you >= TARGET || cpu >= TARGET) {
      endMatch(you >= TARGET);
      return;
    }
    serve(who === "you");
  }

  function endMatch(won) {
    state = "over";
    cancelAnimationFrame(raf);
    let bestLine = "";
    if (won) {
      const wins = (api.getBest() || 0) + 1;
      api.submit(wins);
      bestLine = ` That is match win number ${wins} on this device.`;
    }
    overlay.show({
      titleText: won ? "House beaten" : "House wins",
      copyText: `Final score ${you} – ${cpu}.${bestLine}`,
      action: "Rematch",
      onAction: reset,
    });
  }

  function movePaddle(paddleY, target, speed) {
    const center = paddleY + PADDLE_H / 2;
    const diff = target - center;
    if (Math.abs(diff) < 4) return paddleY;
    return clamp(paddleY + clamp(diff, -speed, speed), MARGIN, H - MARGIN - PADDLE_H);
  }

  function draw() {
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "rgba(255,252,240,0.16)";
    ctx.setLineDash([10, 14]);
    ctx.beginPath();
    ctx.moveTo(W / 2, 0);
    ctx.lineTo(W / 2, H);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = COLORS.cream;
    roundedRect(ctx, MARGIN, playerY, PADDLE_W, PADDLE_H, 6);
    ctx.fill();

    ctx.fillStyle = COLORS.red;
    roundedRect(ctx, W - MARGIN - PADDLE_W, cpuY, PADDLE_W, PADDLE_H, 6);
    ctx.fill();

    ctx.fillStyle = COLORS.paper;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '400 56px "Anton", "Arial Narrow", sans-serif';
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,252,240,0.82)";
    ctx.fillText(String(you), W / 2 - 70, 78);
    ctx.fillStyle = "rgba(255,252,240,0.45)";
    ctx.fillText(String(cpu), W / 2 + 70, 78);

    ctx.font = '600 12px "Instrument Sans", sans-serif';
    ctx.fillStyle = "rgba(255,252,240,0.4)";
    ctx.textAlign = "left";
    ctx.fillText("YOU", MARGIN - 8, 26);
    ctx.textAlign = "right";
    ctx.fillText("HOUSE", W - MARGIN + 8, 26);
    ctx.textAlign = "left";
  }

  function step(dt) {
    if (keys.up) playerY -= 9 * dt;
    if (keys.down) playerY += 9 * dt;
    playerY = clamp(playerY, MARGIN, H - MARGIN - PADDLE_H);

    const tracking = ball.vx > 0;
    if (tracking) {
      cpuTarget.y += (ball.y + (Math.random() - 0.5) * 26 - cpuTarget.y) * 0.12 * dt;
    } else {
      cpuTarget.y += (H / 2 - cpuTarget.y) * 0.05 * dt;
    }
    cpuY = movePaddle(cpuY, cpuTarget.y, 4.4 * dt);

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    if (ball.y - BALL_R < 8) {
      ball.y = 8 + BALL_R;
      ball.vy = Math.abs(ball.vy);
    } else if (ball.y + BALL_R > H - 8) {
      ball.y = H - 8 - BALL_R;
      ball.vy = -Math.abs(ball.vy);
    }

    const paddleHit = (paddleYPos, xPos, direction) => {
      if (ball.x + BALL_R < xPos || ball.x - BALL_R > xPos + PADDLE_W) return false;
      if (ball.y + BALL_R < paddleYPos || ball.y - BALL_R > paddleYPos + PADDLE_H) return false;
      const offset = clamp((ball.y - (paddleYPos + PADDLE_H / 2)) / (PADDLE_H / 2), -1, 1);
      ball.speed = Math.min(12, ball.speed + 0.28);
      const angle = offset * (Math.PI / 3.2);
      ball.vx = direction * Math.cos(angle) * ball.speed;
      ball.vy = Math.sin(angle) * ball.speed;
      ball.x = direction > 0 ? xPos + PADDLE_W + BALL_R + 1 : xPos - BALL_R - 1;
      return true;
    };

    if (ball.vx < 0) paddleHit(playerY, MARGIN, 1);
    else paddleHit(cpuY, W - MARGIN - PADDLE_W, -1);

    if (ball.x < -20) point("cpu");
    else if (ball.x > W + 20) point("you");
  }

  function loop(time) {
    if (state !== "play") return;
    raf = requestAnimationFrame(loop);
    if (!last) last = time;
    const dt = clamp((time - last) / 16.667 || 1, 0.4, 2.4);
    last = time;
    step(dt);
    draw();
  }

  function onKeyDown(event) {
    if (event.key === "ArrowUp" || event.key === "w") {
      keys.up = true;
      event.preventDefault();
    } else if (event.key === "ArrowDown" || event.key === "s") {
      keys.down = true;
      event.preventDefault();
    } else if (event.key === " " || event.code === "Space") {
      event.preventDefault();
      if (state !== "play") reset();
    }
  }

  function onKeyUp(event) {
    if (event.key === "ArrowUp" || event.key === "w") keys.up = false;
    if (event.key === "ArrowDown" || event.key === "s") keys.down = false;
  }

  function onPointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    const y = ((event.clientY - rect.top) / rect.height) * H;
    playerY = clamp(y - PADDLE_H / 2, MARGIN, H - MARGIN - PADDLE_H);
  }

  function onPointerDown(event) {
    if (state !== "play") reset();
    onPointerMove(event);
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerdown", onPointerDown);

  draw();
  overlay.show({
    titleText: "Night Pong",
    copyText: "First to seven points. Move with the mouse or the arrow keys — the house paddle does not get tired.",
    action: "Start match",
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
