/* Break Point — nine balls, six pockets, one drag of the cue. */
import { COLORS, clamp, makeCanvas, makeOverlay, roundedRect } from "./shared.js";
import { sound } from "../audio.js";

const W = 480;
const H = 300;
const MIN = 22;
const MAX_X = W - 22;
const MAX_Y = H - 22;
const R = 8.4;
const POCKET_R = 15;
const POCKETS = [
  { x: 26, y: 26 },
  { x: 240, y: 21 },
  { x: 454, y: 26 },
  { x: 26, y: 274 },
  { x: 240, y: 279 },
  { x: 454, y: 274 },
];

const COLOURS = [
  "#EFC144",
  "#2036DE",
  "#D93A2B",
  "#FFFCF0",
  "#B06AD9",
  "#6FBF73",
  "#E08A3C",
  "#7FC8F8",
  "#14110E",
];

const RACK = [
  [0, 0],
  [-15, -9],
  [-15, 9],
  [-30, -18],
  [-30, 0],
  [-30, 18],
  [-45, -9],
  [-45, 9],
  [-60, 0],
];

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Break Point: a pool table racked for nine balls");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let balls = [];
  let shots = 0;
  let potted = 0;
  let state = "ready";
  let angle = 0;
  let power = 0.55;
  let aiming = false;
  let moved = false;
  let downX = 0;
  let downY = 0;
  let message = "";
  let messageAge = 0;
  let raf = 0;
  let last = 0;

  function rack() {
    balls = [];
    RACK.forEach(([ox, oy], index) => {
      balls.push({
        x: 345 + ox,
        y: 150 + oy,
        vx: 0,
        vy: 0,
        r: R,
        colour: COLOURS[index],
        number: index + 1,
        cue: false,
        potted: false,
      });
    });
    balls.push({ x: 120, y: 150, vx: 0, vy: 0, r: R, colour: "#FFFCF0", number: 0, cue: true, potted: false });
  }

  function reset() {
    rack();
    shots = 0;
    potted = 0;
    angle = 0;
    power = 0.55;
    aiming = false;
    moved = false;
    message = "";
    messageAge = 0;
    state = "aim";
    api.setScore(0);
    overlay.hide();
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  function cueBall() {
    return balls.find((ball) => ball.cue);
  }

  function speedOf(ball) {
    return Math.hypot(ball.vx, ball.vy);
  }

  function moving() {
    return balls.some((ball) => !ball.potted && speedOf(ball) > 5);
  }

  function say(text) {
    message = text;
    messageAge = 0;
  }

  function shoot() {
    const cue = cueBall();
    if (state !== "aim" || !cue || cue.potted || moving()) return;
    const speed = 190 + power * 610;
    cue.vx = Math.cos(angle) * speed;
    cue.vy = Math.sin(angle) * speed;
    shots += 1;
    api.setScore(shots);
    state = "rolling";
    sound.click();
    if (shots === 1) say("Break");
  }

  function pot(ball) {
    ball.potted = true;
    ball.vx = 0;
    ball.vy = 0;
    if (!ball.cue) {
      potted += 1;
      sound.tick(potted);
      say(`${potted} of 9 down`);
    }
  }

  function respotCue() {
    const cue = cueBall();
    cue.potted = false;
    cue.vx = 0;
    cue.vy = 0;
    const spots = [150, 130, 110, 90, 70, 190, 170, 210, 120, 80];
    for (const y of spots) {
      for (let x = 120; x >= 60; x -= 12) {
        const clear = balls.every(
          (ball) => ball === cue || ball.potted || Math.hypot(ball.x - x, ball.y - y) > R * 2.2,
        );
        if (clear) {
          cue.x = x;
          cue.y = y;
          return;
        }
      }
    }
    cue.x = 120;
    cue.y = 150;
  }

  function settle() {
    for (const ball of balls) {
      if (ball.potted) continue;
      if (speedOf(ball) < 5) {
        ball.vx = 0;
        ball.vy = 0;
      }
    }
    if (temperature() > 5) return;
    let scratched = false;
    if (cueBall().potted) {
      scratched = true;
      respotCue();
    }
    if (potted >= 9) {
      finish();
      return;
    }
    state = "aim";
    if (scratched) say("Scratch — cue ball back on the spot");
  }

  function temperature() {
    let fastest = 0;
    for (const ball of balls) {
      if (!ball.potted) fastest = Math.max(fastest, speedOf(ball));
    }
    return fastest;
  }

  function finish() {
    if (state === "over") return;
    state = "over";
    api.submit(shots);
    const rating =
      shots <= 9 ? "A clean rack — the table barely saw you." : shots <= 15 ? "Steady potting, a few loose leaves." : "A long afternoon, but every ball found a pocket.";
    overlay.show({
      titleText: "Table cleared",
      copyText: `Nine balls in ${shots} shot${shots === 1 ? "" : "s"}. ${rating}`,
      action: "Rack them again",
      onAction: reset,
    });
  }

  function pocketCheck() {
    for (const ball of balls) {
      if (ball.potted) continue;
      for (const pocket of POCKETS) {
        if (Math.hypot(ball.x - pocket.x, ball.y - pocket.y) < POCKET_R) {
          pot(ball);
          break;
        }
      }
    }
  }

  function cushions() {
    for (const ball of balls) {
      if (ball.potted) continue;
      if (ball.x < MIN + R) {
        ball.x = MIN + R;
        ball.vx = Math.abs(ball.vx) * 0.82;
      } else if (ball.x > MAX_X - R) {
        ball.x = MAX_X - R;
        ball.vx = -Math.abs(ball.vx) * 0.82;
      }
      if (ball.y < MIN + R) {
        ball.y = MIN + R;
        ball.vy = Math.abs(ball.vy) * 0.82;
      } else if (ball.y > MAX_Y - R) {
        ball.y = MAX_Y - R;
        ball.vy = -Math.abs(ball.vy) * 0.82;
      }
    }
  }

  function collide() {
    for (let i = 0; i < balls.length; i += 1) {
      const a = balls[i];
      if (a.potted) continue;
      for (let j = i + 1; j < balls.length; j += 1) {
        const b = balls[j];
        if (b.potted) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy) || 0.001;
        const overlap = a.r + b.r - distance;
        if (overlap <= 0) continue;
        const nx = dx / distance;
        const ny = dy / distance;
        a.x -= nx * overlap * 0.5;
        a.y -= ny * overlap * 0.5;
        b.x += nx * overlap * 0.5;
        b.y += ny * overlap * 0.5;
        const relative = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (relative >= 0) continue;
        const impulse = (-1.96 * relative) / 2;
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        b.vx += impulse * nx;
        b.vy += impulse * ny;
      }
    }
  }

  function step(dt) {
    let fastest = 0;
    for (const ball of balls) {
      if (!ball.potted) fastest = Math.max(fastest, speedOf(ball));
    }
    const steps = Math.max(1, Math.ceil((fastest * dt) / 3.5));
    const sdt = dt / steps;
    const drag = Math.pow(0.992, sdt * 60);

    for (let stepIndex = 0; stepIndex < steps; stepIndex += 1) {
      for (const ball of balls) {
        if (ball.potted) continue;
        ball.x += ball.vx * sdt;
        ball.y += ball.vy * sdt;
        ball.vx *= drag;
        ball.vy *= drag;
      }
      pocketCheck();
      for (let pass = 0; pass < 2; pass += 1) {
        cushions();
        collide();
      }
      if (!moving()) break;
    }
    if (!moving()) settle();
  }

  function rayDistance() {
    const cue = cueBall();
    if (!cue) return 0;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let best = 620;
    for (const ball of balls) {
      if (ball.cue || ball.potted) continue;
      const ox = ball.x - cue.x;
      const oy = ball.y - cue.y;
      const along = ox * dx + oy * dy;
      if (along <= 0) continue;
      const perpSq = ox * ox + oy * oy - along * along;
      const reach = (ball.r + R) * (ball.r + R);
      if (perpSq > reach) continue;
      const hit = along - Math.sqrt(reach - perpSq);
      if (hit > 0 && hit < best) best = hit;
    }
    const wallX = dx > 0 ? (MAX_X - R - cue.x) / dx : dx < 0 ? (MIN + R - cue.x) / dx : Infinity;
    const wallY = dy > 0 ? (MAX_Y - R - cue.y) / dy : dy < 0 ? (MIN + R - cue.y) / dy : Infinity;
    return Math.max(0, Math.min(best, wallX, wallY));
  }

  function drawTable() {
    const frame = ctx.createLinearGradient(0, 0, 0, H);
    frame.addColorStop(0, "#3a2b1c");
    frame.addColorStop(1, "#241a11");
    ctx.fillStyle = frame;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#1d5a45";
    roundedRect(ctx, MIN, MIN, MAX_X - MIN, MAX_Y - MIN, 12);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,252,240,0.14)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "rgba(0,0,0,0.18)";
    roundedRect(ctx, MIN + 8, MIN + 8, MAX_X - MIN - 16, MAX_Y - MIN - 16, 8);
    ctx.fill();

    for (const pocket of POCKETS) {
      ctx.fillStyle = "#080604";
      ctx.beginPath();
      ctx.arc(pocket.x, pocket.y, POCKET_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(239,193,68,0.3)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(255,252,240,0.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(120, 150, 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawBall(ball) {
    if (ball.potted) return;
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(ball.x + 1.5, ball.y + 2.4, ball.r, ball.r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    const sheen = ctx.createRadialGradient(ball.x - 3, ball.y - 3, 1, ball.x, ball.y, ball.r);
    sheen.addColorStop(0, "rgba(255,255,255,0.75)");
    sheen.addColorStop(0.32, "rgba(255,255,255,0.12)");
    sheen.addColorStop(1, "rgba(0,0,0,0.28)");
    ctx.fillStyle = ball.colour;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = sheen;
    ctx.fill();
    if (ball.cue) {
      ctx.strokeStyle = "rgba(32,54,222,0.75)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r - 1.4, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = ball.number >= 8 ? "#14110e" : "rgba(20,17,14,0.78)";
      if (ball.number === 4 || ball.number === 8 || ball.number === 1) ctx.fillStyle = "#14110e";
      ctx.font = "bold 8px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(ball.number), ball.x, ball.y + 0.5);
      ctx.textBaseline = "alphabetic";
      ctx.textAlign = "left";
    }
    ctx.restore();
  }

  function drawAim() {
    const cue = cueBall();
    if (!cue || cue.potted) return;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const distance = rayDistance();

    for (let step = 18; step < distance; step += 13) {
      const alpha = 0.55 * (1 - step / Math.max(distance, 1));
      ctx.fillStyle = `rgba(255,252,240,${0.18 + alpha})`;
      ctx.beginPath();
      ctx.arc(cue.x + dx * step, cue.y + dy * step, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (distance > 18) {
      ctx.strokeStyle = "rgba(239,193,68,0.65)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cue.x + dx * distance, cue.y + dy * distance, R, 0, Math.PI * 2);
      ctx.stroke();
    }

    const back = 13 + power * 30;
    ctx.strokeStyle = "#d9b06a";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cue.x - dx * back, cue.y - dy * back);
    ctx.lineTo(cue.x - dx * (back + 76), cue.y - dy * (back + 76));
    ctx.stroke();
    ctx.strokeStyle = "#f6e6c4";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cue.x - dx * back, cue.y - dy * back);
    ctx.lineTo(cue.x - dx * (back + 76), cue.y - dy * (back + 76));
    ctx.stroke();
    ctx.fillStyle = "#2036DE";
    ctx.beginPath();
    ctx.arc(cue.x - dx * (back + 2), cue.y - dy * (back + 2), 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255,252,240,0.5)";
    ctx.font = "11px monospace";
    ctx.fillText("POWER", 14, H - 24);
    ctx.fillStyle = "rgba(255,252,240,0.16)";
    ctx.fillRect(14, H - 18, 90, 4);
    ctx.fillStyle = COLORS.paper;
    ctx.fillRect(14, H - 18, 90 * power, 4);
  }

  function draw() {
    drawTable();
    for (const ball of balls) drawBall(ball);
    if (state === "aim") drawAim();

    ctx.fillStyle = "rgba(255,252,240,0.55)";
    ctx.font = "12px monospace";
    ctx.fillText(`${shots} shots · ${potted}/9 down`, 14, 17);
    if (messageAge < 2.4 && message) {
      ctx.textAlign = "right";
      ctx.fillStyle = `rgba(239,193,68,${Math.min(1, 2.4 - messageAge)})`;
      ctx.fillText(message, W - 14, 15);
      ctx.textAlign = "left";
    }

    if (state === "aim" && shots === 0) {
      ctx.fillStyle = "rgba(255,252,240,0.38)";
      ctx.font = "11px monospace";
      ctx.textAlign = "center";
      ctx.fillText("DRAG TO AIM · RELEASE TO SHOOT", W / 2, H - 12);
      ctx.textAlign = "left";
    }
  }

  function loop(now) {
    const dt = Math.min((now - (last || now)) / 1000, 0.033);
    last = now;
    messageAge += dt;
    if (state === "rolling") step(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * H,
    };
  }

  function aimAt(x, y) {
    const cue = cueBall();
    if (!cue) return;
    const dx = x - cue.x;
    const dy = y - cue.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 4) return;
    angle = Math.atan2(dy, dx);
    power = clamp(distance / 170, 0.08, 1);
  }

  function onDown(event) {
    if (state !== "aim") return;
    event.preventDefault();
    aiming = true;
    moved = false;
    const p = point(event);
    downX = p.x;
    downY = p.y;
    canvas.setPointerCapture?.(event.pointerId);
    aimAt(p.x, p.y);
  }

  function onMove(event) {
    if (!aiming) return;
    const p = point(event);
    if (Math.hypot(p.x - downX, p.y - downY) > 6) moved = true;
    aimAt(p.x, p.y);
  }

  function onUp(event) {
    if (!aiming) return;
    aiming = false;
    event.preventDefault();
    if (moved) shoot();
  }

  function onCancel() {
    aiming = false;
    moved = false;
  }

  const KEYS = { arrowleft: -1, a: -1, arrowright: 1, d: 1 };

  function onKeyDown(event) {
    const key = event.key.toLowerCase();
    if (state === "aim" && KEYS[key]) {
      event.preventDefault();
      angle += KEYS[key] * 0.035;
      return;
    }
    if (state === "aim" && (key === "arrowup" || key === "w")) {
      event.preventDefault();
      power = clamp(power + 0.035, 0.08, 1);
      return;
    }
    if (state === "aim" && (key === "arrowdown" || key === "s")) {
      event.preventDefault();
      power = clamp(power - 0.035, 0.08, 1);
      return;
    }
    if (key === " " || key === "enter") {
      event.preventDefault();
      shoot();
    }
  }

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onCancel);
  window.addEventListener("keydown", onKeyDown);

  rack();
  draw();
  overlay.show({
    titleText: "Break Point",
    copyText:
      "Nine balls in a diamond, six pockets and a cue you pull like a slingshot. Drag across the table to aim, further for more power, and release to shoot. A scratch puts the cue ball back on the spot. Clear the table in as few shots as you can.",
    action: "Take the cue",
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
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKeyDown);
      root.innerHTML = "";
    },
  };
}
