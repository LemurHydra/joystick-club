/* Tower Stack — one tap at a time, a tower that only gets narrower. */
import { COLORS, makeCanvas, makeOverlay } from "./shared.js";

const W = 400;
const H = 520;
const FLOOR = 26;
const GROUND = 470;
const START_W = 168;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Tower Stack: a tower of sliding blocks piled toward the sky");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let state = "ready";
  let raf = 0;
  let last = 0;
  let stack = [];
  let moving = null;
  let dir = 1;
  let speed = 120;
  let cam = 0;
  let flash = 0;
  let perfectStreak = 0;
  let perfectPoints = 0;

  const score = () => stack.length - 1 + perfectPoints;

  function reset() {
    stack = [{ x: (W - START_W) / 2, w: START_W }];
    moving = { x: 20, w: START_W };
    dir = 1;
    speed = 125;
    cam = 0;
    flash = 0;
    perfectStreak = 0;
    perfectPoints = 0;
    state = "run";
    api.setScore(0);
    overlay.hide();
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  function finish() {
    state = "over";
    const floors = stack.length - 1;
    api.submit(score());
    overlay.show({
      titleText: "Tower down",
      copyText: `${floors} floor${floors === 1 ? "" : "s"}, ${perfectPoints} points of clean drops, and a breeze was enough. Perfect drops keep the width and pay extra.`,
      action: "Build again",
      onAction: reset,
    });
    draw();
  }

  function drop() {
    if (state !== "run" || !moving) return;
    const prev = stack[stack.length - 1];
    const left = Math.max(moving.x, prev.x);
    const right = Math.min(moving.x + moving.w, prev.x + prev.w);
    const width = right - left;
    if (width <= 2) {
      finish();
      return;
    }
    const perfect = Math.abs(moving.x - prev.x) < 4;
    const x = perfect ? prev.x : left;
    const w = perfect ? Math.min(START_W, width + 8) : width;
    stack.push({ x, w });
    if (perfect) {
      perfectStreak += 1;
      perfectPoints += 2 + Math.min(8, perfectStreak);
    } else {
      perfectStreak = 0;
    }
    flash = perfect ? 0.28 : 0;
    speed = Math.min(340, speed + 9);
    moving = { x: perfect ? x : width < prev.w ? left : prev.x, w };
    if (moving.x < 0) moving.x = 0;
    dir = Math.random() < 0.5 ? -1 : 1;
    api.setScore(score());
  }

  function step(dt) {
    flash = Math.max(0, flash - dt);
    if (!moving) return;
    moving.x += dir * speed * dt;
    if (moving.x <= 0) {
      moving.x = 0;
      dir = 1;
    }
    if (moving.x + moving.w >= W) {
      moving.x = W - moving.w;
      dir = -1;
    }
    const targetCam = Math.max(0, (stack.length - 7) * FLOOR);
    cam += (targetCam - cam) * Math.min(1, dt * 6);
  }

  function yFor(index) {
    return GROUND - index * FLOOR + cam;
  }

  function draw() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#121a33");
    sky.addColorStop(0.7, "#241a2c");
    sky.addColorStop(1, "#120f0c");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255,252,240,0.45)";
    ctx.font = "10px monospace";
    ctx.fillText(`${score()} pts · ${stack.length - 1} floors`, 14, 24);
    if (perfectStreak > 1) {
      ctx.fillStyle = COLORS.paper;
      ctx.fillText(`PERFECT ×${perfectStreak}`, 14, 40);
    }

    const palette = [COLORS.paper, COLORS.cream, "#7fc8f8", COLORS.red];
    for (let i = 0; i < stack.length; i += 1) {
      const block = stack[i];
      const y = yFor(i);
      if (y < -FLOOR || y > H + FLOOR) continue;
      ctx.fillStyle = palette[i % palette.length];
      ctx.fillRect(block.x, y - FLOOR, block.w, FLOOR - 2);
      ctx.fillStyle = "rgba(23,19,16,0.16)";
      ctx.fillRect(block.x, y - 5, block.w, 3);
    }

    if (moving && state === "run") {
      const y = yFor(stack.length);
      ctx.fillStyle = flash > 0 ? COLORS.cream : COLORS.paper;
      ctx.fillRect(moving.x, y - FLOOR, moving.w, FLOOR - 2);
      ctx.fillStyle = "rgba(23,19,16,0.22)";
      ctx.fillRect(moving.x, y - 5, moving.w, 3);
      ctx.fillStyle = "rgba(255,252,240,0.35)";
      ctx.fillRect(moving.x, y - FLOOR - 8, moving.w, 2);
    }

    if (flash > 0) {
      ctx.fillStyle = `rgba(239,193,68,${flash})`;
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

  function onKeyDown(event) {
    if (event.key !== " " && event.key !== "Enter" && event.key !== "ArrowDown" && event.key !== "s") return;
    event.preventDefault();
    drop();
  }

  function onPointer(event) {
    event.preventDefault();
    drop();
  }

  window.addEventListener("keydown", onKeyDown);
  canvas.addEventListener("pointerdown", onPointer);

  draw();
  overlay.show({
    titleText: "Tower Stack",
    copyText:
      "A block slides back and forth above the last one. Tap, click or press space when it hangs over the floor below. The overhang falls away; land within four pixels of the floor and the drop counts as perfect, keeping the width and scoring extra. Chain perfects for a rising bonus.",
    action: "Lay the first block",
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
