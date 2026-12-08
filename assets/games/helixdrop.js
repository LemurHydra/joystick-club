/* Helix Drop — a ball, a spiral of rings, and one gap to thread. */
import { clamp, makeCanvas, makeOverlay, rand } from "./shared.js";
import { sound } from "../audio.js";

const W = 360;
const H = 520;
const BALL_Y = 210;
const SPACING = 150;
const GAP = 38;
const RING_RX = 118;
const RING_RY = 26;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Helix Drop: a ball falling through gaps in rotating rings");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let worldY = 0;
  let fallSpeed = 118;
  let angle = 0;
  let rings = [];
  let lives = 3;
  let score = 0;
  let state = "ready";
  let parts = [];
  let shake = 0;
  let bounce = 0;
  let raf = 0;
  let last = 0;
  let time = 0;
  let dragging = false;
  let dragX = 0;
  const keys = new Set();

  function makeRings() {
    rings = [];
    for (let i = 0; i < 8; i += 1) {
      rings.push({
        worldY: (i === 0 ? 110 : 260 + (i - 1) * SPACING),
        phase: (i % 4) * (Math.PI / 2),
        resolved: false,
        flash: 0,
        bad: 0,
      });
    }
  }

  function reset() {
    worldY = 0;
    fallSpeed = 118;
    angle = 0;
    lives = 3;
    score = 0;
    parts = [];
    shake = 0;
    bounce = 0;
    time = 0;
    dragging = false;
    keys.clear();
    makeRings();
    state = "run";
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
      titleText: "Rings spent",
      copyText: `${score} rings threaded before the tower stopped being polite. The gaps keep moving; the ball never does.`,
      action: "Drop again",
      onAction: reset,
    });
    sound.fail();
  }

  function gapCentre(ring) {
    return W / 2 + Math.sin(angle + ring.phase) * 110;
  }

  function hitRing(ring) {
    ring.resolved = true;
    ring.bad = 0.4;
    lives -= 1;
    bounce = 1;
    shake = 0.35;
    fallSpeed = 88;
    worldY = Math.max(0, worldY - 55);
    sound.fail();
    for (let i = 0; i < 10; i += 1) {
      parts.push({
        x: W / 2 + rand(-16, 16),
        y: BALL_Y + rand(-6, 6),
        vx: rand(-90, 90),
        vy: rand(-140, -20),
        t: rand(0.25, 0.55),
        life: 0.55,
        colour: "#D93A2B",
      });
    }
    if (lives <= 0) finish();
  }

  function passRing(ring) {
    ring.resolved = true;
    ring.flash = 0.35;
    score += 1;
    api.setScore(score);
    sound.tick(score);
    bounce = 0.5;
    for (let i = 0; i < 6; i += 1) {
      parts.push({
        x: gapCentre(ring) + rand(-24, 24),
        y: BALL_Y + rand(-4, 4),
        vx: rand(-50, 50),
        vy: rand(-80, 10),
        t: rand(0.2, 0.4),
        life: 0.4,
        colour: "#EFC144",
      });
    }
  }

  function step(dt) {
    time += dt;
    const baseSpin = 0.26 + Math.min(0.55, score * 0.01);
    angle += baseSpin * dt;
    if (keys.has("left")) angle -= 2.4 * dt;
    if (keys.has("right")) angle += 2.4 * dt;
    fallSpeed = 118 + Math.min(96, score * 2.4);
    const before = worldY;
    worldY += fallSpeed * dt;
    bounce = Math.max(0, bounce - dt * 3);
    shake = Math.max(0, shake - dt);

    for (const ring of rings) {
      ring.flash = Math.max(0, ring.flash - dt);
      ring.bad = Math.max(0, ring.bad - dt);
      if (ring.resolved) continue;
      const beforeY = BALL_Y + (ring.worldY - before);
      const afterY = BALL_Y + (ring.worldY - worldY);
      if (beforeY > BALL_Y && afterY <= BALL_Y) {
        const gap = gapCentre(ring);
        if (Math.abs(W / 2 - gap) < GAP - 6) passRing(ring);
        else hitRing(ring);
      }
    }

    let nextRingY = Math.max(...rings.map((entry) => entry.worldY)) + SPACING;
    const spawned = [];
    rings = rings.filter((ring) => {
      const screenY = BALL_Y + (ring.worldY - worldY);
      if (screenY < -80) {
        spawned.push({
          worldY: nextRingY,
          phase: rand(0, Math.PI * 2),
          resolved: false,
          flash: 0,
          bad: 0,
        });
        nextRingY += SPACING;
        return false;
      }
      return true;
    });
    for (const ring of spawned) rings.push(ring);

    for (const part of parts) {
      part.vy += 260 * dt;
      part.x += part.vx * dt;
      part.y += part.vy * dt;
      part.t -= dt;
    }
    parts = parts.filter((part) => part.t > 0);
  }

  function draw() {
    const backdrop = ctx.createLinearGradient(0, 0, 0, H);
    backdrop.addColorStop(0, "#1a1430");
    backdrop.addColorStop(0.6, "#120e22");
    backdrop.addColorStop(1, "#08060f");
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W / 2, BALL_Y, 10, W / 2, BALL_Y, 250);
    glow.addColorStop(0, "rgba(80,90,220,0.16)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "rgba(255,252,240,0.12)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(W / 2, -20);
    ctx.lineTo(W / 2, H + 20);
    ctx.stroke();
    ctx.strokeStyle = "rgba(239,193,68,0.14)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(W / 2, -20);
    ctx.lineTo(W / 2, H + 20);
    ctx.stroke();

    const palette = ["#EFC144", "#2036DE", "#D93A2B", "#7FC8F8", "#6FBF73"];
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 20, (Math.random() - 0.5) * shake * 20);

    for (const ring of rings) {
      const y = BALL_Y + (ring.worldY - worldY);
      if (y < -60 || y > H + 60) continue;
      const gap = gapCentre(ring);
      const left = gap - GAP;
      const right = gap + GAP;
      const colour = ring.bad > 0 ? "#D93A2B" : palette[Math.floor((ring.worldY / SPACING) % palette.length)];
      const alpha = ring.resolved ? 0.45 : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.rect(0, 0, Math.max(0, left), H);
      ctx.rect(Math.min(W, right), 0, Math.max(0, W - right), H);
      ctx.clip();

      ctx.beginPath();
      ctx.ellipse(W / 2, y, RING_RX, RING_RY, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(0,0,0,0.35)";
      ctx.lineWidth = 18;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(W / 2, y, RING_RX, RING_RY, 0, 0, Math.PI * 2);
      ctx.strokeStyle = colour;
      ctx.lineWidth = 13;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(W / 2, y, RING_RX, RING_RY, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();

      if (ring.flash > 0) {
        ctx.globalAlpha = ring.flash * 2;
        ctx.strokeStyle = "#FFFCF0";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(W / 2, y, RING_RX + 6, RING_RY + 6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    const ballY = BALL_Y + Math.sin(bounce * Math.PI) * 8;
    ctx.fillStyle = "rgba(239,193,68,0.18)";
    ctx.beginPath();
    ctx.arc(W / 2, ballY, 20, 0, Math.PI * 2);
    ctx.fill();
    const ball = ctx.createRadialGradient(W / 2 - 4, ballY - 4, 1, W / 2, ballY, 11);
    ball.addColorStop(0, "#FFFCF0");
    ball.addColorStop(1, "#EFC144");
    ctx.fillStyle = ball;
    ctx.beginPath();
    ctx.arc(W / 2, ballY, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(20,17,14,0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();

    for (const part of parts) {
      ctx.globalAlpha = Math.max(0, part.t / part.life);
      ctx.fillStyle = part.colour;
      ctx.beginPath();
      ctx.arc(part.x, part.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    ctx.fillStyle = "rgba(255,252,240,0.85)";
    ctx.font = "bold 15px monospace";
    ctx.fillText(String(score), 16, 28);
    ctx.fillStyle = "rgba(255,252,240,0.35)";
    ctx.font = "9px monospace";
    ctx.fillText("RINGS", 16, 42);

    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < lives ? "#EFC144" : "rgba(255,252,240,0.15)";
      ctx.beginPath();
      ctx.arc(W - 22 - i * 16, 24, 4.6, 0, Math.PI * 2);
      ctx.fill();
    }

    if (time < 4 && state === "run") {
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(255,252,240,0.45)";
      ctx.font = "9px monospace";
      ctx.fillText("DRAG SIDEWAYS OR USE THE ARROWS TO SPIN", W / 2, H - 18);
      ctx.textAlign = "left";
    }
  }

  function loop(now) {
    const dt = Math.min((now - (last || now)) / 1000, 0.033);
    last = now;
    if (state === "run") step(dt);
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

  function onDown(event) {
    if (state !== "run") return;
    event.preventDefault();
    dragging = true;
    dragX = point(event).x;
    canvas.setPointerCapture?.(event.pointerId);
  }

  function onMove(event) {
    if (!dragging || state !== "run") return;
    const x = point(event).x;
    angle += (x - dragX) * 0.011;
    dragX = x;
  }

  function onUp() {
    dragging = false;
  }

  function onKeyDown(event) {
    const key = event.key.toLowerCase();
    if (key === "arrowleft" || key === "a") {
      event.preventDefault();
      keys.add("left");
    } else if (key === "arrowright" || key === "d") {
      event.preventDefault();
      keys.add("right");
    }
  }

  function onKeyUp(event) {
    const key = event.key.toLowerCase();
    if (key === "arrowleft" || key === "a") keys.delete("left");
    else if (key === "arrowright" || key === "d") keys.delete("right");
  }

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  makeRings();
  draw();
  overlay.show({
    titleText: "Helix Drop",
    copyText:
      "The ball falls, the rings turn, and every ring has exactly one gap. Drag sideways or use the arrow keys to line the gap up before the ball reaches it. Three bad rings and the drop is over.",
    action: "Let go",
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
      canvas.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      root.innerHTML = "";
    },
  };
}
