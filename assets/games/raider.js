import { makeCanvas, makeOverlay, clamp, rand } from "./shared.js";

const W = 360;
const H = 440;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "rai";
  root.append(wrap);

  const canvas = makeCanvas(wrap, W, H, "Star Raider: hold the line against diving ships");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let ship = { x: W / 2 };
  let enemies = [];
  let bullets = [];
  let enemyShots = [];
  let kills = 0;
  let lives = 3;
  let playing = false;
  let raf = 0;
  let last = 0;
  let spawn = 900;
  let fireTimer = 0;
  let shake = 0;
  const keys = new Set();

  function reset() {
    ship = { x: W / 2 };
    enemies = [];
    bullets = [];
    enemyShots = [];
    kills = 0;
    lives = 3;
    spawn = 700;
    fireTimer = 0;
    shake = 0;
    api.setScore(0);
  }

  function start() {
    reset();
    playing = true;
    overlay.hide();
  }

  function end(titleText, copyText) {
    playing = false;
    api.submit(kills);
    overlay.show({ titleText, copyText, action: "Fly again", onAction: start });
  }

  function fire() {
    if (!playing || fireTimer > 0) return;
    fireTimer = 160;
    bullets.push({ x: ship.x, y: H - 46, vy: -430 });
  }

  function hitShip() {
    lives -= 1;
    shake = 240;
    if (lives <= 0) end("Ship down", `${kills} ship${kills === 1 ? "" : "s"} raided before the third loss.`);
  }

  function draw() {
    const offset = shake > 0 ? rand(-3, 3) : 0;
    ctx.save();
    ctx.translate(offset, offset);
    ctx.fillStyle = "#06060f";
    ctx.fillRect(-4, -4, W + 8, H + 8);
    ctx.fillStyle = "rgba(255,252,240,0.28)";
    for (let i = 0; i < 40; i += 1) {
      const y = (i * 53 + (last / 26) % H) % H;
      ctx.fillRect((i * 97) % W, y, 1.5, 1.5);
    }

    for (const enemy of enemies) {
      const wobble = Math.sin(last / 260 + enemy.phase) * 8;
      ctx.fillStyle = enemy.dive ? "#d93a2b" : "#8a5cf6";
      ctx.beginPath();
      ctx.moveTo(enemy.x + wobble, enemy.y + 12);
      ctx.lineTo(enemy.x + wobble + 12, enemy.y);
      ctx.lineTo(enemy.x + wobble + 6, enemy.y + 20);
      ctx.lineTo(enemy.x + wobble - 6, enemy.y + 20);
      ctx.lineTo(enemy.x + wobble - 12, enemy.y);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = "#efc144";
    for (const bullet of bullets) ctx.fillRect(bullet.x - 2, bullet.y - 10, 4, 12);
    ctx.fillStyle = "#ff8a7a";
    for (const shot of enemyShots) ctx.fillRect(shot.x - 2, shot.y, 4, 9);

    ctx.fillStyle = "#8fc6ff";
    ctx.beginPath();
    ctx.moveTo(ship.x, H - 58);
    ctx.lineTo(ship.x + 14, H - 34);
    ctx.lineTo(ship.x + 5, H - 34);
    ctx.lineTo(ship.x + 5, H - 28);
    ctx.lineTo(ship.x - 5, H - 28);
    ctx.lineTo(ship.x - 5, H - 34);
    ctx.lineTo(ship.x - 14, H - 34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#2036de";
    ctx.fillRect(ship.x - 3, H - 30, 6, 6 + Math.abs(Math.sin(last / 90)) * 8);

    ctx.fillStyle = "rgba(255,252,240,0.8)";
    ctx.font = "12px monospace";
    ctx.fillText(`LIVES ${"●".repeat(Math.max(lives, 0))}`, 8, H - 8);
    ctx.fillText(`KILLS ${kills}`, W - 78, H - 8);
    ctx.restore();
  }

  function step(now) {
    const dt = Math.min(now - (last || now), 48);
    last = now;

    if (playing) {
      if (shake > 0) shake -= dt;
      if (fireTimer > 0) fireTimer -= dt;

      const speed = 260;
      if (keys.has("left")) ship.x -= (speed * dt) / 1000;
      if (keys.has("right")) ship.x += (speed * dt) / 1000;
      ship.x = clamp(ship.x, 16, W - 16);

      spawn -= dt;
      if (spawn <= 0) {
        spawn = Math.max(430, 1050 - kills * 22);
        const group = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < group; i += 1) {
          enemies.push({
            x: rand(30, W - 30),
            y: -30 - i * 46,
            vy: rand(42, 78) + kills * 1.4,
            phase: rand(0, 6.2),
            dive: Math.random() > 0.72,
          });
        }
      }

      for (const enemy of enemies) {
        enemy.y += ((enemy.dive ? enemy.vy * 2.1 : enemy.vy) * dt) / 1000;
        if (enemy.dive && enemy.y > 40 && Math.random() < 0.012) {
          enemyShots.push({ x: enemy.x, y: enemy.y + 18, vy: 210 });
        }
      }
      for (const bullet of bullets) bullet.y += (bullet.vy * dt) / 1000;
      for (const shot of enemyShots) shot.y += (shot.vy * dt) / 1000;

      for (const bullet of bullets) {
        for (const enemy of enemies) {
          if (enemy.dead) continue;
          if (Math.abs(bullet.x - enemy.x) < 14 && Math.abs(bullet.y - enemy.y) < 18) {
            enemy.dead = true;
            bullet.y = -99;
            kills += 1;
            api.setScore(kills);
            break;
          }
        }
      }

      bullets = bullets.filter((bullet) => bullet.y > -20);
      enemies = enemies.filter((enemy) => !enemy.dead);

      for (const enemy of enemies) {
        if (enemy.y > H - 40) {
          enemy.dead = true;
          hitShip();
        } else if (Math.abs(enemy.x - ship.x) < 18 && enemy.y > H - 70) {
          enemy.dead = true;
          hitShip();
        }
      }
      enemies = enemies.filter((enemy) => !enemy.dead);

      for (const shot of enemyShots) {
        if (Math.abs(shot.x - ship.x) < 14 && shot.y > H - 62) {
          shot.y = H + 40;
          hitShip();
        }
      }
      enemyShots = enemyShots.filter((shot) => shot.y < H + 20);
    }

    draw();
    raf = requestAnimationFrame(step);
  }

  function move(event) {
    if (!playing) return;
    const rect = canvas.getBoundingClientRect();
    ship.x = clamp(((event.clientX - rect.left) / rect.width) * W, 16, W - 16);
  }

  const keyMap = { ArrowLeft: "left", ArrowRight: "right", KeyA: "left", KeyD: "right" };
  const onKeyDown = (event) => {
    if (event.key === " " || event.code === "Space") {
      if (playing) event.preventDefault();
      fire();
      return;
    }
    const dir = keyMap[event.key] || keyMap[event.code];
    if (!dir) return;
    if (playing) event.preventDefault();
    keys.add(dir);
  };
  const onKeyUp = (event) => {
    const dir = keyMap[event.key] || keyMap[event.code];
    if (dir) keys.delete(dir);
  };
  const onPointer = (event) => {
    event.preventDefault();
    move(event);
    fire();
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("pointerdown", onPointer);

  reset();
  raf = requestAnimationFrame(step);

  overlay.show({
    titleText: "Star Raider",
    copyText: "Diving ships come in groups from the top. Keep the ship moving with the arrows or the pointer and fire with space or a click. Anything that reaches the bottom costs a life.",
    action: "Launch",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("pointerdown", onPointer);
      keys.clear();
      root.innerHTML = "";
    },
  };
}
