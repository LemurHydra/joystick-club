/* Neon Sprint — three lanes, rising speed, one mistake. */
import { COLORS, clamp, makeCanvas, makeOverlay } from "./shared.js";

const W = 480;
const H = 300;
const LANES = [104, 168, 232];
const PLAYER_X = 88;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Neon Sprint: a runner dodging barriers down three neon lanes");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let state = "ready";
  let raf = 0;
  let last = 0;
  let lane = 1;
  let jump = 0;
  let duck = 0;
  let travel = 0;
  let speed = 215;
  let spawn = 0.7;
  let obstacles = [];
  let shake = 0;

  function reset() {
    lane = 1;
    jump = 0;
    duck = 0;
    travel = 0;
    speed = 215;
    spawn = 0.7;
    obstacles = [];
    shake = 0;
    state = "run";
    api.setScore(0);
    overlay.hide();
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  function finish() {
    state = "over";
    api.submit(Math.floor(travel / 10));
    overlay.show({
      titleText: "Run over",
      copyText: `${Math.floor(travel / 10)} metres before the wall. The lanes only get faster.`,
      action: "Sprint again",
      onAction: reset,
    });
    draw();
  }

  function lean(dir) {
    if (state !== "run") return;
    lane = clamp(lane + dir, 0, 2);
  }

  function leap() {
    if (state !== "run" || duck > 0) return;
    jump = 0.5;
  }

  function slide() {
    if (state !== "run" || jump > 0) return;
    duck = 0.46;
  }

  function spawnObstacle() {
    const kind = Math.random() < 0.34 ? "block" : Math.random() < 0.5 ? "low" : "high";
    obstacles.push({
      x: W + 30,
      lane: Math.floor(Math.random() * 3),
      kind,
      colour: kind === "block" ? COLORS.red : kind === "low" ? COLORS.paper : "#7fc8f8",
    });
  }

  function step(dt) {
    speed = Math.min(470, speed + dt * 5.2);
    travel += speed * dt;
    jump = Math.max(0, jump - dt);
    duck = Math.max(0, duck - dt);
    shake = Math.max(0, shake - dt);

    spawn -= dt;
    if (spawn <= 0) {
      spawn = Math.max(0.42, 0.95 - travel / 9000);
      spawnObstacle();
    }

    for (const obs of obstacles) obs.x -= speed * dt;

    let hit = null;
    for (const obs of obstacles) {
      if (obs.lane !== lane) continue;
      if (obs.x > PLAYER_X - 18 && obs.x < PLAYER_X + 22) {
        const clears = (obs.kind === "low" && jump > 0) || (obs.kind === "high" && duck > 0);
        if (!clears) hit = obs;
      }
    }
    obstacles = obstacles.filter((obs) => obs.x > -40);

    const score = Math.floor(travel / 10);
    api.setScore(score);

    if (hit) {
      shake = 0.3;
      finish();
    }
  }

  function draw() {
    ctx.save();
    ctx.fillStyle = "#0b0a12";
    ctx.fillRect(0, 0, W, H);
    if (shake > 0) {
      ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
    }

    for (let i = 0; i < LANES.length; i += 1) {
      const y = LANES[i];
      ctx.strokeStyle = i === lane ? "rgba(239,193,68,0.55)" : "rgba(255,252,240,0.12)";
      ctx.lineWidth = i === lane ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(0, y + 34);
      ctx.lineTo(W, y + 34);
      ctx.stroke();
    }

    const offset = travel % 60;
    ctx.strokeStyle = "rgba(255,252,240,0.18)";
    for (let x = -offset; x < W; x += 60) {
      for (const y of LANES) {
        ctx.beginPath();
        ctx.moveTo(x, y + 40);
        ctx.lineTo(x + 24, y + 40);
        ctx.stroke();
      }
    }

    for (const obs of obstacles) {
      const y = LANES[obs.lane];
      if (obs.kind === "low") {
        ctx.fillStyle = obs.colour;
        ctx.fillRect(obs.x - 14, y + 10, 28, 20);
      } else if (obs.kind === "high") {
        ctx.fillStyle = obs.colour;
        ctx.fillRect(obs.x - 14, y - 30, 28, 14);
        ctx.fillStyle = "rgba(127,200,248,0.28)";
        ctx.fillRect(obs.x - 2, y - 16, 4, 24);
      } else {
        ctx.fillStyle = obs.colour;
        ctx.fillRect(obs.x - 13, y - 8, 26, 40);
        ctx.fillStyle = "rgba(23,19,16,0.45)";
        ctx.fillRect(obs.x - 4, y, 8, 24);
      }
    }

    const y = LANES[lane];
    const lift = jump > 0 ? 26 : 0;
    const height = duck > 0 ? 18 : 34;
    ctx.fillStyle = COLORS.paper;
    ctx.fillRect(PLAYER_X - 12, y + 34 - height - lift, 24, height);
    ctx.fillStyle = COLORS.cream;
    ctx.fillRect(PLAYER_X - 4, y + 22 - lift, 8, 8);
    ctx.fillStyle = "rgba(239,193,68,0.3)";
    ctx.fillRect(PLAYER_X - 22, y + 20 - lift, 10, 3);

    ctx.fillStyle = "rgba(255,252,240,0.7)";
    ctx.font = "11px monospace";
    ctx.textAlign = "left";
    ctx.fillText(`${Math.floor(travel / 10)} m`, 12, 20);
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255,252,240,0.4)";
    ctx.fillText("sides: switch lane   top: jump   bottom: slide", W - 12, H - 12);
    ctx.textAlign = "left";
    ctx.restore();
  }

  function loop(now) {
    const dt = Math.min((now - (last || now)) / 1000, 0.05);
    last = now;
    if (state === "run") step(dt);
    draw();
    if (state === "run") raf = requestAnimationFrame(loop);
  }

  function onKeyDown(event) {
    const key = event.key.toLowerCase();
    if (key === "arrowleft" || key === "a") lean(-1);
    else if (key === "arrowright" || key === "d") lean(1);
    else if (key === "arrowup" || key === "w" || key === " ") leap();
    else if (key === "arrowdown" || key === "s") slide();
    else return;
    event.preventDefault();
  }

  function onPointer(event) {
    if (state !== "run") return;
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * W;
    const y = ((event.clientY - rect.top) / rect.height) * H;
    if (x < W / 3) lean(-1);
    else if (x > (W * 2) / 3) lean(1);
    else if (y < H / 2) leap();
    else slide();
  }

  window.addEventListener("keydown", onKeyDown);
  canvas.addEventListener("pointerdown", onPointer);

  draw();
  overlay.show({
    titleText: "Neon Sprint",
    copyText:
      "Three lanes and something in every one. Jump the low barriers, slide under the high gates, and change lane for the walls. Arrow keys or WASD; on a phone, tap the sides to switch lanes, top to jump, bottom to slide.",
    action: "Start running",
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
      root.innerHTML = "";
    },
  };
}
