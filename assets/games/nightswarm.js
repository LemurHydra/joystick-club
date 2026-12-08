/* Night Swarm — hold the arena for ninety seconds while the swarm closes in. */
import { COLORS, clamp, makeCanvas, makeOverlay } from "./shared.js";

const W = 480;
const H = 360;
const RUN = 90;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Night Swarm: a glowing pilot holding off a closing ring of enemies");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);
  const keys = new Set();
  const aim = { x: W / 2, y: H / 2 };

  let steering = false;
  let state = "ready";
  let raf = 0;
  let last = 0;
  let time = 0;
  let kills = 0;
  let hp = 5;
  let level = 1;
  let xp = 0;
  let spawn = 0;
  let cooldown = 0;
  let invuln = 0;
  let hurt = 0;
  let player = { x: W / 2, y: H / 2 };
  let foes = [];
  let shots = [];
  let gems = [];

  function reset() {
    player = { x: W / 2, y: H / 2 };
    foes = [];
    shots = [];
    gems = [];
    time = 0;
    kills = 0;
    hp = 5;
    level = 1;
    xp = 0;
    spawn = 0.3;
    cooldown = 0;
    invuln = 0;
    hurt = 0;
    state = "run";
    api.setScore(0);
    overlay.hide();
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  function finish(won) {
    state = "over";
    api.submit(kills);
    overlay.show({
      titleText: won ? "Dawn breaks" : "Swarmed",
      copyText: won
        ? `Ninety seconds held and ${kills} of them down. The night gives up.`
        : `${kills} down before they closed the circle.`,
      action: "Another night",
      onAction: reset,
    });
    draw();
  }

  function spawnFoe() {
    const edge = Math.floor(Math.random() * 4);
    const r = 8 + Math.random() * 6;
    const x = edge === 1 ? W + r : edge === 3 ? -r : Math.random() * W;
    const y = edge === 0 ? -r : edge === 2 ? H + r : Math.random() * H;
    const hpMax = 1 + Math.floor(time / 18);
    foes.push({ x, y, r, hp: hpMax, max: hpMax, speed: 34 + time * 0.52 + Math.random() * 18 });
  }

  function step(dt) {
    time += dt;
    if (time >= RUN) return finish(true);
    invuln = Math.max(0, invuln - dt);
    hurt = Math.max(0, hurt - dt);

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
      if (dist > 6) {
        dx = gx / dist;
        dy = gy / dist;
      }
    }
    const norm = Math.hypot(dx, dy) || 1;
    player.x = clamp(player.x + (dx / norm) * 160 * dt, 12, W - 12);
    player.y = clamp(player.y + (dy / norm) * 160 * dt, 12, H - 12);

    spawn -= dt;
    if (spawn <= 0) {
      spawn = Math.max(0.24, 0.95 - time * 0.008);
      spawnFoe();
    }

    cooldown -= dt;
    if (cooldown <= 0) {
      let target = null;
      let near = 280;
      for (const foe of foes) {
        const d = Math.hypot(foe.x - player.x, foe.y - player.y);
        if (d < near) {
          near = d;
          target = foe;
        }
      }
      if (target) {
        const angle = Math.atan2(target.y - player.y, target.x - player.x);
        shots.push({
          x: player.x,
          y: player.y,
          vx: Math.cos(angle) * 350,
          vy: Math.sin(angle) * 350,
          life: 1.1,
          dmg: 1 + Math.floor(level / 3),
        });
        cooldown = Math.max(0.16, 0.5 - level * 0.02);
      }
    }

    for (const shot of shots) {
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      shot.life -= dt;
    }
    shots = shots.filter((shot) => shot.life > 0);

    for (const foe of foes) {
      const angle = Math.atan2(player.y - foe.y, player.x - foe.x);
      foe.x += Math.cos(angle) * foe.speed * dt;
      foe.y += Math.sin(angle) * foe.speed * dt;
      for (const shot of shots) {
        if (shot.life <= 0) continue;
        if (Math.hypot(shot.x - foe.x, shot.y - foe.y) < foe.r + 3) {
          foe.hp -= shot.dmg;
          shot.life = 0;
          if (foe.hp <= 0) {
            foe.dead = true;
            kills += 1;
            api.setScore(kills);
            gems.push({ x: foe.x, y: foe.y });
            break;
          }
        }
      }
    }
    shots = shots.filter((shot) => shot.life > 0);

    for (const foe of foes) {
      if (foe.dead) continue;
      if (Math.hypot(foe.x - player.x, foe.y - player.y) < foe.r + 10) {
        if (invuln <= 0) {
          hp -= 1;
          invuln = 0.9;
          hurt = 0.25;
        }
        foe.dead = true;
      }
    }
    foes = foes.filter((foe) => !foe.dead && foe.x > -40 && foe.x < W + 40 && foe.y > -40 && foe.y < H + 40);
    if (hp <= 0) return finish(false);

    for (const gem of gems) {
      const d = Math.hypot(player.x - gem.x, player.y - gem.y);
      if (d < 74) {
        gem.x += (player.x - gem.x) * Math.min(1, dt * 9);
        gem.y += (player.y - gem.y) * Math.min(1, dt * 9);
      }
      if (d < 15) {
        gem.taken = true;
        xp += 1;
        if (xp >= level * 6) {
          xp = 0;
          level += 1;
        }
      }
    }
    gems = gems.filter((gem) => !gem.taken);
  }

  function draw() {
    ctx.fillStyle = "#0a0912";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(255,252,240,0.045)";
    ctx.lineWidth = 1;
    for (let x = 40; x < W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 40; y < H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    for (const gem of gems) {
      ctx.fillStyle = COLORS.blue;
      ctx.fillRect(gem.x - 3, gem.y - 3, 6, 6);
    }
    for (const shot of shots) {
      ctx.fillStyle = COLORS.cream;
      ctx.beginPath();
      ctx.arc(shot.x, shot.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const foe of foes) {
      const shade = foe.max > 1 ? COLORS.red : "#b8552f";
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.moveTo(foe.x, foe.y - foe.r);
      ctx.lineTo(foe.x + foe.r, foe.y + foe.r * 0.8);
      ctx.lineTo(foe.x - foe.r, foe.y + foe.r * 0.8);
      ctx.closePath();
      ctx.fill();
    }

    ctx.save();
    ctx.globalAlpha = invuln > 0 && Math.floor(time * 20) % 2 === 0 ? 0.4 : 1;
    ctx.fillStyle = COLORS.paper;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.cream;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    if (hurt > 0) {
      ctx.fillStyle = `rgba(217,58,43,${hurt})`;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.fillStyle = "rgba(255,252,240,0.6)";
    ctx.font = "10px monospace";
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = i < hp ? COLORS.red : "rgba(255,252,240,0.15)";
      ctx.fillRect(10 + i * 14, 10, 10, 6);
    }
    ctx.fillStyle = "rgba(255,252,240,0.7)";
    ctx.textAlign = "right";
    ctx.fillText(`${Math.max(0, Math.ceil(RUN - time))}s`, W - 12, 18);
    ctx.textAlign = "left";
    ctx.fillText(`LV ${level}  XP ${xp}/${level * 6}`, 10, H - 10);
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

  const KEYS = {
    arrowleft: "left",
    a: "left",
    arrowright: "right",
    d: "right",
    arrowup: "up",
    w: "up",
    arrowdown: "down",
    s: "down",
  };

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

  function onUp() {
    steering = false;
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);

  draw();
  overlay.show({
    titleText: "Night Swarm",
    copyText:
      "Your spark fires by itself. Move with the arrows, WASD, or by holding a finger on the arena, and sweep up the blue shards to level up. Hold out for ninety seconds.",
    action: "Drop in",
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
