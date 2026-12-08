/* Drift Edge — one long bend, one button, and no guardrail worth trusting. */
import { clamp, makeCanvas, makeOverlay } from "./shared.js";
import { sound } from "../audio.js";

const W = 480;
const H = 380;
const CAR_Y = 252;
const ROAD_CENTRE = 240;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Drift Edge: a narrow winding road seen from above");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let worldS = 0;
  let speed = 0;
  let lat = 0;
  let latV = 0;
  let held = false;
  let state = "ready";
  let waiting = true;
  let fall = 0;
  let fallDir = 1;
  let score = 0;
  let raf = 0;
  let last = 0;
  let time = 0;

  const centre = (s) => ROAD_CENTRE + Math.sin(s * 0.0052) * 88 + Math.sin(s * 0.016 + 1.7) * 20;
  const halfWidth = (s) => Math.max(36, 61 - s * 0.0009);

  function reset() {
    worldS = 0;
    speed = 0;
    lat = 0;
    latV = 0;
    held = false;
    waiting = true;
    state = "run";
    fall = 0;
    score = 0;
    time = 0;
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
      titleText: "Over the edge",
      copyText: `${score} metres of road before the wheels found air. Hold to drift left, release to drift right — the bends push back harder the faster you go.`,
      action: "Back on the tarmac",
      onAction: reset,
    });
  }

  function step(dt) {
    time += dt;
    if (waiting) return;
    if (speed === 0) speed = 145;
    speed = Math.min(338, 145 + worldS * 0.012);
    const curvature = (centre(worldS + 9) - 2 * centre(worldS) + centre(worldS - 9)) / 81;
    const push = -curvature * speed * speed * 1.15;
    latV += ((held ? -1 : 1) * 880 + push) * dt;
    latV *= Math.pow(0.9, dt * 60);
    latV = clamp(latV, -260, 260);
    lat += latV * dt;
    worldS += speed * dt;

    if (Math.abs(lat) > halfWidth(worldS) - 11) {
      state = "fall";
      fall = 0;
      fallDir = Math.sign(lat);
      latV = 0;
      sound.fail();
      return;
    }

    const metres = Math.floor(worldS / 10);
    if (metres > score) {
      score = metres;
      api.setScore(score);
    }
  }

  function stepFall(dt) {
    fall += dt;
    lat += fallDir * 80 * dt;
    if (fall > 0.7) finish();
  }

  function roadPolygon() {
    const left = [];
    const right = [];
    for (let y = -8; y <= H + 8; y += 8) {
      const sAt = worldS + CAR_Y - y;
      const x = centre(sAt);
      const width = halfWidth(sAt);
      left.push([x - width, y]);
      right.push([x + width, y]);
    }
    return { left, right };
  }

  function drawBackground() {
    const voidGradient = ctx.createLinearGradient(0, 0, 0, H);
    voidGradient.addColorStop(0, "#121a2c");
    voidGradient.addColorStop(0.55, "#1a1424");
    voidGradient.addColorStop(1, "#0a080d");
    ctx.fillStyle = voidGradient;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255,252,240,0.05)";
    for (let i = 0; i < 26; i += 1) {
      const y = (i * 73 + ((worldS * 0.4) % 73)) % H;
      ctx.fillRect(0, y, 10, 1);
      ctx.fillRect(W - 10, (y + 140) % H, 10, 1);
    }
  }

  function drawRoad() {
    const { left, right } = roadPolygon();
    ctx.beginPath();
    ctx.moveTo(left[0][0], left[0][1]);
    for (const [x, y] of left) ctx.lineTo(x, y);
    for (let i = right.length - 1; i >= 0; i -= 1) ctx.lineTo(right[i][0], right[i][1]);
    ctx.closePath();
    const asphalt = ctx.createLinearGradient(0, 0, 0, H);
    asphalt.addColorStop(0, "#34313c");
    asphalt.addColorStop(1, "#24222b");
    ctx.fillStyle = asphalt;
    ctx.fill();

    ctx.strokeStyle = "rgba(239,193,68,0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left[0][0], left[0][1]);
    for (const [x, y] of left) ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(right[0][0], right[0][1]);
    for (const [x, y] of right) ctx.lineTo(x, y);
    ctx.stroke();

    const start = Math.floor((worldS - (H - CAR_Y) - 40) / 36) * 36;
    const end = worldS + CAR_Y + 40;
    ctx.fillStyle = "rgba(255,252,240,0.55)";
    for (let s = start; s < end; s += 36) {
      const y = CAR_Y + (worldS - s);
      const x = centre(s);
      const dx = centre(s + 6) - centre(s - 6);
      const angle = Math.atan2(-12, dx);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillRect(-1.6, -7, 3.2, 14);
      ctx.restore();
    }

    ctx.fillStyle = "rgba(255,252,240,0.2)";
    for (let s = Math.floor((worldS - 200) / 90) * 90; s < worldS + 300; s += 90) {
      const y = CAR_Y + (worldS - s);
      const x = centre(s);
      const width = halfWidth(s);
      ctx.fillRect(x - width - 12, y, 3, 12);
      ctx.fillRect(x + width + 9, y, 3, 12);
    }
  }

  function drawCar() {
    const x = centre(worldS) + lat;
    const heading = Math.atan2(centre(worldS + 12) - centre(worldS - 12), 24);
    let tilt = heading * 0.55 + latV * 0.0007;
    if (state === "fall") tilt += fallDir * fall * 2.4;
    const y = CAR_Y + (state === "fall" ? fall * fall * 90 : 0);

    ctx.save();
    ctx.globalAlpha = state === "fall" ? Math.max(0, 1 - fall * 1.2) : 1;
    ctx.translate(x, y);
    ctx.rotate(tilt);

    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.ellipse(2, 5, 16, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#14110e";
    ctx.fillRect(-15, -18, 7, 12);
    ctx.fillRect(8, -18, 7, 12);
    ctx.fillRect(-15, 7, 7, 12);
    ctx.fillRect(8, 7, 7, 12);

    ctx.fillStyle = "#EFC144";
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(14, -12);
    ctx.lineTo(14, 18);
    ctx.lineTo(-14, 18);
    ctx.lineTo(-14, -12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#2036DE";
    ctx.fillRect(-9, -8, 18, 12);
    ctx.fillStyle = "rgba(255,252,240,0.85)";
    ctx.fillRect(-8, -6, 16, 2);
    ctx.fillStyle = "rgba(255,252,240,0.9)";
    ctx.fillRect(-10, -20, 5, 3);
    ctx.fillRect(5, -20, 5, 3);
    ctx.fillStyle = "#D93A2B";
    ctx.fillRect(-10, 17, 5, 2);
    ctx.fillRect(5, 17, 5, 2);
    ctx.restore();
  }

  function draw() {
    drawBackground();
    drawRoad();
    drawCar();

    ctx.fillStyle = "rgba(255,252,240,0.82)";
    ctx.font = "bold 16px monospace";
    ctx.fillText(`${score} m`, 16, 28);
    ctx.fillStyle = "rgba(255,252,240,0.35)";
    ctx.font = "9px monospace";
    ctx.fillText("DISTANCE", 16, 42);

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255,252,240,0.42)";
    ctx.fillText(`${Math.round(speed)} km/h`, W - 16, 28);
    ctx.fillStyle = held ? "rgba(239,193,68,0.85)" : "rgba(255,252,240,0.28)";
    ctx.fillText(held ? "DRIFT LEFT" : "DRIFT RIGHT", W - 16, 42);
    ctx.textAlign = "left";

    if (state === "fall") {
      ctx.fillStyle = `rgba(217,58,43,${Math.min(0.28, fall * 0.3)})`;
      ctx.fillRect(0, 0, W, H);
    }

    if (waiting && state === "run") {
      ctx.fillStyle = "rgba(12,10,16,0.72)";
      ctx.fillRect(60, 106, W - 120, 58);
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(239,193,68,0.9)";
      ctx.font = "bold 18px monospace";
      ctx.fillText("HOLD TO START", W / 2, 128);
      ctx.fillStyle = "rgba(255,252,240,0.55)";
      ctx.font = "10px monospace";
      ctx.fillText("HOLD TO DRIFT LEFT · RELEASE TO DRIFT RIGHT", W / 2, 148);
      ctx.textAlign = "left";
    }

    if (!waiting && time < 4 && state === "run") {
      ctx.textAlign = "center";
      ctx.fillStyle = `rgba(255,252,240,${Math.max(0, 0.65 - time * 0.15)})`;
      ctx.font = "10px monospace";
      ctx.fillText("HOLD TO DRIFT LEFT · RELEASE TO DRIFT RIGHT", W / 2, H - 20);
      ctx.textAlign = "left";
    }
  }

  function loop(now) {
    const dt = Math.min((now - (last || now)) / 1000, 0.033);
    last = now;
    if (state === "run") step(dt);
    else if (state === "fall") stepFall(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  function onDown(event) {
    if (state !== "run") return;
    event.preventDefault();
    waiting = false;
    held = true;
    canvas.setPointerCapture?.(event.pointerId);
  }

  function onUp(event) {
    if (event) event.preventDefault();
    held = false;
  }

  function onKeyDown(event) {
    if (event.key === " " || event.key === "ArrowLeft" || event.key === "a" || event.key === "ArrowUp") {
      event.preventDefault();
      waiting = false;
      held = true;
    }
  }

  function onKeyUp(event) {
    if (event.key === " " || event.key === "ArrowLeft" || event.key === "a" || event.key === "ArrowUp") {
      held = false;
    }
  }

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  draw();
  overlay.show({
    titleText: "Drift Edge",
    copyText:
      "Touch or hold space to pull away, then hold to drift left and release to drift right. Once moving, the car never stops accelerating, and the road never apologises for its bends. Keep both wheels inside the yellow lines; the faster you go, the harder the corners push.",
    action: "Pull away",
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
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      root.innerHTML = "";
    },
  };
}
