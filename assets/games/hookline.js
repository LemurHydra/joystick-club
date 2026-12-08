/* Hook Line — hold to catch a ring, release to fly, and never look down. */
import { clamp, makeCanvas, makeOverlay } from "./shared.js";
import { sound } from "../audio.js";

const W = 480;
const H = 340;
const GROUND = 318;
const GRAVITY = 1250;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Hook Line: a stick figure swinging between rooftop rings");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let player = { x: 90, y: 190, vx: 160, vy: -40 };
  let anchors = [];
  let nextAnchorX = 0;
  let cameraX = 0;
  let rope = null;
  let ropeLength = 0;
  let held = false;
  let state = "ready";
  let waiting = true;
  let trail = [];
  let score = 0;
  let hintAge = 0;
  let raf = 0;
  let last = 0;
  let time = 0;

  function addAnchor(x) {
    anchors.push({ x, y: 64 + Math.random() * 98, pulse: Math.random() * Math.PI * 2 });
  }

  function buildCourse() {
    anchors = [];
    let x = 228;
    for (let i = 0; i < 8; i += 1) {
      addAnchor(x);
      x += 150 + Math.random() * 82;
    }
    nextAnchorX = x;
  }

  function reset() {
    player = { x: 90, y: 190, vx: 165, vy: -40 };
    buildCourse();
    nextAnchorX = nextAnchorX || 228;
    cameraX = 0;
    rope = null;
    ropeLength = 0;
    held = false;
    waiting = true;
    state = "run";
    trail = [];
    score = 0;
    hintAge = 0;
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
    held = false;
    rope = null;
    const metres = Math.floor((player.x - 90) / 10);
    api.submit(metres);
    overlay.show({
      titleText: "Down",
      copyText: `${metres} metres of rooftop before gravity caught up. Hold to hook the next ring, release at the top of the swing.`,
      action: "Swing again",
      onAction: reset,
    });
    sound.fail();
  }

  function nearestAnchor() {
    let best = null;
    let bestDistance = Infinity;
    for (const anchor of anchors) {
      if (anchor.x < player.x - 40) continue;
      if (anchor.y > player.y + 26) continue;
      const distance = Math.hypot(anchor.x - player.x, anchor.y - player.y);
      if (distance > 228) continue;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = anchor;
      }
    }
    return best;
  }

  function attach() {
    const anchor = nearestAnchor();
    if (!anchor) return;
    rope = anchor;
    const reach = Math.min(212, GROUND - 28 - anchor.y);
    ropeLength = clamp(Math.hypot(anchor.x - player.x, anchor.y - player.y), 72, Math.max(80, reach));
    sound.click();
  }

  function release() {
    if (!rope) return;
    rope = null;
    player.vx *= 1.05;
  }

  function step(dt) {
    time += dt;
    hintAge += dt;
    if (waiting) return;
    if (held && !rope) attach();

    player.vy += GRAVITY * dt;
    player.x += player.vx * dt;
    player.y += player.vy * dt;

    if (rope) {
      if (held) ropeLength = Math.max(78, ropeLength - 46 * dt);
      const dx = player.x - rope.x;
      const dy = player.y - rope.y;
      const distance = Math.hypot(dx, dy) || 0.001;
      player.x = rope.x + (dx / distance) * ropeLength;
      player.y = rope.y + (dy / distance) * ropeLength;
      const nx = dx / distance;
      const ny = dy / distance;
      const radial = player.vx * nx + player.vy * ny;
      player.vx -= radial * nx;
      player.vy -= radial * ny;
      player.vx += 22 * dt;
      if (!held) release();
    }

    player.vx = clamp(player.vx, -520, 640);
    player.vy = clamp(player.vy, -780, 780);
    if (player.y < -90) {
      player.y = -90;
      player.vy = Math.abs(player.vy) * 0.2;
    }
    if (player.y > GROUND - 8) {
      player.y = GROUND - 8;
      if (state === "run") finish();
      return;
    }

    trail.push({ x: player.x, y: player.y, t: 0.5 });
    for (const point of trail) point.t -= dt;
    trail = trail.filter((point) => point.t > 0);

    const metres = Math.floor((player.x - 90) / 10);
    if (metres > score) {
      score = metres;
      api.setScore(score);
    }

    cameraX += (Math.max(0, player.x - 165) - cameraX) * Math.min(1, dt * 7);
    while (nextAnchorX < cameraX + W + 560) {
      addAnchor(nextAnchorX);
      nextAnchorX += 150 + Math.random() * 82;
    }
  }

  function drawSky() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#151b36");
    sky.addColorStop(0.6, "#251b35");
    sky.addColorStop(1, "#120d14");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    for (let i = 0; i < 40; i += 1) {
      const x = (i * 137) % W;
      const y = (i * 83) % 210;
      const twinkle = 0.35 + Math.sin(time * 1.4 + i) * 0.15;
      ctx.fillStyle = `rgba(255,252,240,${twinkle})`;
      ctx.fillRect(x, y, 1.4, 1.4);
    }

    const offset = cameraX * 0.32;
    for (let i = Math.floor(offset / 78) - 1; i < Math.floor(offset / 78) + 8; i += 1) {
      const x = i * 78 - offset;
      const height = 46 + ((i * 37) % 7) * 13;
      ctx.fillStyle = i % 2 ? "rgba(12,10,16,0.9)" : "rgba(18,15,22,0.9)";
      ctx.fillRect(x, GROUND - height, 62, height);
      ctx.fillStyle = "rgba(239,193,68,0.16)";
      for (let wy = GROUND - height + 10; wy < GROUND - 8; wy += 16) {
        for (let wx = x + 8; wx < x + 54; wx += 16) {
          if ((wx + wy) % 3 === 0) ctx.fillRect(wx, wy, 4, 5);
        }
      }
    }
  }

  function drawWorld() {
    ctx.save();
    ctx.translate(-cameraX, 0);

    for (const point of trail) {
      ctx.fillStyle = `rgba(239,193,68,${point.t * 0.75})`;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 2.6 * point.t, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const anchor of anchors) {
      if (anchor.x < cameraX - 40 || anchor.x > cameraX + W + 40) continue;
      const pulse = 0.5 + Math.sin(time * 3 + anchor.pulse) * 0.5;
      ctx.strokeStyle = "rgba(239,193,68,0.24)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "#EFC144";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 9 + pulse * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,252,240,0.82)";
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    if (rope) {
      ctx.strokeStyle = "rgba(255,252,240,0.8)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rope.x, rope.y);
      ctx.lineTo(player.x, player.y);
      ctx.stroke();
      ctx.strokeStyle = "rgba(20,17,14,0.55)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rope.x, rope.y);
      ctx.lineTo(player.x, player.y);
      ctx.stroke();
    }

    const angle = Math.atan2(player.vy, player.vx) + Math.PI / 2;
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(angle);
    ctx.strokeStyle = "#FFFCF0";
    ctx.fillStyle = "#FFFCF0";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, -13, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(0, 5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.lineTo(-8, 2);
    ctx.moveTo(0, -3);
    ctx.lineTo(8, -7);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 5);
    ctx.lineTo(-6, 15);
    ctx.moveTo(0, 5);
    ctx.lineTo(7, 14);
    ctx.stroke();
    ctx.strokeStyle = "#EFC144";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-1, -6);
    ctx.lineTo(9, -4);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  function drawGround() {
    ctx.fillStyle = "#0b0808";
    ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = "#EFC144";
    ctx.fillRect(0, GROUND, W, 2);
    ctx.fillStyle = "rgba(239,193,68,0.12)";
    ctx.fillRect(0, GROUND + 3, W, 8);
  }

  function draw() {
    drawSky();
    drawWorld();
    drawGround();

    ctx.fillStyle = "rgba(255,252,240,0.82)";
    ctx.font = "bold 15px monospace";
    ctx.fillText(`${Math.floor((player.x - 90) / 10)} m`, 16, 28);
    ctx.fillStyle = "rgba(255,252,240,0.35)";
    ctx.font = "9px monospace";
    ctx.fillText("DISTANCE", 16, 42);

    if (waiting && state === "run") {
      ctx.fillStyle = "rgba(12,10,16,0.72)";
      ctx.fillRect(70, 126, W - 140, 56);
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(239,193,68,0.9)";
      ctx.font = "bold 18px monospace";
      ctx.fillText("HOLD TO START", W / 2, 150);
      ctx.fillStyle = "rgba(255,252,240,0.55)";
      ctx.font = "10px monospace";
      ctx.fillText("HOLD TO HOOK · RELEASE AT THE TOP", W / 2, 170);
      ctx.textAlign = "left";
    }

    if (!waiting && hintAge < 4 && state === "run") {
      ctx.textAlign = "center";
      ctx.fillStyle = `rgba(255,252,240,${Math.min(0.7, 4 - hintAge) * 0.6})`;
      ctx.font = "10px monospace";
      ctx.fillText("HOLD TO HOOK · RELEASE TO FLY", W / 2, H - 18);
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

  function hold(event) {
    if (state !== "run") return;
    event.preventDefault();
    waiting = false;
    held = true;
    if (!rope) attach();
    canvas.setPointerCapture?.(event.pointerId);
  }

  function letGo(event) {
    if (state !== "run") return;
    if (event) event.preventDefault();
    held = false;
    release();
  }

  function onKeyDown(event) {
    if (event.key !== " " && event.key !== "ArrowUp") return;
    event.preventDefault();
    if (state !== "run") return;
    waiting = false;
    held = true;
    if (!rope) attach();
  }

  function onKeyUp(event) {
    if (event.key !== " " && event.key !== "ArrowUp") return;
    held = false;
    release();
  }

  canvas.addEventListener("pointerdown", hold);
  canvas.addEventListener("pointerup", letGo);
  canvas.addEventListener("pointercancel", letGo);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  buildCourse();
  draw();
  overlay.show({
    titleText: "Hook Line",
    copyText:
      "Hold the screen, the mouse or space to catch the nearest ring, then release at the top of the swing to fly. Catch the next ring before the rooftop runs out. There is no brake, only the ground.",
    action: "Jump",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      state = "over";
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", hold);
      canvas.removeEventListener("pointerup", letGo);
      canvas.removeEventListener("pointercancel", letGo);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      root.innerHTML = "";
    },
  };
}
