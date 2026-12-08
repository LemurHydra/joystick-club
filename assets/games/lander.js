import { makeCanvas, makeOverlay, COLORS, clamp } from "./shared.js";

const W = 480;
const H = 340;
const PAD_MIN = 60;
const PAD_MAX = 118;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Moon lander descending toward a landing pad");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  const pad = { x: 0, w: 0, y: 0 };
  const ship = { x: 0, y: 0, vx: 0, vy: 0, angle: 0, fuel: 100 };
  const keys = new Set();
  let landings = 0;
  let state = "ready";
  let frame = 0;
  let raf = 0;
  let stars = [];

  function makeTerrain() {
    pad.w = PAD_MIN + Math.random() * (PAD_MAX - PAD_MIN);
    pad.x = 40 + Math.random() * (W - 80 - pad.w);
    pad.y = H - 46 - Math.random() * 26;
    stars = Array.from({ length: 60 }, () => ({
      x: Math.random() * W,
      y: Math.random() * (H - 80),
      r: Math.random() * 1.3 + 0.3,
    }));
  }

  function placeShip() {
    ship.x = W / 2;
    ship.y = 46;
    ship.vx = 18;
    ship.vy = 0;
    ship.angle = 0;
    ship.fuel = 100;
  }

  function reset() {
    makeTerrain();
    placeShip();
    landings = 0;
    api.setScore(0);
    state = "flying";
    overlay.hide();
  }

  function nextLevel() {
    makeTerrain();
    placeShip();
    state = "flying";
    overlay.hide();
  }

  function draw() {
    ctx.fillStyle = "#0b0908";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,252,240,0.55)";
    for (const star of stars) {
      ctx.fillRect(star.x, star.y, star.r, star.r);
    }

    ctx.fillStyle = "#241f1a";
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, H - 56);
    ctx.lineTo(pad.x, H - 62);
    ctx.lineTo(pad.x, pad.y);
    ctx.lineTo(pad.x + pad.w, pad.y);
    ctx.lineTo(pad.x + pad.w, H - 62);
    ctx.lineTo(W, H - 52);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = COLORS.paper;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(pad.x, pad.y);
    ctx.lineTo(pad.x + pad.w, pad.y);
    ctx.stroke();

    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    ctx.fillStyle = COLORS.cream;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(8, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    if (keys.has("thrust") && ship.fuel > 0) {
      ctx.fillStyle = COLORS.paper;
      ctx.beginPath();
      ctx.moveTo(-3, 7);
      ctx.lineTo(3, 7);
      ctx.lineTo(0, 17 + Math.random() * 7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = "rgba(255,252,240,0.65)";
    ctx.font = "12px monospace";
    ctx.fillText(`FUEL ${Math.round(ship.fuel)}`, 12, 20);
    ctx.fillText(`V ${ship.vy.toFixed(1)}  H ${Math.abs(ship.vx).toFixed(1)}`, 12, 36);
    ctx.fillText(`LANDINGS ${landings}`, W - 108, 20);
  }

  function step() {
    frame += 1;
    if (state === "flying") {
      if (keys.has("left")) ship.angle -= 0.075;
      if (keys.has("right")) ship.angle += 0.075;
      if (keys.has("thrust") && ship.fuel > 0) {
        ship.vx += Math.sin(ship.angle) * 0.12;
        ship.vy -= Math.cos(ship.angle) * 0.12;
        ship.fuel = Math.max(0, ship.fuel - 0.45);
      }
      ship.vy += 0.028;
      ship.vx *= 0.999;
      ship.x = clamp(ship.x + ship.vx * 0.35, 0, W);
      ship.y += ship.vy * 0.35;

      if (ship.x <= 1 || ship.x >= W - 1) ship.vx *= -0.4;

      const onPad = ship.x > pad.x + 4 && ship.x < pad.x + pad.w - 4;
      const groundY = onPad ? pad.y : H - 52;
      if (ship.y >= groundY - 4) {
        const upright = Math.abs(Math.atan2(Math.sin(ship.angle), Math.cos(ship.angle))) < 0.32;
        if (onPad && ship.vy < 1.5 && Math.abs(ship.vx) < 0.9 && upright) {
          landings += 1;
          state = "landed";
          api.setScore(landings);
          api.submit(landings);
          overlay.show({
            titleText: "Touchdown",
            copyText: `Fuel to spare: ${Math.round(ship.fuel)}. The next pad is somewhere else.`,
            action: "Next descent",
            onAction: nextLevel,
          });
        } else {
          state = "crashed";
          overlay.show({
            titleText: "Crashed",
            copyText: onPad
              ? "You hit the pad too hard or too tilted. Land slow and upright."
              : "You missed the pad. Aim for the lit strip.",
            action: "Try again",
            onAction: reset,
          });
        }
      }
      if (ship.y < -40) ship.y = -40;
    }
    draw();
    raf = requestAnimationFrame(step);
  }

  const keyMap = {
    ArrowLeft: "left",
    ArrowRight: "right",
    ArrowUp: "thrust",
    " ": "thrust",
    KeyA: "left",
    KeyD: "right",
    KeyW: "thrust",
  };

  function onKey(event, down) {
    const action = keyMap[event.key] || keyMap[event.code];
    if (!action) return;
    if (state === "flying") event.preventDefault();
    if (down) keys.add(action);
    else keys.delete(action);
  }
  const down = (event) => onKey(event, true);
  const up = (event) => onKey(event, false);
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);

  const pointers = new Map();
  canvas.addEventListener("pointerdown", (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const action = y < rect.height * 0.45 ? "thrust" : x < rect.width / 2 ? "left" : "right";
    pointers.set(event.pointerId, action);
    keys.add(action);
  });
  canvas.addEventListener("pointerup", (event) => {
    if (!pointers.has(event.pointerId)) return;
    keys.delete(pointers.get(event.pointerId));
    pointers.delete(event.pointerId);
  });

  makeTerrain();
  placeShip();
  state = "ready";
  api.setScore(0);
  raf = requestAnimationFrame(step);

  overlay.show({
    titleText: "Moon Lander",
    copyText: "Left and right tilt the lander, up fires the engine. Set down on the lit pad slowly and upright. Fuel is short.",
    action: "Begin descent",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      root.innerHTML = "";
    },
  };
}
