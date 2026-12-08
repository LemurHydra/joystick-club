/* Drift Track — three laps of an oval, checkpoints in order, best lap on the card. */
import { makeCanvas, makeOverlay, COLORS, clamp } from "./shared.js";

const W = 520;
const H = 360;
const CX = W / 2;
const CY = H / 2;
const RX = 186;
const RY = 124;
const LAPS = 3;
const GATES = 8;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Drift Track: a top-down racing oval");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  const gates = Array.from({ length: GATES }, (_, i) => {
    const angle = (i / GATES) * Math.PI * 2;
    return { x: CX + Math.cos(angle) * RX, y: CY + Math.sin(angle) * RY, angle };
  });

  let car = { x: 0, y: 0, angle: 0, speed: 0 };
  let next = 0;
  let lapStart = 0;
  let lap = 1;
  let bestLap = null;
  let clock = 0;
  let playing = false;
  let raf = 0;
  let last = 0;
  const keys = new Set();

  function placeCar() {
    const gate = gates[0];
    car = {
      x: gate.x,
      y: gate.y,
      angle: gate.angle + Math.PI / 2,
      speed: 0,
    };
    next = 1;
    lap = 1;
    lapStart = 0;
    bestLap = null;
    clock = 0;
  }

  function paintHud() {
    api.setScore(lap);
  }

  function draw() {
    ctx.fillStyle = "#12211a";
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "#26262a";
    ctx.lineWidth = 68;
    ctx.beginPath();
    ctx.ellipse(CX, CY, RX, RY, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#3a3a40";
    ctx.lineWidth = 64;
    ctx.stroke();

    ctx.setLineDash([12, 14]);
    ctx.strokeStyle = "rgba(255,252,240,0.32)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(CX, CY, RX, RY, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    gates.forEach((gate, index) => {
      ctx.strokeStyle = index === next ? COLORS.paper : "rgba(255,252,240,0.18)";
      ctx.lineWidth = index === next ? 4 : 2;
      ctx.beginPath();
      ctx.arc(gate.x, gate.y, index === next ? 15 : 8, 0, Math.PI * 2);
      ctx.stroke();
    });

    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    ctx.fillStyle = COLORS.red;
    ctx.fillRect(-11, -7, 22, 14);
    ctx.fillStyle = COLORS.cream;
    ctx.fillRect(-3, -5, 7, 10);
    ctx.restore();

    ctx.fillStyle = "rgba(255,252,240,0.8)";
    ctx.font = "12px monospace";
    const lapTime = ((clock - lapStart) / 1000).toFixed(2);
    ctx.fillText(`LAP ${Math.min(lap, LAPS)}/${LAPS}   ${lapTime}s${bestLap ? `   BEST ${bestLap.toFixed(2)}s` : ""}`, 10, H - 12);
  }

  function finish() {
    playing = false;
    if (bestLap !== null) api.submit(Number(bestLap.toFixed(2)));
    overlay.show({
      titleText: "Three laps done",
      copyText: bestLap === null ? "Three laps of the oval." : `Best lap ${bestLap.toFixed(2)} seconds.`,
      action: "Race again",
      onAction: reset,
    });
  }

  function step(now) {
    const dt = Math.min(now - (last || now), 40) / 1000;
    last = now;

    if (playing) {
      clock += dt * 1000;
      const throttle = keys.has("up") ? 250 : 0;
      const brake = keys.has("down") ? 320 : 0;
      car.speed += throttle * dt;
      if (brake) car.speed -= brake * dt;
      car.speed *= 1 - 1.1 * dt;
      car.speed = clamp(car.speed, -70, 230);

      const steer = (keys.has("left") ? -1 : 0) + (keys.has("right") ? 1 : 0);
      if (steer) car.angle += steer * 2.6 * dt * clamp(Math.abs(car.speed) / 70, 0.25, 1);

      car.x += Math.cos(car.angle) * car.speed * dt;
      car.y += Math.sin(car.angle) * car.speed * dt;

      const nx = (car.x - CX) / RX;
      const ny = (car.y - CY) / RY;
      const off = Math.abs(Math.hypot(nx, ny) - 1);
      if (off > 0.26) car.speed *= 1 - 1.6 * dt;

      const gate = gates[next];
      if (Math.hypot(car.x - gate.x, car.y - gate.y) < 26) {
        next += 1;
        if (next >= GATES) {
          next = 0;
          const lapTime = (clock - lapStart) / 1000;
          if (bestLap === null || lapTime < bestLap) bestLap = lapTime;
          lapStart = clock;
          lap += 1;
          paintHud();
          if (lap > LAPS) finish();
        }
      }
    }

    draw();
    raf = requestAnimationFrame(step);
  }

  const keyMap = {
    ArrowUp: "up",
    KeyW: "up",
    ArrowDown: "down",
    KeyS: "down",
    ArrowLeft: "left",
    KeyA: "left",
    ArrowRight: "right",
    KeyD: "right",
  };

  function onKeyDown(event) {
    const action = keyMap[event.key] || keyMap[event.code];
    if (!action) return;
    if (playing) event.preventDefault();
    keys.add(action);
  }

  function onKeyUp(event) {
    const action = keyMap[event.key] || keyMap[event.code];
    if (action) keys.delete(action);
  }

  function onPointer(event) {
    if (!playing) return;
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * W;
    const y = ((event.clientY - rect.top) / rect.height) * H;
    const want = Math.atan2(y - car.y, x - car.x);
    let diff = want - car.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    car.angle += clamp(diff, -0.16, 0.16);
    car.speed = clamp(car.speed + 12, 0, 200);
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("pointerdown", onPointer);

  function reset() {
    placeCar();
    keys.clear();
    playing = true;
    overlay.hide();
    paintHud();
  }

  placeCar();
  paintHud();
  draw();
  raf = requestAnimationFrame(step);

  overlay.show({
    titleText: "Drift Track",
    copyText: "Hold up to accelerate, left and right to steer, down to brake. Pass the glowing checkpoint, then the rest of the gates in order, three laps. Your best lap is the score.",
    action: "Start the engine",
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
      canvas.removeEventListener("pointerdown", onPointer);
      keys.clear();
      root.innerHTML = "";
    },
  };
}
