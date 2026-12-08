/* Cannon Shot — pick an angle, pick a power, mind the wind, five shots. */
import { makeCanvas, makeOverlay, COLORS, clamp } from "./shared.js";

const W = 560;
const H = 300;
const GROUND = 252;
const ORIGIN = { x: 48, y: GROUND - 8 };
const GRAVITY = 780;
const SHOTS = 5;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "can";
  wrap.innerHTML = `
    <div class="can__hud">
      <span class="can__stat"><span>Shots left</span><strong data-shots>5</strong></span>
      <span class="can__stat"><span>Hits</span><strong data-hits>0</strong></span>
      <span class="can__stat"><span>Wind</span><strong data-wind>0</strong></span>
    </div>
    <div class="can__mount" data-mount></div>
    <div class="can__controls">
      <label class="can__field">Angle <strong data-angle>45</strong>°
        <input type="range" min="15" max="80" step="1" value="45" data-angle-input />
      </label>
      <label class="can__field">Power <strong data-power>60</strong>
        <input type="range" min="30" max="100" step="1" value="60" data-power-input />
      </label>
      <button type="button" class="can__fire" data-fire>Fire</button>
    </div>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const mount = wrap.querySelector("[data-mount]");
  const shotsEl = wrap.querySelector("[data-shots]");
  const hitsEl = wrap.querySelector("[data-hits]");
  const windEl = wrap.querySelector("[data-wind]");
  const angleOut = wrap.querySelector("[data-angle]");
  const powerOut = wrap.querySelector("[data-power]");
  const angleInput = wrap.querySelector("[data-angle-input]");
  const powerInput = wrap.querySelector("[data-power-input]");
  const fireBtn = wrap.querySelector("[data-fire]");

  const canvas = makeCanvas(mount, W, H, "Cannon Shot: trajectory range");
  const ctx = canvas.getContext("2d");

  let shots = SHOTS;
  let hits = 0;
  let wind = 0;
  let zone = { x: 420, w: 64 };
  let shell = null;
  let trace = [];
  let marker = null;
  let playing = false;
  let raf = 0;
  let last = 0;

  function newTarget() {
    zone = { x: 330 + Math.random() * (W - 380), w: 58 + Math.random() * 26 };
    wind = Math.round((Math.random() * 2 - 1) * 110);
    windEl.textContent = wind === 0 ? "calm" : `${wind > 0 ? "→" : "←"} ${Math.abs(wind)}`;
  }

  function paintHud() {
    shotsEl.textContent = String(shots);
    hitsEl.textContent = String(hits);
    api.setScore(hits);
  }

  function draw() {
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
    sky.addColorStop(0, "#101b26");
    sky.addColorStop(1, "#1c2b2a");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#221a12";
    ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = "rgba(239,193,68,0.35)";
    ctx.fillRect(0, GROUND, W, 2);

    ctx.fillStyle = "rgba(47,155,88,0.55)";
    ctx.fillRect(zone.x, GROUND - 6, zone.w, 6);
    ctx.strokeStyle = "#2f9b58";
    ctx.lineWidth = 2;
    ctx.strokeRect(zone.x, GROUND - 26, zone.w, 26);

    ctx.fillStyle = COLORS.cream;
    ctx.beginPath();
    ctx.arc(ORIGIN.x, ORIGIN.y, 9, 0, Math.PI * 2);
    ctx.fill();

    const angle = (Number(angleInput.value) * Math.PI) / 180;
    ctx.strokeStyle = COLORS.paper;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(ORIGIN.x, ORIGIN.y);
    ctx.lineTo(ORIGIN.x + Math.cos(angle) * 26, ORIGIN.y - Math.sin(angle) * 26);
    ctx.stroke();

    ctx.fillStyle = "rgba(255,252,240,0.5)";
    for (const point of trace) ctx.fillRect(point.x - 1, point.y - 1, 2, 2);

    if (marker) {
      ctx.fillStyle = COLORS.red;
      ctx.fillRect(marker - 3, GROUND - 14, 6, 14);
    }

    if (shell) {
      ctx.fillStyle = COLORS.cream;
      ctx.beginPath();
      ctx.arc(shell.x, shell.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function finishShot() {
    shots -= 1;
    if (marker !== null && marker >= zone.x && marker <= zone.x + zone.w) {
      hits += 1;
    }
    paintHud();
    shell = null;
    if (shots <= 0) {
      playing = false;
      fireBtn.disabled = true;
      api.submit(hits);
      overlay.show({
        titleText: "Out of shells",
        copyText: `${hits} of ${SHOTS} shots landed in the zone.`,
        action: "Reload",
        onAction: reset,
      });
      return;
    }
    newTarget();
    fireBtn.disabled = false;
  }

  function fire() {
    if (!playing || shell) return;
    const angle = (Number(angleInput.value) * Math.PI) / 180;
    const speed = Number(powerInput.value) * 7.4;
    shell = {
      x: ORIGIN.x,
      y: ORIGIN.y,
      vx: Math.cos(angle) * speed,
      vy: -Math.sin(angle) * speed,
    };
    trace = [];
    marker = null;
    fireBtn.disabled = true;
  }

  function step(now) {
    const dt = Math.min(now - (last || now), 40) / 1000;
    last = now;

    if (shell) {
      const sub = 5;
      for (let i = 0; i < sub && shell; i += 1) {
        const sdt = dt / sub;
        shell.vx += wind * sdt;
        shell.vy += GRAVITY * sdt;
        shell.x += shell.vx * sdt;
        shell.y += shell.vy * sdt;
        if (shell.y >= GROUND) {
          shell.y = GROUND;
          marker = shell.x;
          trace.push({ x: shell.x, y: shell.y });
          finishShot();
        } else if (shell.x < -20 || shell.x > W + 20) {
          const offX = clamp(shell.x, 0, W);
          shell = null;
          trace.push({ x: offX, y: GROUND });
          marker = offX;
          finishShot();
        } else {
          trace.push({ x: shell.x, y: shell.y });
          if (trace.length > 120) trace.shift();
        }
      }
    }

    draw();
    raf = requestAnimationFrame(step);
  }

  function onAngle() {
    angleOut.textContent = angleInput.value;
  }

  function onPower() {
    powerOut.textContent = powerInput.value;
  }

  function reset() {
    shots = SHOTS;
    hits = 0;
    shell = null;
    trace = [];
    marker = null;
    playing = true;
    fireBtn.disabled = false;
    newTarget();
    paintHud();
    overlay.hide();
  }

  angleInput.addEventListener("input", onAngle);
  powerInput.addEventListener("input", onPower);
  fireBtn.addEventListener("click", fire);

  paintHud();
  newTarget();
  draw();
  raf = requestAnimationFrame(step);

  overlay.show({
    titleText: "Cannon Shot",
    copyText: "Set the angle and the power, then fire at the green zone. Gravity pulls the shell down and the wind pushes it sideways, so aim off. Five shots, wind changes after each one.",
    action: "Load the cannon",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      playing = false;
      cancelAnimationFrame(raf);
      angleInput.removeEventListener("input", onAngle);
      powerInput.removeEventListener("input", onPower);
      fireBtn.removeEventListener("click", fire);
      root.innerHTML = "";
    },
  };
}
