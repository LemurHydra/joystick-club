/* Slice Club — fruit in the air, a blade of light, and one bomb in the mix. */
import { makeCanvas, makeOverlay, rand } from "./shared.js";
import { sound } from "../audio.js";

const W = 480;
const H = 340;
const GRAVITY = 950;

const FRUITS = [
  { name: "watermelon", rind: "#2f7a46", flesh: "#d93a2b", r: 23 },
  { name: "orange", rind: "#e08a3c", flesh: "#f4b23e", r: 19 },
  { name: "lime", rind: "#4f8f3a", flesh: "#8fc95c", r: 17 },
  { name: "plum", rind: "#6d3d8f", flesh: "#b06ad9", r: 17 },
  { name: "lemon", rind: "#d8b62e", flesh: "#efc144", r: 18 },
  { name: "apple", rind: "#9b2f2a", flesh: "#f2e6c8", r: 19 },
];

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Slice Club: fruit flying through the air with a light trail blade");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let fruits = [];
  let halves = [];
  let sparks = [];
  let trail = [];
  let score = 0;
  let misses = 0;
  let combo = 0;
  let comboTimer = 0;
  let state = "ready";
  let spawnTimer = 1;
  let elapsed = 0;
  let slicing = false;
  let lastPoint = null;
  let boom = 0;
  let raf = 0;
  let last = 0;

  function reset() {
    fruits = [];
    halves = [];
    sparks = [];
    trail = [];
    score = 0;
    misses = 0;
    combo = 0;
    comboTimer = 0;
    spawnTimer = 1;
    elapsed = 0;
    comboLabel = 0;
    comboLabelAge = 0;
    slicing = false;
    lastPoint = null;
    boom = 0;
    state = "run";
    api.setScore(0);
    overlay.hide();
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  function finish(text) {
    if (state === "over") return;
    state = "over";
    slicing = false;
    api.submit(score);
    overlay.show({
      titleText: text,
      copyText: `${score} points and ${misses} dropped. ${combo >= 4 ? `Best combo: ${combo}.` : "Swipe through groups for a combo."}`,
      action: "Another round",
      onAction: reset,
    });
    sound.fail();
  }

  function spawn() {
    const bomb = elapsed > 6 && Math.random() < 0.11;
    const type = FRUITS[Math.floor(Math.random() * FRUITS.length)];
    fruits.push({
      x: rand(70, W - 70),
      y: H + 40,
      vx: rand(-95, 95),
      vy: rand(-650, -520),
      angle: rand(0, Math.PI * 2),
      spin: rand(-2.4, 2.4),
      bomb,
      type,
      sliced: false,
    });
  }

  function burst(x, y, colour, count = 8) {
    for (let i = 0; i < count; i += 1) {
      const a = rand(0, Math.PI * 2);
      const speed = rand(40, 190);
      sparks.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 60, colour, t: rand(0.3, 0.7), life: 0.7 });
    }
  }

  function sliceFruit(fruit, angle) {
    if (fruit.sliced) return;
    fruit.sliced = true;
    if (fruit.bomb) {
      boom = 0.75;
      burst(fruit.x, fruit.y, "#EFC144", 22);
      burst(fruit.x, fruit.y, "#D93A2B", 16);
      sound.fail();
      return;
    }
    combo = comboTimer > 0 ? combo + 1 : 1;
    comboTimer = 0.62;
    score += 1 + Math.max(0, combo - 2);
    api.setScore(score);
    sound.click();
    if (combo > comboLabel) {
      comboLabel = combo;
      comboLabelAge = 0;
    }
    const type = fruit.type;
    for (const side of [-1, 1]) {
      halves.push({
        x: fruit.x,
        y: fruit.y,
        vx: fruit.vx * 0.4 + Math.cos(angle + side * 1.3) * 120,
        vy: fruit.vy * 0.25 + Math.sin(angle + side * 1.3) * 120,
        angle,
        spin: side * 2.4,
        r: type.r,
        rind: type.rind,
        flesh: type.flesh,
        t: 0.62,
      });
    }
    burst(fruit.x, fruit.y, type.flesh, 7);
  }

  let comboLabel = 0;
  let comboLabelAge = 0;

  function distanceToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSq = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSq));
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  }

  function trySlice(ax, ay, bx, by) {
    if (boom > 0) return;
    const angle = Math.atan2(by - ay, bx - ax);
    for (const fruit of fruits) {
      if (fruit.sliced) continue;
      if (distanceToSegment(fruit.x, fruit.y, ax, ay, bx, by) < fruit.type.r + 6) {
        sliceFruit(fruit, angle);
      }
    }
  }

  function update(dt) {
    elapsed += dt;
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawn();
      if (Math.random() < 0.24) spawn();
      spawnTimer = rand(0.62, 1.02);
    }
    comboTimer = Math.max(0, comboTimer - dt);
    if (comboTimer === 0) combo = 0;
    comboLabelAge += dt;

    for (const fruit of fruits) {
      fruit.vy += GRAVITY * dt;
      fruit.x += fruit.vx * dt;
      fruit.y += fruit.vy * dt;
      fruit.angle += fruit.spin * dt;
    }
    for (const fruit of fruits) {
      if (fruit.y > H + 70 && fruit.vy > 0) {
        if (!fruit.sliced && !fruit.bomb && boom <= 0) {
          misses += 1;
          sound.fail();
          if (misses >= 3) finish("Three on the floor");
        }
        fruit.sliced = true;
      }
    }
    fruits = fruits.filter((fruit) => fruit.y < H + 90 && !(fruit.sliced && !fruit.bomb));

    for (const half of halves) {
      half.vy += GRAVITY * dt;
      half.x += half.vx * dt;
      half.y += half.vy * dt;
      half.angle += half.spin * dt;
      half.t -= dt;
    }
    halves = halves.filter((half) => half.t > 0);

    for (const spark of sparks) {
      spark.vy += GRAVITY * 0.5 * dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.t -= dt;
    }
    sparks = sparks.filter((spark) => spark.t > 0);

    for (const point of trail) point.t -= dt;
    trail = trail.filter((point) => point.t > 0);

    if (boom > 0) {
      boom -= dt;
      if (boom <= 0) {
        boom = 0;
        finish("Bomb");
      }
    }
  }

  function drawBackground() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#211426");
    bg.addColorStop(0.65, "#160e1c");
    bg.addColorStop(1, "#0b080f");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "rgba(255,252,240,0.045)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(W / 2, H + 90, 150 + i * 52, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(217,58,43,0.08)";
    ctx.beginPath();
    ctx.arc(W / 2, H + 80, 180, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  function drawFruit(fruit) {
    ctx.save();
    ctx.translate(fruit.x, fruit.y);
    ctx.rotate(fruit.angle);
    if (fruit.bomb) {
      ctx.fillStyle = "#161318";
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,252,240,0.15)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#EFC144";
      ctx.beginPath();
      ctx.arc(-5, -6, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#d9b06a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(4, -18);
      ctx.quadraticCurveTo(14, -30, 22, -24);
      ctx.stroke();
      ctx.fillStyle = "#FFFCF0";
      ctx.beginPath();
      ctx.arc(22, -24, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const type = fruit.type;
      ctx.fillStyle = type.rind;
      ctx.beginPath();
      ctx.arc(0, 0, type.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = type.flesh;
      ctx.beginPath();
      ctx.arc(0, 0, type.r - 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.3)";
      ctx.beginPath();
      ctx.arc(-type.r * 0.3, -type.r * 0.34, type.r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(20,17,14,0.35)";
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (type.r - 10), Math.sin(a) * (type.r - 10), 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawHalf(half) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, half.t / 0.25);
    ctx.translate(half.x, half.y);
    ctx.rotate(half.angle);
    ctx.fillStyle = half.rind;
    ctx.beginPath();
    ctx.arc(0, 0, half.r, Math.PI * 0.5, Math.PI * 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = half.flesh;
    ctx.beginPath();
    ctx.arc(-1, 0, half.r - 5, Math.PI * 0.5, Math.PI * 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawTrail() {
    if (trail.length < 2) return;
    for (let i = 1; i < trail.length; i += 1) {
      const a = trail[i - 1];
      const b = trail[i];
      const alpha = Math.min(1, b.t / 0.5);
      ctx.strokeStyle = `rgba(255,252,240,${alpha * 0.75})`;
      ctx.lineWidth = 2 + alpha * 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  function draw() {
    drawBackground();
    for (const half of halves) drawHalf(half);
    for (const fruit of fruits) {
      if (!fruit.sliced) drawFruit(fruit);
    }
    for (const spark of sparks) {
      ctx.globalAlpha = Math.min(1, spark.t / 0.25);
      ctx.fillStyle = spark.colour;
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    drawTrail();

    if (boom > 0) {
      ctx.fillStyle = `rgba(239,193,68,${Math.max(0, 0.5 - boom * 0.4)})`;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.fillStyle = "rgba(255,252,240,0.82)";
    ctx.font = "bold 14px monospace";
    ctx.fillText(String(score), 16, 26);
    ctx.fillStyle = "rgba(255,252,240,0.35)";
    ctx.font = "10px monospace";
    ctx.fillText("POINTS", 16, 40);

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255,252,240,0.4)";
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < 3 - misses ? "rgba(255,252,240,0.65)" : "rgba(217,58,43,0.45)";
      ctx.beginPath();
      ctx.arc(W - 22 - i * 18, 22, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = "left";

    if (combo >= 2 && comboTimer > 0) {
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(239,193,68,0.9)";
      ctx.font = "bold 16px monospace";
      ctx.fillText(`COMBO ×${combo}`, W / 2, 36);
      ctx.textAlign = "left";
    } else if (comboLabel > 2 && comboLabelAge < 2.4) {
      ctx.textAlign = "center";
      ctx.fillStyle = `rgba(239,193,68,${Math.min(1, 2.4 - comboLabelAge)})`;
      ctx.font = "bold 13px monospace";
      ctx.fillText(`BEST COMBO ×${comboLabel}`, W / 2, 36);
      ctx.textAlign = "left";
    }
  }

  function loop(now) {
    const dt = Math.min((now - (last || now)) / 1000, 0.033);
    last = now;
    if (state === "run") update(dt);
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
    slicing = true;
    canvas.setPointerCapture?.(event.pointerId);
    const p = point(event);
    lastPoint = p;
    trail.push({ x: p.x, y: p.y, t: 0.5 });
    trySlice(p.x, p.y - 2, p.x, p.y + 2);
  }

  function onMove(event) {
    if (!slicing || state !== "run") return;
    const p = point(event);
    if (lastPoint) trySlice(lastPoint.x, lastPoint.y, p.x, p.y);
    lastPoint = p;
    trail.push({ x: p.x, y: p.y, t: 0.5 });
  }

  function onUp() {
    slicing = false;
    lastPoint = null;
  }

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);

  draw();
  overlay.show({
    titleText: "Slice Club",
    copyText:
      "Fruit arcs up, you cut it down. Drag across the screen to swing the blade; three dropped fruits ends the round, and a bomb ends it immediately. Slice several in one swipe for a combo.",
    action: "Sharpen up",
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
      root.innerHTML = "";
    },
  };
}
