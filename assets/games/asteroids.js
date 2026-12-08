import { makeCanvas, makeOverlay, makeTouchPad, COLORS, rand } from "./shared.js";

const W = 520;
const H = 420;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Asteroids field with your ship at the centre");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  const keys = new Set();
  let ship;
  let rocks = [];
  let bullets = [];
  let score = 0;
  let lives = 3;
  let wave = 1;
  let running = false;
  let raf = 0;
  let last = 0;
  let cooldown = 0;

  function makeRock(x, y, size) {
    const speed = rand(0.4, 1.1) + size * 0.08;
    const angle = rand(0, Math.PI * 2);
    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size,
      radius: size * 13,
      spin: rand(-0.03, 0.03),
      rot: rand(0, Math.PI * 2),
    };
  }

  function spawnWave() {
    const count = 3 + wave;
    for (let i = 0; i < count; i += 1) {
      let x = rand(0, W);
      let y = rand(0, H);
      if (Math.hypot(x - W / 2, y - H / 2) < 110) {
        x = (x + 200) % W;
        y = (y + 160) % H;
      }
      rocks.push(makeRock(x, y, 3));
    }
  }

  function resetShip() {
    ship = { x: W / 2, y: H / 2, vx: 0, vy: 0, angle: -Math.PI / 2, invuln: 90 };
  }

  function reset() {
    rocks = [];
    bullets = [];
    score = 0;
    lives = 3;
    wave = 1;
    resetShip();
    spawnWave();
    running = true;
    api.setScore(0);
    overlay.hide();
  }

  function shoot() {
    if (cooldown > 0 || !running) return;
    cooldown = 9;
    bullets.push({
      x: ship.x + Math.cos(ship.angle) * 14,
      y: ship.y + Math.sin(ship.angle) * 14,
      vx: Math.cos(ship.angle) * 6.2 + ship.vx * 0.35,
      vy: Math.sin(ship.angle) * 6.2 + ship.vy * 0.35,
      life: 62,
    });
  }

  function wrap(entity) {
    if (entity.x < 0) entity.x += W;
    if (entity.x > W) entity.x -= W;
    if (entity.y < 0) entity.y += H;
    if (entity.y > H) entity.y -= H;
  }

  function hitRock(rock) {
    if (rock.size > 1) {
      for (let i = 0; i < 2; i += 1) {
        const child = makeRock(rock.x, rock.y, rock.size - 1);
        child.vx += rand(-0.4, 0.4);
        child.vy += rand(-0.4, 0.4);
        rocks.push(child);
      }
    }
    score += rock.size === 3 ? 20 : rock.size === 2 ? 50 : 100;
    api.setScore(score);
  }

  function crash() {
    lives -= 1;
    if (lives <= 0) {
      running = false;
      api.submit(score);
      overlay.show({
        titleText: "Field wins",
        copyText: `Score ${score}. Wave ${wave}. The rocks never run out.`,
        action: "Fly again",
        onAction: reset,
      });
      return;
    }
    resetShip();
  }

  function update(dt) {
    if (!running) return;
    const scale = dt / 16.7;
    if (cooldown > 0) cooldown -= scale;

    if (keys.has("left")) ship.angle -= 0.07 * scale;
    if (keys.has("right")) ship.angle += 0.07 * scale;
    if (keys.has("thrust")) {
      ship.vx += Math.cos(ship.angle) * 0.1 * scale;
      ship.vy += Math.sin(ship.angle) * 0.1 * scale;
    }
    ship.vx *= 0.992;
    ship.vy *= 0.992;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 4.4) {
      ship.vx = (ship.vx / speed) * 4.4;
      ship.vy = (ship.vy / speed) * 4.4;
    }
    ship.x += ship.vx * scale;
    ship.y += ship.vy * scale;
    wrap(ship);
    if (ship.invuln > 0) ship.invuln -= scale;

    for (const bullet of bullets) {
      bullet.x += bullet.vx * scale;
      bullet.y += bullet.vy * scale;
      bullet.life -= scale;
      wrap(bullet);
    }

    for (const rock of rocks) {
      rock.x += rock.vx * scale;
      rock.y += rock.vy * scale;
      rock.rot += rock.spin * scale;
      wrap(rock);
    }

    for (const bullet of bullets) {
      if (bullet.life <= 0) continue;
      for (const rock of rocks) {
        if (rock.dead) continue;
        if (Math.hypot(bullet.x - rock.x, bullet.y - rock.y) < rock.radius) {
          rock.dead = true;
          bullet.life = 0;
          hitRock(rock);
          break;
        }
      }
    }

    if (ship.invuln <= 0) {
      for (const rock of rocks) {
        if (rock.dead) continue;
        if (Math.hypot(ship.x - rock.x, ship.y - rock.y) < rock.radius + 8) {
          rock.dead = true;
          crash();
          break;
        }
      }
    }

    bullets = bullets.filter((bullet) => bullet.life > 0);
    rocks = rocks.filter((rock) => !rock.dead);
    if (!rocks.length && running) {
      wave += 1;
      spawnWave();
    }
  }

  function draw() {
    ctx.fillStyle = "#0b0908";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,252,240,0.3)";
    for (let i = 0; i < 40; i += 1) {
      ctx.fillRect((i * 137) % W, (i * 211) % H, 1.4, 1.4);
    }

    ctx.strokeStyle = COLORS.cream;
    ctx.lineWidth = 1.6;
    for (const rock of rocks) {
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.rotate(rock.rot);
      ctx.beginPath();
      const points = 8;
      for (let i = 0; i < points; i += 1) {
        const a = (i / points) * Math.PI * 2;
        const r = rock.radius * (0.76 + ((i * 37) % 10) / 34);
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = COLORS.paper;
    for (const bullet of bullets) {
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    if (running) {
      ctx.save();
      ctx.translate(ship.x, ship.y);
      ctx.rotate(ship.angle);
      ctx.globalAlpha = ship.invuln > 0 && Math.floor(ship.invuln / 8) % 2 === 0 ? 0.35 : 1;
      ctx.strokeStyle = COLORS.cream;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(-9, 7);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-9, -7);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = "rgba(255,252,240,0.7)";
    ctx.font = "12px monospace";
    ctx.fillText(`SCORE ${score}`, 12, 20);
    ctx.fillText(`WAVE ${wave}`, W / 2 - 26, 20);
    ctx.fillText(`SHIPS ${lives}`, W - 84, 20);
  }

  function loop(now) {
    const dt = Math.min(now - (last || now), 48);
    last = now;
    update(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  const keyMap = {
    ArrowLeft: "left",
    ArrowRight: "right",
    ArrowUp: "thrust",
    KeyA: "left",
    KeyD: "right",
    KeyW: "thrust",
  };

  function onKeyDown(event) {
    const action = keyMap[event.key] || keyMap[event.code];
    if (action) {
      event.preventDefault();
      keys.add(action);
    }
    if ((event.key === " " || event.code === "Space") && running) {
      event.preventDefault();
      shoot();
    }
  }
  const onKeyUp = (event) => {
    const action = keyMap[event.key] || keyMap[event.code];
    if (action) keys.delete(action);
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  makeTouchPad(root, {
    label: "Fly the ship",
    onDirection(dir, pressed) {
      const action = dir === "up" ? "thrust" : dir === "down" ? null : dir;
      if (!action) return;
      if (pressed) keys.add(action);
      else keys.delete(action);
    },
  });

  const fire = document.createElement("button");
  fire.type = "button";
  fire.className = "btn canvas-btn";
  fire.textContent = "Fire";
  fire.addEventListener("click", shoot);
  root.append(fire);

  resetShip();
  raf = requestAnimationFrame(loop);
  api.setScore(0);

  overlay.show({
    titleText: "Rock Field",
    copyText: "Turn with left and right, thrust with up, fire with space or the Fire button. On a phone the pad under the field flies the ship. Rocks split when hit. Three ships, endless waves.",
    action: "Launch",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      root.innerHTML = "";
    },
  };
}
