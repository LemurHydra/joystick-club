/* Boss Rush — three fights, three patterns, one small hitbox. */
import { COLORS, clamp, makeCanvas, makeOverlay } from "./shared.js";

const W = 480;
const H = 360;
const BOSSES = [
  { name: "The Warden", hp: 26, colour: COLORS.paper, pattern: "burst", drift: 62 },
  { name: "Spiral", hp: 34, colour: "#a07ad6", pattern: "spiral", drift: 40 },
  { name: "Sweeper", hp: 44, colour: COLORS.red, pattern: "sweep", drift: 84 },
];

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Boss Rush: a small ship dodging bullet patterns from three bosses");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);
  const keys = new Set();
  const aim = { x: W / 2, y: 260 };

  let state = "ready";
  let raf = 0;
  let last = 0;
  let steering = false;
  let time = 0;
  let player = { x: W / 2, y: 270 };
  let hp = 3;
  let invuln = 0;
  let cooldown = 0;
  let bullets = [];
  let shots = [];
  let boss = null;
  let index = 0;
  let beaten = 0;
  let flawless = 0;
  let hitThisBoss = false;
  let rest = 0;
  let flash = 0;

  function spawnBoss(i) {
    const spec = BOSSES[i];
    boss = {
      x: W / 2,
      y: 104,
      hp: spec.hp,
      max: spec.hp,
      colour: spec.colour,
      pattern: spec.pattern,
      drift: spec.drift,
      angle: 0,
      timer: 1,
      phase: 1,
      hit: 0,
    };
    bullets = [];
    shots = [];
    hitThisBoss = false;
  }

  function reset() {
    player = { x: W / 2, y: 270 };
    hp = 3;
    invuln = 0;
    cooldown = 0;
    beaten = 0;
    flawless = 0;
    index = 0;
    rest = 0;
    time = 0;
    flash = 0;
    state = "run";
    api.setScore(0);
    spawnBoss(0);
    overlay.hide();
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  function finish(won) {
    state = "over";
    api.submit(beaten);
    overlay.show({
      titleText: won ? "Arena cleared" : "Ship down",
      copyText: won
        ? `Three bosses down, ${flawless} of them without taking a hit.`
        : `${beaten} boss${beaten === 1 ? "" : "es"} down before the bullets found the ship.`,
      action: "Run it again",
      onAction: reset,
    });
    draw();
  }

  function hitPlayer() {
    if (invuln > 0) return;
    hp -= 1;
    invuln = 1.2;
    flash = 0.3;
    hitThisBoss = true;
    if (hp <= 0) finish(false);
  }

  function step(dt) {
    time += dt;
    invuln = Math.max(0, invuln - dt);
    flash = Math.max(0, flash - dt);

    if (!boss) {
      rest -= dt;
      if (rest <= 0) spawnBoss(index);
      return;
    }

    if (boss.phase === 1 && boss.hp <= boss.max * 0.45) {
      boss.phase = 2;
      boss.timer = 0.5;
      flash = 0.22;
      bullets = [];
    }
    const fury = boss.phase === 2 ? 1.4 : 1;

    let dx = 0;
    let dy = 0;
    if (keys.has("left")) dx -= 1;
    if (keys.has("right")) dx += 1;
    if (keys.has("up")) dy -= 1;
    if (keys.has("down")) dy += 1;
    if (!dx && !dy && steering) {
      const gx = aim.x - player.x;
      const gy = aim.y - player.y;
      const dist = Math.hypot(gx, gy);
      if (dist > 8) {
        dx = gx / dist;
        dy = gy / dist;
      }
    }
    const norm = Math.hypot(dx, dy) || 1;
    player.x = clamp(player.x + (dx / norm) * 175 * dt, 12, W - 12);
    player.y = clamp(player.y + (dy / norm) * 175 * dt, 150, H - 14);

    boss.x = W / 2 + Math.sin(time * 0.9) * boss.drift;
    boss.hit = Math.max(0, boss.hit - dt);

    cooldown -= dt;
    if (cooldown <= 0) {
      cooldown = 0.26;
      const angle = Math.atan2(boss.y - player.y, boss.x - player.x);
      shots.push({ x: player.x, y: player.y - 10, vx: Math.cos(angle) * 340, vy: Math.sin(angle) * 340, dmg: 1 });
    }

    boss.timer -= dt;
    if (boss.pattern === "burst" && boss.timer <= 0) {
      boss.timer = Math.max(1.2, 2.1 - beaten * 0.2) / fury;
      const count = boss.phase === 2 ? 16 : 12;
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2;
        bullets.push({ x: boss.x, y: boss.y, vx: Math.cos(angle) * 96 * fury, vy: Math.sin(angle) * 96 * fury, r: 4 });
      }
    } else if (boss.pattern === "spiral" && boss.timer <= 0) {
      boss.timer = 0.11 / fury;
      boss.angle += 0.42;
      for (let arm = 0; arm < 2; arm += 1) {
        const angle = boss.angle + arm * Math.PI;
        bullets.push({ x: boss.x, y: boss.y, vx: Math.cos(angle) * 112 * fury, vy: Math.sin(angle) * 112 * fury, r: 3.4 });
      }
    } else if (boss.pattern === "sweep" && boss.timer <= 0) {
      boss.timer = 1.5 / fury;
      const spread = boss.phase === 2 ? 3 : 2;
      for (let i = -spread; i <= spread; i += 1) {
        const angle = Math.atan2(player.y - boss.y, player.x - boss.x) + i * 0.22;
        bullets.push({ x: boss.x, y: boss.y, vx: Math.cos(angle) * 150 * fury, vy: Math.sin(angle) * 150 * fury, r: 4 });
      }
    }

    for (const bullet of bullets) {
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
    }
    bullets = bullets.filter((bullet) => bullet.x > -20 && bullet.x < W + 20 && bullet.y > -20 && bullet.y < H + 20);

    for (const shot of shots) {
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
    }
    shots = shots.filter((shot) => {
      if (boss && Math.hypot(shot.x - boss.x, shot.y - boss.y) < 28) {
        boss.hp -= shot.dmg;
        boss.hit = 0.1;
        return false;
      }
      return shot.y > -20 && shot.y < H + 20 && shot.x > -20 && shot.x < W + 20;
    });

    for (const bullet of bullets) {
      if (Math.hypot(bullet.x - player.x, bullet.y - player.y) < 9 + bullet.r) {
        bullet.gone = true;
        hitPlayer();
        break;
      }
    }
    bullets = bullets.filter((bullet) => !bullet.gone);

    if (boss.hp <= 0) {
      beaten += 1;
      if (!hitThisBoss) flawless += 1;
      hitThisBoss = false;
      api.setScore(beaten);
      bullets = [];
      shots = [];
      if (beaten >= BOSSES.length) {
        boss = null;
        return finish(true);
      }
      boss = null;
      index += 1;
      rest = 1.3;
      hp = Math.min(3, hp + 1);
      player.y = 270;
      return;
    }

    api.setScore(beaten);
  }

  function draw() {
    ctx.fillStyle = "#0a0c18";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(255,252,240,0.06)";
    for (let y = 0; y < H; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    for (const shot of shots) {
      ctx.fillStyle = COLORS.cream;
      ctx.fillRect(shot.x - 2, shot.y - 7, 4, 12);
    }
    for (const bullet of bullets) {
      ctx.fillStyle = boss && boss.phase === 2 ? "#ff7a5c" : COLORS.red;
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, bullet.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,252,240,0.4)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    if (boss) {
      const angry = boss.phase === 2;
      ctx.fillStyle = boss.hit > 0 ? COLORS.cream : angry ? "#ff7a5c" : boss.colour;
      ctx.beginPath();
      ctx.arc(boss.x, boss.y, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.ink;
      ctx.beginPath();
      ctx.arc(boss.x - 9, boss.y - 6, 4, 0, Math.PI * 2);
      ctx.arc(boss.x + 9, boss.y - 6, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(boss.x - 12, boss.y + 6, 24, 5);
      if (angry) {
        ctx.strokeStyle = "rgba(255,122,92,0.6)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(boss.x, boss.y, 36 + Math.sin(time * 9) * 3, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.save();
    ctx.globalAlpha = invuln > 0 && Math.floor(time * 18) % 2 === 0 ? 0.35 : 1;
    ctx.fillStyle = COLORS.paper;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - 12);
    ctx.lineTo(player.x + 9, player.y + 8);
    ctx.lineTo(player.x, player.y + 4);
    ctx.lineTo(player.x - 9, player.y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (boss) {
      ctx.fillStyle = "rgba(255,252,240,0.15)";
      ctx.fillRect(40, 22, W - 80, 8);
      ctx.fillStyle = boss.phase === 2 ? "#ff7a5c" : boss.colour;
      ctx.fillRect(40, 22, (W - 80) * Math.max(0, boss.hp / boss.max), 8);
      ctx.fillStyle = COLORS.cream;
      ctx.font = "10px monospace";
      ctx.fillText(`${boss.name.toUpperCase()}  ${Math.max(0, boss.hp)}/${boss.max}`, 40, 16);
      ctx.textAlign = "right";
      ctx.fillText(`BOSS ${beaten + 1}/${BOSSES.length}`, W - 40, 16);
      if (boss.phase === 2) {
        ctx.fillStyle = "#ff7a5c";
        ctx.fillText("ENRAGED", W - 40, 40);
      }
      ctx.textAlign = "left";
    }

    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < hp ? COLORS.paper : "rgba(255,252,240,0.14)";
      ctx.fillRect(12 + i * 16, H - 18, 12, 7);
    }
    if (flawless > 0) {
      ctx.fillStyle = "rgba(255,252,240,0.5)";
      ctx.font = "10px monospace";
      ctx.textAlign = "right";
      ctx.fillText(`FLAWLESS ${flawless}`, W - 12, H - 12);
      ctx.textAlign = "left";
    }

    if (flash > 0) {
      ctx.fillStyle = `rgba(217,58,43,${flash})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function loop(now) {
    const dt = Math.min((now - (last || now)) / 1000, 0.05);
    last = now;
    if (state === "run") step(dt);
    draw();
    if (state === "run") raf = requestAnimationFrame(loop);
  }

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * H,
    };
  }

  const KEYS = { arrowleft: "left", a: "left", arrowright: "right", d: "right", arrowup: "up", w: "up", arrowdown: "down", s: "down" };

  function onKeyDown(event) {
    const dir = KEYS[event.key.toLowerCase()];
    if (!dir) return;
    event.preventDefault();
    keys.add(dir);
  }

  function onKeyUp(event) {
    const dir = KEYS[event.key.toLowerCase()];
    if (dir) keys.delete(dir);
  }

  function onDown(event) {
    if (state !== "run") return;
    event.preventDefault();
    const p = point(event);
    aim.x = p.x;
    aim.y = p.y;
    steering = true;
    canvas.setPointerCapture?.(event.pointerId);
  }

  function onMove(event) {
    if (!steering) return;
    const p = point(event);
    aim.x = p.x;
    aim.y = p.y;
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", () => {
    steering = false;
  });
  canvas.addEventListener("pointercancel", () => {
    steering = false;
  });

  draw();
  overlay.show({
    titleText: "Boss Rush",
    copyText:
      "Your ship fires at the boss on its own, so all you have to do is move: WASD, the arrow keys, or a thumb held anywhere on the arena. Three bosses, each with its own bullet pattern, and three hearts to spend. Every boss turns faster and thicker below half health, and clearing one untouched earns a flawless mark.",
    action: "Enter the arena",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      state = "over";
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      root.innerHTML = "";
    },
  };
}
