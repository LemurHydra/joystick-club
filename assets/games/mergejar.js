/* Merge Jar — drop small things in, grow big things, keep the jar breathing. */
import { clamp, makeCanvas, makeOverlay, rand, roundedRect } from "./shared.js";
import { sound } from "../audio.js";

const W = 380;
const H = 520;
const JAR = { left: 54, right: 326, top: 252, bottom: 496 };
const RADII = [13, 17, 22, 28, 35, 43, 52];
const COLOURS = ["#EFC144", "#2036DE", "#D93A2B", "#6FBF73", "#B06AD9", "#E08A3C", "#FFFCF0"];

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Merge Jar: fruit orbs merging inside a glass jar");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let circles = [];
  let points = 0;
  let bestLevel = 0;
  let nextLevel = 0;
  let dropX = W / 2;
  let pointerActive = false;
  let cooldown = 0;
  let state = "ready";
  let dangerTime = 0;
  let pops = [];
  let flashes = [];
  let dropPulse = 0;
  let raf = 0;
  let last = 0;
  let accumulator = 0;

  const randomLevel = () => [0, 0, 0, 1, 1, 2][Math.floor(Math.random() * 6)];

  function reset() {
    circles = [];
    points = 0;
    bestLevel = 0;
    nextLevel = randomLevel();
    dropX = W / 2;
    pointerActive = false;
    cooldown = 0.6;
    dangerTime = 0;
    pops = [];
    flashes = [];
    dropPulse = 0;
    accumulator = 0;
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
    api.submit(points);
    overlay.show({
      titleText: "Jar full",
      copyText: `${points} points and a biggest orb of level ${bestLevel}. ${bestLevel >= 6 ? "That is the top of the ladder — well played." : "Two of a kind make the next size up."}`,
      action: "Empty the jar",
      onAction: reset,
    });
    sound.fail();
  }

  function merge(a, b) {
    const first = circles.indexOf(a);
    const second = circles.indexOf(b);
    if (first < 0 || second < 0) return;
    const level = a.level;
    const x = (a.x + b.x) / 2;
    const y = (a.y + b.y) / 2;
    circles.splice(Math.max(first, second), 1);
    circles.splice(Math.min(first, second), 1);

    points += (level + 1) * 12;
    api.setScore(points);
    flashes.push({ x, y, r: RADII[level], t: 0.35, life: 0.35 });
    for (let i = 0; i < 8; i += 1) {
      const angle = rand(0, Math.PI * 2);
      pops.push({
        x,
        y,
        vx: Math.cos(angle) * rand(30, 130),
        vy: Math.sin(angle) * rand(30, 100) - 40,
        colour: COLOURS[level],
        t: rand(0.25, 0.5),
        life: 0.5,
      });
    }
    sound.click();

    if (level + 1 < RADII.length) {
      const next = level + 1;
      circles.push({
        x,
        y: y - 2,
        vx: (a.vx + b.vx) * 0.3,
        vy: Math.min(-30, (a.vy + b.vy) * 0.3),
        r: RADII[next],
        level: next,
        age: 0,
        merging: false,
        pop: 0.22,
      });
      bestLevel = Math.max(bestLevel, next + 1);
    } else {
      points += 500;
      api.setScore(points);
      bestLevel = Math.max(bestLevel, 7);
    }
  }

  function physicsStep(h) {
    for (const circle of circles) {
      circle.age += h;
      circle.pop = Math.max(0, (circle.pop || 0) - h);
      circle.vy += 1500 * h;
      circle.vx *= 0.999;
      circle.x += circle.vx * h;
      circle.y += circle.vy * h;

      if (circle.x - circle.r < JAR.left) {
        circle.x = JAR.left + circle.r;
        circle.vx = Math.abs(circle.vx) * 0.22;
      } else if (circle.x + circle.r > JAR.right) {
        circle.x = JAR.right - circle.r;
        circle.vx = -Math.abs(circle.vx) * 0.22;
      }
      if (circle.y + circle.r > JAR.bottom) {
        circle.y = JAR.bottom - circle.r;
        circle.vy = -Math.abs(circle.vy) * 0.12;
        circle.vx *= 0.93;
      }
    }

    const merges = [];
    for (let pass = 0; pass < 2; pass += 1) {
      for (let i = 0; i < circles.length; i += 1) {
        const a = circles[i];
        if (!a) continue;
        for (let j = i + 1; j < circles.length; j += 1) {
          const b = circles[j];
          if (!b) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distance = Math.hypot(dx, dy) || 0.001;
          const minimum = a.r + b.r;
          if (distance >= minimum) continue;
          const nx = dx / distance;
          const ny = dy / distance;
          const overlap = (minimum - distance) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const relative = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (relative < 0) {
            const impulse = -relative * 0.52;
            a.vx -= impulse * nx;
            a.vy -= impulse * ny;
            b.vx += impulse * nx;
            b.vy += impulse * ny;
          }

          if (pass === 0 && a.level === b.level && !a.merging && !b.merging) {
            a.merging = true;
            b.merging = true;
            merges.push([a, b]);
          }
        }
      }
    }
    for (const [a, b] of merges) merge(a, b);
  }

  function drop() {
    if (state !== "run" || cooldown > 0) return;
    const radius = RADII[nextLevel];
    const x = clamp(dropX, JAR.left + radius + 2, JAR.right - radius - 2);
    circles.push({
      x,
      y: JAR.top - 42,
      vx: 0,
      vy: 30,
      r: radius,
      level: nextLevel,
      age: 0,
      merging: false,
      pop: 0.2,
    });
    nextLevel = randomLevel();
    dropX = clamp(dropX, JAR.left + RADII[nextLevel] + 2, JAR.right - RADII[nextLevel] - 2);
    cooldown = 0.45;
    dropPulse = 0.18;
    sound.click();
  }

  function update(dt) {
    cooldown = Math.max(0, cooldown - dt);
    dropPulse = Math.max(0, dropPulse - dt);
    accumulator += dt;
    let steps = 0;
    while (accumulator >= 1 / 120 && steps < 6) {
      physicsStep(1 / 120);
      accumulator -= 1 / 120;
      steps += 1;
    }
    if (steps === 6) accumulator = 0;

    const overflowing = circles.some(
      (circle) => circle.age > 0.5 && circle.y - circle.r < JAR.top + 6 && Math.abs(circle.vy) < 55,
    );
    if (overflowing) dangerTime += dt;
    else dangerTime = Math.max(0, dangerTime - dt * 2);
    if (dangerTime > 1.7) finish();

    for (const pop of pops) {
      pop.vy += 220 * dt;
      pop.x += pop.vx * dt;
      pop.y += pop.vy * dt;
      pop.t -= dt;
    }
    pops = pops.filter((pop) => pop.t > 0);
    for (const flash of flashes) flash.t -= dt;
    flashes = flashes.filter((flash) => flash.t > 0);
  }

  function drawJar() {
    const backdrop = ctx.createLinearGradient(0, 0, 0, H);
    backdrop.addColorStop(0, "#221a12");
    backdrop.addColorStop(1, "#0d0907");
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255,252,240,0.03)";
    for (let x = 0; x < W; x += 22) {
      for (let y = 0; y < H; y += 22) ctx.fillRect(x, y, 1, 1);
    }

    roundedRect(ctx, JAR.left - 5, JAR.top - 5, JAR.right - JAR.left + 10, JAR.bottom - JAR.top + 10, 22);
    ctx.fillStyle = "rgba(255,252,240,0.055)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,252,240,0.32)";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "rgba(255,252,240,0.06)";
    roundedRect(ctx, JAR.left + 10, JAR.top + 14, 18, JAR.bottom - JAR.top - 40, 9);
    ctx.fill();

    ctx.strokeStyle = "rgba(255,252,240,0.45)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(JAR.left - 5, JAR.top);
    ctx.lineTo(JAR.right + 5, JAR.top);
    ctx.stroke();

    ctx.setLineDash([5, 6]);
    ctx.strokeStyle = `rgba(217,58,43,${0.25 + Math.min(0.6, dangerTime * 0.5)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(JAR.left + 4, JAR.top + 8);
    ctx.lineTo(JAR.right - 4, JAR.top + 8);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawOrb(circle, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const colour = COLOURS[circle.level];
    const pop = circle.pop ? Math.sin((circle.pop / 0.22) * Math.PI) * 3 : 0;
    const radius = circle.r + pop;
    const sheen = ctx.createRadialGradient(
      circle.x - radius * 0.35,
      circle.y - radius * 0.35,
      1,
      circle.x,
      circle.y,
      radius,
    );
    sheen.addColorStop(0, "rgba(255,255,255,0.7)");
    sheen.addColorStop(0.35, "rgba(255,255,255,0.1)");
    sheen.addColorStop(1, "rgba(0,0,0,0.28)");
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(circle.x, circle.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.arc(circle.x, circle.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(20,17,14,0.25)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(circle.x, circle.y, radius - 1, 0, Math.PI * 2);
    ctx.stroke();

    if (radius > 14) {
      const eyeY = circle.y - radius * 0.16;
      ctx.fillStyle = "rgba(20,17,14,0.75)";
      ctx.beginPath();
      ctx.arc(circle.x - radius * 0.28, eyeY, Math.max(1.4, radius * 0.09), 0, Math.PI * 2);
      ctx.arc(circle.x + radius * 0.28, eyeY, Math.max(1.4, radius * 0.09), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(20,17,14,0.6)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(circle.x, eyeY + radius * 0.16, radius * 0.22, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function draw() {
    drawJar();

    for (const circle of circles) drawOrb(circle);

    for (const flash of flashes) {
      const progress = 1 - flash.t / flash.life;
      ctx.globalAlpha = 1 - progress;
      ctx.strokeStyle = "#FFFCF0";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(flash.x, flash.y, flash.r + progress * 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    for (const pop of pops) {
      ctx.globalAlpha = Math.max(0, pop.t / pop.life);
      ctx.fillStyle = pop.colour;
      ctx.beginPath();
      ctx.arc(pop.x, pop.y, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    if (state === "run") {
      const radius = RADII[nextLevel] + (dropPulse > 0 ? 2 : 0);
      const x = clamp(dropX, JAR.left + radius + 2, JAR.right - radius - 2);
      ctx.setLineDash([4, 7]);
      ctx.strokeStyle = "rgba(255,252,240,0.22)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, JAR.top - 46 + radius);
      ctx.lineTo(x, JAR.top - 4);
      ctx.stroke();
      ctx.setLineDash([]);
      drawOrb({ x, y: JAR.top - 42, r: radius, level: nextLevel, pop: 0 }, 0.85);
    }

    ctx.fillStyle = "rgba(255,252,240,0.82)";
    ctx.font = "bold 15px monospace";
    ctx.fillText(String(points), 16, 28);
    ctx.fillStyle = "rgba(255,252,240,0.35)";
    ctx.font = "9px monospace";
    ctx.fillText("POINTS", 16, 42);

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255,252,240,0.55)";
    ctx.font = "10px monospace";
    ctx.fillText(`BIGGEST LV ${Math.max(1, bestLevel)}`, W - 16, 28);
    ctx.fillStyle = "rgba(255,252,240,0.3)";
    ctx.fillText(`NEXT LV ${nextLevel + 1}`, W - 16, 42);
    ctx.textAlign = "left";

    if (dangerTime > 0.5 && state === "run") {
      ctx.textAlign = "center";
      ctx.fillStyle = `rgba(217,58,43,${Math.min(0.9, dangerTime * 0.5)})`;
      ctx.font = "bold 10px monospace";
      ctx.fillText("TOO HIGH — IT WILL NOT HOLD", W / 2, JAR.top - 60);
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

  function setDrop(x) {
    const radius = RADII[nextLevel];
    dropX = clamp(x, JAR.left + radius + 2, JAR.right - radius - 2);
  }

  function onDown(event) {
    if (state !== "run") return;
    event.preventDefault();
    pointerActive = true;
    canvas.setPointerCapture?.(event.pointerId);
    const p = point(event);
    setDrop(p.x);
  }

  function onMove(event) {
    if (state !== "run") return;
    const p = point(event);
    setDrop(p.x);
  }

  function onUp(event) {
    if (!pointerActive) return;
    pointerActive = false;
    if (state !== "run") return;
    event.preventDefault();
    const p = point(event);
    setDrop(p.x);
    drop();
  }

  function onCancel() {
    pointerActive = false;
  }

  function onKeyDown(event) {
    if (state !== "run") return;
    if (event.key === "ArrowLeft" || event.key === "a") {
      event.preventDefault();
      setDrop(dropX - 16);
    } else if (event.key === "ArrowRight" || event.key === "d") {
      event.preventDefault();
      setDrop(dropX + 16);
    } else if (event.key === " " || event.key === "Enter" || event.key === "ArrowDown" || event.key === "s") {
      event.preventDefault();
      drop();
    }
  }

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onCancel);
  window.addEventListener("keydown", onKeyDown);

  draw();
  overlay.show({
    titleText: "Merge Jar",
    copyText:
      "Drop orbs into the jar. Two of the same size touch and become the next size up, which is worth points and keeps the stack low. If the pile sits above the rim for too long, the jar gives up.",
    action: "Drop the first orb",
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
