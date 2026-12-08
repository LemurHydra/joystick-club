/* Dot Empire — eat, grow, and stay away from anything bigger. */
import { COLORS, clamp, makeCanvas, makeOverlay } from "./shared.js";

const W = 480;
const H = 360;
const BOTS = 4;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Dot Empire: a growing blob eating pellets while rival blobs circle");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);
  const keys = new Set();
  const aim = { x: W / 2, y: H / 2 };

  let state = "ready";
  let raf = 0;
  let last = 0;
  let steering = false;
  let player = { x: W / 2, y: H / 2, r: 13 };
  let dots = [];
  let bots = [];
  let time = 0;
  let eaten = 0;
  let dash = 0;
  let dashCooldown = 0;
  let lastTap = 0;

  function sprinkle() {
    dots = [];
    for (let i = 0; i < 70; i += 1) {
      dots.push({ x: 12 + Math.random() * (W - 24), y: 12 + Math.random() * (H - 24), r: 3.5 });
    }
  }

  function makeBot(r) {
    return {
      x: 30 + Math.random() * (W - 60),
      y: 30 + Math.random() * (H - 60),
      r,
      vx: Math.random() * 60 - 30,
      vy: Math.random() * 60 - 30,
      colour: Math.random() < 0.5 ? "#7fc8f8" : "#c07ad6",
    };
  }

  function reset() {
    player = { x: W / 2, y: H / 2, r: 13 };
    sprinkle();
    bots = [];
    for (let i = 0; i < BOTS; i += 1) bots.push(makeBot(9 + Math.random() * 9));
    time = 0;
    eaten = 0;
    dash = 0;
    dashCooldown = 0;
    lastTap = 0;
    state = "run";
    api.setScore(13);
    overlay.hide();
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  function finish() {
    state = "over";
    api.submit(Math.floor(player.r));
    overlay.show({
      titleText: "Absorbed",
      copyText: `You ended at size ${Math.floor(player.r)} after ${eaten} pellets. Something out there was always bigger.`,
      action: "Grow again",
      onAction: reset,
    });
    draw();
  }

  function fireDash() {
    if (state !== "run" || dashCooldown > 0) return;
    dash = 0.2;
    dashCooldown = 2.4;
  }

  function step(dt) {
    time += dt;
    dash = Math.max(0, dash - dt);
    dashCooldown = Math.max(0, dashCooldown - dt);
    if (player.r > 34) player.r = Math.max(34, player.r - dt * 0.16);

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
    const speed = clamp(190 - player.r * 1.9, 70, 190) * (dash > 0 ? 2.4 : 1);
    player.x = clamp(player.x + (dx / norm) * speed * dt, player.r, W - player.r);
    player.y = clamp(player.y + (dy / norm) * speed * dt, player.r, H - player.r);

    for (const dot of dots) {
      if (Math.hypot(dot.x - player.x, dot.y - player.y) < player.r + dot.r) {
        dot.eaten = true;
        player.r = Math.min(76, player.r + 0.5);
        eaten += 1;
      }
    }
    dots = dots.filter((dot) => !dot.eaten);
    while (dots.length < 40) {
      dots.push({ x: 12 + Math.random() * (W - 24), y: 12 + Math.random() * (H - 24), r: 3.5 });
    }

    for (const bot of bots) {
      let tx = null;
      let best = Infinity;
      for (const dot of dots) {
        const d = Math.hypot(dot.x - bot.x, dot.y - bot.y);
        if (d < best) {
          best = d;
          tx = dot;
        }
      }
      if (bot.r > player.r * 1.15) {
        tx = player;
      } else if (player.r > bot.r * 1.3) {
        tx = { x: bot.x * 2 - player.x, y: bot.y * 2 - player.y };
      }
      if (tx) {
        const angle = Math.atan2(tx.y - bot.y, tx.x - bot.x);
        bot.vx += Math.cos(angle) * 90 * dt;
        bot.vy += Math.sin(angle) * 90 * dt;
      }
      bot.vx = clamp(bot.vx, -70, 70);
      bot.vy = clamp(bot.vy, -70, 70);
      bot.x = clamp(bot.x + bot.vx * dt, bot.r, W - bot.r);
      bot.y = clamp(bot.y + bot.vy * dt, bot.r, H - bot.r);

      for (const dot of dots) {
        if (Math.hypot(dot.x - bot.x, dot.y - bot.y) < bot.r + dot.r) {
          dot.eaten = true;
          bot.r = Math.min(80, bot.r + 0.7);
        }
      }
    }
    dots = dots.filter((dot) => !dot.eaten);

    for (const bot of bots) {
      const dist = Math.hypot(bot.x - player.x, bot.y - player.y);
      if (dist > player.r + bot.r - 2) continue;
      if (player.r > bot.r * 1.12) {
        bot.dead = true;
        player.r = Math.min(86, player.r + bot.r * 0.28);
        eaten += 4;
      } else if (bot.r > player.r * 1.12) {
        finish();
        return;
      }
    }
    bots = bots.filter((bot) => !bot.dead);
    while (bots.length < BOTS) bots.push(makeBot(8 + Math.random() * (7 + time * 0.25)));

    api.setScore(Math.floor(player.r));
  }

  function draw() {
    ctx.fillStyle = "#0c1014";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(255,252,240,0.05)";
    for (let x = 30; x < W; x += 30) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 30; y < H; y += 30) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    for (const dot of dots) {
      ctx.fillStyle = "rgba(255,252,240,0.5)";
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const bot of bots) {
      ctx.fillStyle = bot.colour;
      ctx.globalAlpha = bot.r > player.r * 1.12 ? 1 : 0.75;
      ctx.beginPath();
      ctx.arc(bot.x, bot.y, bot.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "rgba(12,16,20,0.4)";
      ctx.stroke();
    }
    ctx.fillStyle = COLORS.paper;
    if (dash > 0) ctx.fillStyle = COLORS.cream;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.cream;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = COLORS.ink;
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "center";
    ctx.fillText(String(Math.floor(player.r)), player.x, player.y + 4);
    ctx.textAlign = "left";

    ctx.fillStyle = "rgba(255,252,240,0.6)";
    ctx.font = "10px monospace";
    ctx.fillText("eat smaller blobs, run from bigger ones", 12, H - 12);

    const ready = dashCooldown <= 0;
    ctx.fillStyle = "rgba(255,252,240,0.2)";
    ctx.fillRect(W - 92, H - 20, 80, 6);
    ctx.fillStyle = ready ? COLORS.paper : "#7fc8f8";
    ctx.fillRect(W - 92, H - 20, 80 * (1 - dashCooldown / 2.4), 6);
    ctx.fillStyle = ready ? COLORS.paper : "rgba(255,252,240,0.5)";
    ctx.textAlign = "right";
    ctx.fillText(ready ? "DASH READY" : "DASH", W - 12, H - 26);
    ctx.textAlign = "left";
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
    if (event.code === "Space" || event.key === "Shift") {
      event.preventDefault();
      fireDash();
      return;
    }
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
    const now = performance.now();
    if (now - lastTap < 300) fireDash();
    lastTap = now;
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
    titleText: "Dot Empire",
    copyText:
      "Slide your blob around with the pointer, a held thumb, or WASD and grow on pellets. You can swallow anything smaller than you; anything bigger swallows you. Space, Shift or a double tap dashes out of trouble on a short cooldown, and a very large blob slowly loses mass.",
    action: "Start small",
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
