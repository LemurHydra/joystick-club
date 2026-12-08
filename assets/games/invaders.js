import { COLORS, clamp, makeCanvas, makeOverlay, roundedRect } from "./shared.js";

const W = 600;
const H = 450;
const PLAYER_W = 40;
const PLAYER_H = 16;
const PLAYER_Y = H - 48;
const ALIEN_W = 28;
const ALIEN_H = 20;
const COLS = 7;
const ROWS = 4;
const SPACING_X = 54;
const SPACING_Y = 40;
const START_X = 92;
const START_Y = 46;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Invaders game board");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let aliens = [];
  let formation = { x: 0, y: 0, dir: 1 };
  let playerX = W / 2 - PLAYER_W / 2;
  let shots = [];
  let enemyShots = [];
  let score = 0;
  let lives = 3;
  let cooldown = 0;
  let enemyTimer = 0;
  let stepTimer = 0;
  let state = "idle";
  let raf = 0;
  let last = 0;
  const keys = { left: false, right: false, fire: false };

  function buildAliens() {
    aliens = [];
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        aliens.push({ col, row, alive: true });
      }
    }
    formation = { x: 0, y: 0, dir: 1 };
    stepTimer = 0;
  }

  function alienRect(alien) {
    return {
      x: START_X + formation.x + alien.col * SPACING_X,
      y: START_Y + formation.y + alien.row * SPACING_Y,
      w: ALIEN_W,
      h: ALIEN_H,
    };
  }

  function reset() {
    buildAliens();
    playerX = W / 2 - PLAYER_W / 2;
    shots = [];
    enemyShots = [];
    score = 0;
    lives = 3;
    cooldown = 0;
    enemyTimer = 0;
    api.setScore(0);
    overlay.hide();
    state = "playing";
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  function gameOver(won) {
    state = "over";
    cancelAnimationFrame(raf);
    if (won) api.submit(score);
    overlay.show({
      titleText: won ? "Formation cleared" : "Ship destroyed",
      copyText: won ? `Every alien down with ${lives} lives to spare. Score: ${score}.` : `Three hits and the ship is gone. Score: ${score}.`,
      action: won ? "Play again" : "Try again",
      onAction: reset,
    });
  }

  function fire() {
    if (state !== "playing" || cooldown > 0) return;
    cooldown = 240;
    shots.push({ x: playerX + PLAYER_W / 2 - 2, y: PLAYER_Y - 6, w: 4, h: 12 });
  }

  function stepFormation() {
    const alive = aliens.filter((alien) => alien.alive);
    if (!alive.length) {
      gameOver(true);
      return;
    }
    const left = Math.min(...alive.map((alien) => alienRect(alien).x));
    const right = Math.max(...alive.map((alien) => alienRect(alien).x + ALIEN_W));
    if ((formation.dir > 0 && right + 8 > W - 12) || (formation.dir < 0 && left - 8 < 12)) {
      formation.dir *= -1;
      formation.y += 16;
    } else {
      formation.x += formation.dir * 8;
    }
    if (alive.some((alien) => alienRect(alien).y + ALIEN_H >= PLAYER_Y)) gameOver(false);
  }

  function drawAlien(x, y, color) {
    ctx.fillStyle = color;
    roundedRect(ctx, x, y, ALIEN_W, ALIEN_H, 5);
    ctx.fill();
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(x + 7, y + 7, 4, 4);
    ctx.fillRect(x + ALIEN_W - 11, y + 7, 4, 4);
    ctx.fillRect(x + 9, y + 14, ALIEN_W - 18, 2);
  }

  function draw() {
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255,252,240,0.07)";
    for (let i = 0; i < 40; i += 1) {
      ctx.fillRect((i * 89) % W, (i * 53) % (H - 80), 2, 2);
    }

    aliens.forEach((alien) => {
      if (!alien.alive) return;
      const rect = alienRect(alien);
      drawAlien(rect.x, rect.y, alien.row % 2 === 0 ? COLORS.cream : COLORS.paper);
    });

    ctx.fillStyle = COLORS.cream;
    roundedRect(ctx, playerX, PLAYER_Y, PLAYER_W, PLAYER_H, 4);
    ctx.fill();
    ctx.fillRect(playerX + PLAYER_W / 2 - 2, PLAYER_Y - 6, 4, 8);

    ctx.fillStyle = COLORS.paper;
    shots.forEach((shot) => ctx.fillRect(shot.x, shot.y, shot.w, shot.h));
    ctx.fillStyle = COLORS.red;
    enemyShots.forEach((shot) => ctx.fillRect(shot.x, shot.y, shot.w, shot.h));

    ctx.fillStyle = "rgba(255,252,240,0.75)";
    ctx.font = '600 14px "Instrument Sans", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText(`Score ${score}`, 18, 26);
    ctx.textAlign = "right";
    ctx.fillText(`Lives ${lives}`, W - 18, 26);

    if (state === "playing") {
      ctx.fillStyle = "rgba(255,252,240,0.35)";
      ctx.font = '600 12px "Instrument Sans", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("Left / right to move · space to fire", W / 2, H - 12);
      ctx.textAlign = "left";
    }
  }

  function update(dt) {
    if (keys.left) playerX -= 4.6 * dt;
    if (keys.right) playerX += 4.6 * dt;
    playerX = clamp(playerX, 14, W - 14 - PLAYER_W);
    if (keys.fire) fire();

    cooldown = Math.max(0, cooldown - dt * 16.667);

    shots.forEach((shot) => {
      shot.y -= 8 * dt;
    });
    enemyShots.forEach((shot) => {
      shot.y += 3.4 * dt;
    });

    for (const shot of shots) {
      for (const alien of aliens) {
        if (!alien.alive) continue;
        const rect = alienRect(alien);
        if (
          shot.x < rect.x + rect.w &&
          shot.x + shot.w > rect.x &&
          shot.y < rect.y + rect.h &&
          shot.y + shot.h > rect.y
        ) {
          alien.alive = false;
          score += 10;
          api.setScore(score);
          shot.y = -40;
          break;
        }
      }
    }
    shots = shots.filter((shot) => shot.y + shot.h > 0);

    enemyShots = enemyShots.filter((shot) => shot.y < H);
    for (const shot of enemyShots) {
      if (
        shot.x < playerX + PLAYER_W &&
        shot.x + shot.w > playerX &&
        shot.y + shot.h > PLAYER_Y &&
        shot.y < PLAYER_Y + PLAYER_H
      ) {
        shot.y = H + 40;
        lives -= 1;
        if (lives <= 0) {
          gameOver(false);
          return;
        }
      }
    }

    const alive = aliens.filter((alien) => alien.alive);
    stepTimer += dt * 16.667;
    const pace = Math.max(130, 620 - (ROWS * COLS - alive.length) * 18);
    if (stepTimer >= pace) {
      stepTimer = 0;
      stepFormation();
      if (state !== "playing") return;
    }

    enemyTimer += dt * 16.667;
    if (enemyTimer > 900 && alive.length) {
      enemyTimer = 0;
      const shooter = alive[Math.floor(Math.random() * alive.length)];
      const rect = alienRect(shooter);
      enemyShots.push({ x: rect.x + rect.w / 2 - 2, y: rect.y + rect.h, w: 4, h: 10 });
    }
  }

  function loop(time) {
    if (state !== "playing") return;
    raf = requestAnimationFrame(loop);
    if (!last) last = time;
    const dt = clamp((time - last) / 16.667 || 1, 0.4, 2.2);
    last = time;
    update(dt);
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
      keys.fire = true;
      if (state !== "playing") reset();
    }
  }

  function onKeyUp(event) {
    if (event.key === "ArrowLeft" || event.key === "a") keys.left = false;
    if (event.key === "ArrowRight" || event.key === "d") keys.right = false;
    if (event.key === " " || event.code === "Space") keys.fire = false;
  }

  function onPointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * W;
    playerX = clamp(x - PLAYER_W / 2, 14, W - 14 - PLAYER_W);
  }

  function onPointerDown(event) {
    if (state !== "playing") {
      reset();
      return;
    }
    onPointerMove(event);
    fire();
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerdown", onPointerDown);

  buildAliens();
  draw();
  overlay.show({
    titleText: "Invaders",
    copyText: "Twenty-eight aliens are marching down. Move with the arrow keys, fire with space, and do not lose three lives.",
    action: "Start wave",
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
