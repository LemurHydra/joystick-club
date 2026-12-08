/* Kart Clash — four karts, one yard, and guns that aim themselves. */
import { clamp, makeCanvas, makeOverlay, rand } from "./shared.js";
import { sound } from "../audio.js";

const W = 480;
const H = 360;
const R = 12;
const ARENA = { x: 16, y: 16, w: 448, h: 328 };
const OBSTACLES = [
  { x: 140, y: 96, w: 66, h: 22 },
  { x: 298, y: 220, w: 66, h: 22 },
  { x: 214, y: 54, w: 22, h: 80 },
  { x: 176, y: 250, w: 22, h: 74 },
];
const SPAWNS = [
  [70, 300],
  [410, 64],
  [410, 300],
  [70, 64],
  [240, 300],
];

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Kart Clash: four karts firing at each other in a small arena");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let karts = [];
  let bullets = [];
  let parts = [];
  let marks = [];
  let score = 0;
  let state = "ready";
  let endTimer = 0;
  let raf = 0;
  let last = 0;
  let time = 0;
  let pointer = null;
  let flash = 0;
  let shake = 0;
  let player;

  const keys = new Set();

  function spawnPoint(farFrom) {
    let best = SPAWNS[0];
    let bestDistance = -1;
    for (const [x, y] of SPAWNS) {
      const distance = farFrom ? Math.hypot(x - farFrom.x, y - farFrom.y) : 0;
      if (distance > bestDistance) {
        bestDistance = distance;
        best = [x, y];
      }
    }
    return best;
  }

  function makeKart({ x, y, a, isPlayer = false, colour = "#EFC144" }) {
    return {
      x,
      y,
      a,
      isPlayer,
      colour,
      speed: isPlayer ? 112 : 88 + Math.random() * 12,
      hp: 3,
      alive: true,
      cool: 0.6 + Math.random() * 0.8,
      invuln: isPlayer ? 1 : 0.8,
      respawn: 0,
      seed: Math.random() * 10,
    };
  }

  function reset() {
    player = makeKart({ x: 240, y: 306, a: -Math.PI / 2, isPlayer: true, colour: "#EFC144" });
    karts = [
      player,
      makeKart({ x: 70, y: 64, a: 0.6, colour: "#D93A2B" }),
      makeKart({ x: 410, y: 64, a: 2.4, colour: "#7FC8F8" }),
      makeKart({ x: 410, y: 300, a: -2.2, colour: "#6FBF73" }),
    ];
    bullets = [];
    parts = [];
    marks = [];
    score = 0;
    state = "run";
    endTimer = 0;
    pointer = null;
    flash = 0;
    shake = 0;
    time = 0;
    keys.clear();
    api.setScore(0);
    overlay.hide();
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  function finish() {
    if (state === "over") return;
    state = "over";
    api.submit(score);
    overlay.show({
      titleText: "Kart down",
      copyText: `${score} rival${score === 1 ? "" : "s"} wrecked before the yard won. Keep moving, let the auto-aim do the shooting, and use the barriers.`,
      action: "Back in the kart",
      onAction: reset,
    });
  }

  function pointInRect(x, y, rect) {
    return x > rect.x && x < rect.x + rect.w && y > rect.y && y < rect.y + rect.h;
  }

  function aimAt(kart, target) {
    return Math.atan2(target.y - kart.y, target.x - kart.x);
  }

  function shortestAngle(from, to) {
    let difference = (to - from + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    if (difference < -Math.PI) difference += Math.PI * 2;
    return difference;
  }

  function nearestEnemy(kart) {
    let best = null;
    let bestDistance = Infinity;
    for (const other of karts) {
      if (other === kart || !other.alive) continue;
      const distance = Math.hypot(other.x - kart.x, other.y - kart.y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = other;
      }
    }
    return best;
  }

  function bumpWalls(kart) {
    if (kart.x < ARENA.x + R) {
      kart.x = ARENA.x + R;
      kart.a = Math.PI - kart.a;
    } else if (kart.x > ARENA.x + ARENA.w - R) {
      kart.x = ARENA.x + ARENA.w - R;
      kart.a = Math.PI - kart.a;
    }
    if (kart.y < ARENA.y + R) {
      kart.y = ARENA.y + R;
      kart.a = -kart.a;
    } else if (kart.y > ARENA.y + ARENA.h - R) {
      kart.y = ARENA.y + ARENA.h - R;
      kart.a = -kart.a;
    }
    for (const rect of OBSTACLES) {
      const cx = clamp(kart.x, rect.x, rect.x + rect.w);
      const cy = clamp(kart.y, rect.y, rect.y + rect.h);
      const dx = kart.x - cx;
      const dy = kart.y - cy;
      const distance = Math.hypot(dx, dy);
      if (distance > R || distance === 0) continue;
      const nx = dx / distance;
      const ny = dy / distance;
      kart.x = cx + nx * R;
      kart.y = cy + ny * R;
      kart.a += 0.9;
    }
    for (const other of karts) {
      if (other === kart || !other.alive) continue;
      const dx = kart.x - other.x;
      const dy = kart.y - other.y;
      const distance = Math.hypot(dx, dy);
      if (distance > R * 2 || distance === 0) continue;
      const push = (R * 2 - distance) / 2;
      kart.x += (dx / distance) * push;
      kart.y += (dy / distance) * push;
      other.x -= (dx / distance) * push;
      other.y -= (dy / distance) * push;
    }
  }

  function steer(kart, dt) {
    if (kart.isPlayer) {
      if (pointer && state === "run") {
        const desired = aimAt(kart, pointer);
        kart.a += clamp(shortestAngle(kart.a, desired), -3.4 * dt, 3.4 * dt);
      } else if (keys.has("left")) {
        kart.a -= 3 * dt;
      } else if (keys.has("right")) {
        kart.a += 3 * dt;
      }
    } else {
      const target = nearestEnemy(kart);
      if (target) {
        let desired = aimAt(kart, target);
        const aheadX = kart.x + Math.cos(kart.a) * 46;
        const aheadY = kart.y + Math.sin(kart.a) * 46;
        if (OBSTACLES.some((rect) => pointInRect(aheadX, aheadY, rect))) desired += 1.5;
        desired += Math.sin(time * 1.8 + kart.seed) * 0.22;
        kart.a += clamp(shortestAngle(kart.a, desired), -2.8 * dt, 2.8 * dt);
      }
    }
    kart.x += Math.cos(kart.a) * kart.speed * dt;
    kart.y += Math.sin(kart.a) * kart.speed * dt;
    bumpWalls(kart);
  }

  function fire(kart) {
    if (kart.cool > 0 || !kart.alive) return;
    const target = nearestEnemy(kart);
    if (!target) return;
    const distance = Math.hypot(target.x - kart.x, target.y - kart.y);
    if (distance > 320) return;
    const angle = aimAt(kart, target);
    const muzzle = 17;
    bullets.push({
      x: kart.x + Math.cos(angle) * muzzle,
      y: kart.y + Math.sin(angle) * muzzle,
      vx: Math.cos(angle) * 330,
      vy: Math.sin(angle) * 330,
      owner: kart,
      life: 1.15,
      colour: kart.colour,
    });
    kart.cool = kart.isPlayer ? 0.85 : 1.7 + Math.random() * 0.7;
    marks.push({ x: kart.x, y: kart.y, a: kart.a + Math.PI, t: 0.5, life: 0.5 });
  }

  function explode(x, y, colour, count = 10) {
    for (let i = 0; i < count; i += 1) {
      const angle = rand(0, Math.PI * 2);
      const speed = rand(30, 190);
      parts.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        colour,
        t: rand(0.25, 0.7),
        life: 0.7,
        size: rand(1.4, 3.6),
      });
    }
  }

  function killKart(kart, owner) {
    kart.alive = false;
    kart.respawn = 2.2;
    explode(kart.x, kart.y, kart.colour, 16);
    explode(kart.x, kart.y, "#EFC144", 8);
    sound.click();
    if (state === "run" && !kart.isPlayer && owner && owner.isPlayer) {
      score += 1;
      api.setScore(score);
    }
    if (kart.isPlayer) {
      state = "ending";
      endTimer = 0.8;
      shake = 0.5;
      flash = 0.5;
      sound.fail();
    }
  }

  function hitKart(kart, owner) {
    if (!kart.alive || kart.invuln > 0) return;
    kart.hp -= 1;
    explode(kart.x, kart.y, kart.colour, 4);
    if (kart.isPlayer) {
      flash = 0.4;
      shake = 0.22;
    }
    if (kart.hp <= 0) killKart(kart, owner);
  }

  function update(dt) {
    time += dt;
    for (const kart of karts) {
      if (!kart.alive) {
        kart.respawn -= dt;
        if (kart.respawn <= 0 && state === "run") {
          const [x, y] = spawnPoint(player);
          kart.x = x;
          kart.y = y;
          kart.a = Math.atan2(player.y - y, player.x - x);
          kart.hp = 3;
          kart.alive = true;
          kart.invuln = 1;
          kart.cool = 1;
        }
        continue;
      }
      kart.cool -= dt;
      kart.invuln = Math.max(0, kart.invuln - dt);
      steer(kart, dt);
      fire(kart);
    }

    for (const bullet of bullets) {
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
      if (bullet.x < ARENA.x || bullet.x > ARENA.x + ARENA.w || bullet.y < ARENA.y || bullet.y > ARENA.y + ARENA.h) {
        bullet.life = 0;
        continue;
      }
      if (OBSTACLES.some((rect) => pointInRect(bullet.x, bullet.y, rect))) {
        bullet.life = 0;
        explode(bullet.x, bullet.y, "#FFFCF0", 3);
        continue;
      }
      for (const kart of karts) {
        if (!kart.alive || kart === bullet.owner) continue;
        if (Math.hypot(kart.x - bullet.x, kart.y - bullet.y) > R + 2) continue;
        bullet.life = 0;
        hitKart(kart, bullet.owner);
        break;
      }
    }
    bullets = bullets.filter((bullet) => bullet.life > 0);

    for (const part of parts) {
      part.vy += 180 * dt;
      part.x += part.vx * dt;
      part.y += part.vy * dt;
      part.t -= dt;
    }
    parts = parts.filter((part) => part.t > 0);

    for (const mark of marks) mark.t -= dt;
    marks = marks.filter((mark) => mark.t > 0);

    flash = Math.max(0, flash - dt);
    shake = Math.max(0, shake - dt);

    if (state === "ending") {
      endTimer -= dt;
      if (endTimer <= 0) finish();
    }
  }

  function drawArena() {
    ctx.fillStyle = "#0d0b12";
    ctx.fillRect(0, 0, W, H);

    const floor = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 300);
    floor.addColorStop(0, "#232030");
    floor.addColorStop(1, "#15121c");
    ctx.fillStyle = floor;
    ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    ctx.strokeStyle = "rgba(255,252,240,0.055)";
    ctx.lineWidth = 1;
    for (let x = ARENA.x + 32; x < ARENA.x + ARENA.w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, ARENA.y);
      ctx.lineTo(x, ARENA.y + ARENA.h);
      ctx.stroke();
    }
    for (let y = ARENA.y + 32; y < ARENA.y + ARENA.h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(ARENA.x, y);
      ctx.lineTo(ARENA.x + ARENA.w, y);
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(239,193,68,0.35)";
    ctx.lineWidth = 4;
    ctx.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    for (const mark of marks) {
      ctx.strokeStyle = `rgba(20,17,14,${mark.t * 0.5})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(mark.x - Math.cos(mark.a) * 6, mark.y - Math.sin(mark.a) * 6);
      ctx.lineTo(mark.x + Math.cos(mark.a) * 6, mark.y + Math.sin(mark.a) * 6);
      ctx.stroke();
    }

    for (const rect of OBSTACLES) {
      ctx.fillStyle = "#0a080d";
      ctx.fillRect(rect.x - 2, rect.y - 2, rect.w + 4, rect.h + 4);
      ctx.fillStyle = "#3a3444";
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      ctx.strokeStyle = "rgba(239,193,68,0.5)";
      ctx.lineWidth = 1;
      for (let i = 0; i < rect.w + rect.h; i += 14) {
        ctx.beginPath();
        ctx.moveTo(rect.x + i, rect.y);
        ctx.lineTo(rect.x + i - 8, rect.y + rect.h);
        ctx.stroke();
      }
    }
  }

  function drawKart(kart) {
    if (!kart.alive) return;
    if (kart.invuln > 0 && Math.floor(time * 12) % 2 === 0) return;
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.rotate(kart.a);
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(-11, -9, 24, 20);
    ctx.fillStyle = "#0f0d12";
    ctx.fillRect(-13, -12, 5, 8);
    ctx.fillRect(-13, 4, 5, 8);
    ctx.fillRect(9, -12, 5, 8);
    ctx.fillRect(9, 4, 5, 8);
    ctx.fillStyle = kart.colour;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(6, -10);
    ctx.lineTo(-11, -9);
    ctx.lineTo(-11, 9);
    ctx.lineTo(6, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(20,17,14,0.55)";
    ctx.fillRect(-4, -6, 10, 12);
    ctx.fillStyle = "#FFFCF0";
    ctx.beginPath();
    ctx.arc(2, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    if (kart.isPlayer) {
      ctx.strokeStyle = "rgba(255,252,240,0.7)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(22, 0);
      ctx.stroke();
    }
    ctx.restore();

    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < kart.hp ? kart.colour : "rgba(255,252,240,0.15)";
      ctx.fillRect(kart.x - 9 + i * 7, kart.y - 22, 5, 3);
    }
  }

  function draw() {
    ctx.save();
    if (shake > 0) {
      ctx.translate((Math.random() - 0.5) * shake * 18, (Math.random() - 0.5) * shake * 18);
    }
    drawArena();

    for (const bullet of bullets) {
      ctx.fillStyle = bullet.colour;
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,252,240,0.4)";
      ctx.beginPath();
      ctx.arc(bullet.x - bullet.vx * 0.012, bullet.y - bullet.vy * 0.012, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const kart of karts) drawKart(kart);

    for (const part of parts) {
      ctx.globalAlpha = Math.min(1, part.t / 0.25);
      ctx.fillStyle = part.colour;
      ctx.beginPath();
      ctx.arc(part.x, part.y, part.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    ctx.fillStyle = "rgba(255,252,240,0.82)";
    ctx.font = "bold 13px monospace";
    ctx.fillText(`${score} KO`, 16, 30);
    ctx.fillStyle = "rgba(255,252,240,0.35)";
    ctx.font = "9px monospace";
    ctx.fillText("YARD", 16, 43);

    ctx.textAlign = "right";
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < player.hp ? "#EFC144" : "rgba(255,252,240,0.16)";
      ctx.beginPath();
      ctx.arc(W - 22 - i * 16, 24, 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = "left";

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255,252,240,0.32)";
    ctx.font = "10px monospace";
    ctx.fillText("A / D OR DRAG TO STEER · GUNS FIRE THEMSELVES", W - 16, H - 10);
    ctx.textAlign = "left";

    if (flash > 0) {
      ctx.fillStyle = `rgba(217,58,43,${flash * 0.45})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function loop(now) {
    const dt = Math.min((now - (last || now)) / 1000, 0.033);
    last = now;
    if (state === "run" || state === "ending") update(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * H,
    };
  }

  function onDown(event) {
    if (state !== "run") return;
    event.preventDefault();
    pointer = point(event);
    canvas.setPointerCapture?.(event.pointerId);
  }

  function onMove(event) {
    if (!pointer) return;
    pointer = point(event);
  }

  function onUp() {
    pointer = null;
  }

  function onKeyDown(event) {
    const key = event.key.toLowerCase();
    if (key === "arrowleft" || key === "a") {
      event.preventDefault();
      keys.add("left");
    } else if (key === "arrowright" || key === "d") {
      event.preventDefault();
      keys.add("right");
    }
  }

  function onKeyUp(event) {
    const key = event.key.toLowerCase();
    if (key === "arrowleft" || key === "a") keys.delete("left");
    else if (key === "arrowright" || key === "d") keys.delete("right");
  }

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  player = makeKart({ x: 240, y: 306, a: -Math.PI / 2, isPlayer: true, colour: "#EFC144" });
  karts = [
    player,
    makeKart({ x: 70, y: 64, a: 0.6, colour: "#D93A2B" }),
    makeKart({ x: 410, y: 64, a: 2.4, colour: "#7FC8F8" }),
    makeKart({ x: 410, y: 300, a: -2.2, colour: "#6FBF73" }),
  ];
  draw();
  overlay.show({
    titleText: "Kart Clash",
    copyText:
      "Four karts, a walled yard, and a gun that finds its own target. Steer with A and D, the arrow keys, or by holding a finger where you want to go. Rivals shoot back and respawn, so keep moving and score the wreck.",
    action: "Start the engine",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      state = "over";
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      root.innerHTML = "";
    },
  };
}
