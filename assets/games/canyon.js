/* Canyon Run — hold to climb, let go to fall, and do not kiss the rock. */
import { makeCanvas, makeOverlay, COLORS, clamp } from "./shared.js";

const W = 480;
const H = 340;
const PX = 104;
const RADIUS = 9;
const GRAVITY = 660;
const THRUST = -1380;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Canyon Run: a flier threading a scrolling cave");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let world = 0;
  let y = H / 2;
  let vy = 0;
  let speed = 96;
  let metres = 0;
  let playing = false;
  let thrusting = false;
  let raf = 0;
  let last = 0;

  function gapAt(x) {
    const centre = H / 2 + Math.sin(x * 0.0045) * 50 + Math.sin(x * 0.0121) * 20;
    const gap = 142 - Math.min(56, (x / 2400) * 56);
    return { top: centre - gap / 2, bottom: centre + gap / 2 };
  }

  function reset() {
    world = 0;
    y = H / 2;
    vy = 0;
    speed = 96;
    metres = 0;
    thrusting = false;
    playing = true;
    overlay.hide();
    api.setScore(0);
  }

  function crash() {
    if (!playing) return;
    playing = false;
    thrusting = false;
    api.submit(metres);
    overlay.show({
      titleText: "Into the rock",
      copyText: `${metres} metres of cave. The walls always win in the end.`,
      action: "Fly again",
      onAction: reset,
    });
  }

  function draw() {
    ctx.fillStyle = "#0d1418";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#241a11";
    for (let x = 0; x < W; x += 6) {
      const gap = gapAt(world + x);
      ctx.fillRect(x, 0, 6, gap.top);
      ctx.fillRect(x, gap.bottom, 6, H - gap.bottom);
    }

    ctx.fillStyle = "rgba(239,193,68,0.18)";
    for (let x = 0; x < W; x += 6) {
      const gap = gapAt(world + x);
      ctx.fillRect(x, gap.top - 4, 6, 4);
      ctx.fillRect(x, gap.bottom, 6, 4);
    }

    ctx.save();
    ctx.translate(PX, y);
    ctx.rotate(clamp(vy / 700, -0.5, 0.7));
    ctx.fillStyle = COLORS.paper;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(-9, 8);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-9, -8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.red;
    ctx.beginPath();
    ctx.arc(-10, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "rgba(255,252,240,0.78)";
    ctx.font = "12px monospace";
    ctx.fillText(`${metres} m`, 10, H - 10);
  }

  function step(now) {
    const dt = Math.min(now - (last || now), 40) / 1000;
    last = now;

    if (playing) {
      vy += (thrusting ? THRUST : GRAVITY) * dt;
      vy = clamp(vy, -310, 310);
      y += vy * dt;
      speed = 96 + Math.min(150, world / 26);
      world += speed * dt;
      metres = Math.floor(world / 12);
      api.setScore(metres);

      const gap = gapAt(world + PX);
      if (y - RADIUS < gap.top || y + RADIUS > gap.bottom) crash();
    }

    draw();
    raf = requestAnimationFrame(step);
  }

  const isThrustKey = (event) =>
    event.key === "ArrowUp" || event.code === "KeyW" || event.key === " " || event.code === "Space";

  function onKeyDown(event) {
    if (!isThrustKey(event)) return;
    if (playing) event.preventDefault();
    thrusting = true;
  }

  function onKeyUp(event) {
    if (isThrustKey(event)) thrusting = false;
  }

  function onPointerDown(event) {
    event.preventDefault();
    thrusting = true;
  }

  function onPointerUp() {
    thrusting = false;
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("pointerleave", onPointerUp);

  draw();
  raf = requestAnimationFrame(step);

  overlay.show({
    titleText: "Canyon Run",
    copyText: "Hold space, the up arrow or your finger to fire the thruster. Gravity does the rest. Every metre of cave counts, and the corridor gets tighter the further you fly.",
    action: "Take off",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      playing = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("pointerleave", onPointerUp);
      root.innerHTML = "";
    },
  };
}
