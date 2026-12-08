/* Putt Club — nine small holes, walls, sand, water and one putter. */
import { COLORS, clamp, makeCanvas, makeOverlay } from "./shared.js";
import { sound } from "../audio.js";

const W = 480;
const H = 380;
const BALL_R = 6.5;
const CUP_R = 11;
const LEFT = 20;
const RIGHT = 460;
const TOP = 58;
const BOTTOM = 342;

const BOUNDS = [
  [LEFT, TOP, RIGHT, TOP],
  [RIGHT, TOP, RIGHT, BOTTOM],
  [RIGHT, BOTTOM, LEFT, BOTTOM],
  [LEFT, BOTTOM, LEFT, TOP],
];

const HOLES = [
  {
    par: 2,
    tee: { x: 100, y: 292 },
    cup: { x: 380, y: 108 },
    walls: [],
    posts: [[260, 194, 16]],
    sand: [],
    water: [],
  },
  {
    par: 2,
    tee: { x: 78, y: 302 },
    cup: { x: 400, y: 300 },
    walls: [
      [240, TOP, 240, 232],
      [240, 272, 240, BOTTOM],
    ],
    posts: [],
    sand: [],
    water: [],
  },
  {
    par: 3,
    tee: { x: 80, y: 292 },
    cup: { x: 396, y: 106 },
    walls: [
      [LEFT, 190, 330, 190],
      [380, 190, RIGHT, 190],
    ],
    posts: [],
    sand: [],
    water: [],
  },
  {
    par: 2,
    tee: { x: 90, y: 200 },
    cup: { x: 390, y: 200 },
    walls: [],
    posts: [[240, 200, 17]],
    sand: [],
    water: [],
  },
  {
    par: 3,
    tee: { x: 90, y: 300 },
    cup: { x: 390, y: 108 },
    walls: [],
    posts: [],
    sand: [[210, 176, 120, 112]],
    water: [],
  },
  {
    par: 3,
    tee: { x: 80, y: 300 },
    cup: { x: 400, y: 92 },
    walls: [],
    posts: [],
    sand: [],
    water: [[220, TOP, 70, 244]],
  },
  {
    par: 3,
    tee: { x: 82, y: 100 },
    cup: { x: 400, y: 292 },
    walls: [[240, TOP, 240, 250]],
    posts: [],
    sand: [],
    water: [],
  },
  {
    par: 3,
    tee: { x: 68, y: 190 },
    cup: { x: 412, y: 190 },
    walls: [],
    posts: [
      [190, 100, 12],
      [190, 280, 12],
      [290, 190, 12],
      [360, 100, 12],
      [360, 280, 12],
    ],
    sand: [],
    water: [],
  },
  {
    par: 4,
    tee: { x: 62, y: 310 },
    cup: { x: 420, y: 84 },
    walls: [
      [160, TOP, 160, 220],
      [300, 140, 300, BOTTOM],
    ],
    posts: [],
    sand: [],
    water: [],
  },
];

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Putt Club: a mini golf green with walls, sand and water");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let holeIndex = 0;
  let hole = HOLES[0];
  let ball = { x: hole.tee.x, y: hole.tee.y, vx: 0, vy: 0 };
  let totalStrokes = 0;
  let holeStrokes = 0;
  let mode = "ready";
  let aimAngle = 0;
  let power = 0.5;
  let aiming = false;
  let moved = false;
  let downX = 0;
  let downY = 0;
  let holedDelay = 0;
  let message = "";
  let messageAge = 0;
  let raf = 0;
  let last = 0;

  function totalPar() {
    return HOLES.reduce((sum, entry) => sum + entry.par, 0);
  }

  function loadHole(index) {
    holeIndex = index;
    hole = HOLES[index];
    ball = { x: hole.tee.x, y: hole.tee.y, vx: 0, vy: 0 };
    holeStrokes = 0;
    aimAngle = Math.atan2(hole.cup.y - hole.tee.y, hole.cup.x - hole.tee.x);
    power = 0.5;
    aiming = false;
    moved = false;
    holedDelay = 0;
    mode = "aim";
    message = "";
    messageAge = 0;
  }

  function reset() {
    totalStrokes = 0;
    loadHole(0);
    api.setScore(0);
    overlay.hide();
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  function shoot() {
    if (mode !== "aim") return;
    const speed = 130 + power * 620;
    ball.vx = Math.cos(aimAngle) * speed;
    ball.vy = Math.sin(aimAngle) * speed;
    holeStrokes += 1;
    totalStrokes += 1;
    api.setScore(totalStrokes);
    mode = "roll";
    sound.click();
  }

  function say(text) {
    message = text;
    messageAge = 0;
  }

  function nextHole() {
    if (holeIndex + 1 >= HOLES.length) {
      finish();
      return;
    }
    loadHole(holeIndex + 1);
  }

  function finish() {
    mode = "over";
    api.submit(totalStrokes);
    const difference = totalStrokes - totalPar();
    const verdict =
      difference < 0
        ? `${Math.abs(difference)} under par. The pro shop wants a word.`
        : difference === 0
          ? "Level par across nine. Nothing to apologise for."
          : `${difference} over par. The wind was not real, but blame it anyway.`;
    overlay.show({
      titleText: "Round over",
      copyText: `${totalStrokes} strokes for nine holes, par ${totalPar()}. ${verdict}`,
      action: "Tee off again",
      onAction: reset,
    });
  }

  function potted() {
    mode = "holed";
    holedDelay = 1.15;
    const under = holeStrokes < hole.par ? " — under par" : holeStrokes === hole.par ? " — par" : "";
    say(`Hole ${holeIndex + 1} in ${holeStrokes}${under}`);
    sound.tick(holeStrokes);
  }

  function inRect(x, y, rect) {
    return x > rect[0] && x < rect[0] + rect[2] && y > rect[1] && y < rect[1] + rect[3];
  }

  function waterCheck() {
    for (const rect of hole.water) {
      if (inRect(ball.x, ball.y, rect)) {
        ball.x = hole.tee.x;
        ball.y = hole.tee.y;
        ball.vx = 0;
        ball.vy = 0;
        totalStrokes += 1;
        holeStrokes += 1;
        api.setScore(totalStrokes);
        mode = "aim";
        say("Water — back to the tee, one shot penalty");
        sound.fail();
        return true;
      }
    }
    return false;
  }

  function wallHit(wall) {
    const ax = wall[0];
    const ay = wall[1];
    const bx = wall[2];
    const by = wall[3];
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSq = dx * dx + dy * dy || 1;
    const t = clamp(((ball.x - ax) * dx + (ball.y - ay) * dy) / lengthSq, 0, 1);
    const px = ax + dx * t;
    const py = ay + dy * t;
    const ox = ball.x - px;
    const oy = ball.y - py;
    const distance = Math.hypot(ox, oy);
    if (distance >= BALL_R || distance === 0) return;
    const nx = ox / distance;
    const ny = oy / distance;
    ball.x = px + nx * BALL_R;
    ball.y = py + ny * BALL_R;
    const along = ball.vx * nx + ball.vy * ny;
    if (along < 0) {
      ball.vx -= along * nx * 1.72;
      ball.vy -= along * ny * 1.72;
      ball.vx *= 0.86;
      ball.vy *= 0.86;
    }
  }

  function postHit(post) {
    const [px, py, radius] = post;
    const dx = ball.x - px;
    const dy = ball.y - py;
    const distance = Math.hypot(dx, dy) || 0.001;
    const minimum = radius + BALL_R;
    if (distance >= minimum) return;
    const nx = dx / distance;
    const ny = dy / distance;
    ball.x = px + nx * minimum;
    ball.y = py + ny * minimum;
    const along = ball.vx * nx + ball.vy * ny;
    if (along < 0) {
      ball.vx -= along * nx * 1.8;
      ball.vy -= along * ny * 1.8;
      ball.vx *= 0.88;
      ball.vy *= 0.88;
    }
  }

  function step(dt) {
    if (mode !== "roll") return;
    const sandy = hole.sand.some((rect) => inRect(ball.x, ball.y, rect));
    const drag = Math.pow(sandy ? 0.964 : 0.9935, dt * 60);
    ball.vx *= drag;
    ball.vy *= drag;
    const speed = Math.hypot(ball.vx, ball.vy);
    const steps = Math.max(1, Math.ceil((speed * dt) / 3.5));
    const sdt = dt / steps;

    for (let stepIndex = 0; stepIndex < steps; stepIndex += 1) {
      ball.x += ball.vx * sdt;
      ball.y += ball.vy * sdt;

      if (waterCheck()) return;

      for (let pass = 0; pass < 2; pass += 1) {
        for (const wall of BOUNDS) wallHit(wall);
        for (const wall of hole.walls) wallHit(wall);
        for (const post of hole.posts) postHit(post);
      }

      const toCupX = hole.cup.x - ball.x;
      const toCupY = hole.cup.y - ball.y;
      const toCup = Math.hypot(toCupX, toCupY) || 0.001;
      if (toCup < CUP_R + BALL_R) {
        const cupSpeed = Math.hypot(ball.vx, ball.vy);
        if (cupSpeed < 175) {
          ball.x = hole.cup.x;
          ball.y = hole.cup.y;
          ball.vx = 0;
          ball.vy = 0;
          potted();
          return;
        }
        ball.vx += (toCupX / toCup) * 40 * sdt * 60;
        ball.vy += (toCupY / toCup) * 40 * sdt * 60;
      } else if (toCup < 40) {
        ball.vx += (toCupX / toCup) * 16 * sdt * 60;
        ball.vy += (toCupY / toCup) * 16 * sdt * 60;
      }
    }

    if (Math.hypot(ball.vx, ball.vy) < 6) {
      ball.vx = 0;
      ball.vy = 0;
      mode = "aim";
      aimAngle = Math.atan2(hole.cup.y - ball.y, hole.cup.x - ball.x);
    }
  }

  function drawHole() {
    ctx.fillStyle = "#123528";
    ctx.fillRect(0, 0, W, H);

    const green = ctx.createLinearGradient(0, TOP, 0, BOTTOM);
    green.addColorStop(0, "#2f7a52");
    green.addColorStop(1, "#205a3d");
    ctx.fillStyle = green;
    ctx.fillRect(LEFT, TOP, RIGHT - LEFT, BOTTOM - TOP);

    ctx.fillStyle = "rgba(255,252,240,0.045)";
    for (let x = LEFT + 12; x < RIGHT; x += 18) {
      for (let y = TOP + 10; y < BOTTOM; y += 18) {
        ctx.fillRect(x, y, 1, 1);
      }
    }

    for (const rect of hole.sand) {
      ctx.fillStyle = "#d8bd83";
      ctx.fillRect(rect[0], rect[1], rect[2], rect[3]);
      ctx.fillStyle = "rgba(120,92,44,0.25)";
      for (let x = rect[0] + 8; x < rect[0] + rect[2]; x += 14) {
        for (let y = rect[1] + 8; y < rect[1] + rect[3]; y += 13) {
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }

    for (const rect of hole.water) {
      const water = ctx.createLinearGradient(0, rect[1], 0, rect[1] + rect[3]);
      water.addColorStop(0, "#2a6ea8");
      water.addColorStop(1, "#173f66");
      ctx.fillStyle = water;
      ctx.fillRect(rect[0], rect[1], rect[2], rect[3]);
      ctx.strokeStyle = "rgba(255,252,240,0.35)";
      ctx.lineWidth = 1;
      for (let y = rect[1] + 14; y < rect[1] + rect[3]; y += 22) {
        ctx.beginPath();
        ctx.moveTo(rect[0] + 8, y);
        ctx.bezierCurveTo(rect[0] + 24, y - 4, rect[0] + 46, y + 4, rect[0] + 62, y);
        ctx.stroke();
      }
    }

    ctx.lineCap = "round";
    for (const wall of [...BOUNDS, ...hole.walls]) {
      ctx.strokeStyle = "#1a1712";
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(wall[0], wall[1]);
      ctx.lineTo(wall[2], wall[3]);
      ctx.stroke();
      ctx.strokeStyle = "#f3e6c8";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(wall[0], wall[1]);
      ctx.lineTo(wall[2], wall[3]);
      ctx.stroke();
    }

    for (const post of hole.posts) {
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.beginPath();
      ctx.arc(post[0] + 2, post[1] + 3, post[2], 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#2a2118";
      ctx.beginPath();
      ctx.arc(post[0], post[1], post[2], 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f3e6c8";
      ctx.beginPath();
      ctx.arc(post[0] - post[2] * 0.2, post[1] - post[2] * 0.2, post[2] * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.beginPath();
    ctx.arc(hole.cup.x, hole.cup.y, CUP_R + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0a0806";
    ctx.beginPath();
    ctx.arc(hole.cup.x, hole.cup.y, CUP_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,252,240,0.5)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(hole.cup.x, hole.cup.y, CUP_R, Math.PI, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255,252,240,0.75)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hole.cup.x, hole.cup.y);
    ctx.lineTo(hole.cup.x, hole.cup.y - 34);
    ctx.stroke();
    ctx.fillStyle = COLORS.red;
    ctx.beginPath();
    ctx.moveTo(hole.cup.x, hole.cup.y - 34);
    ctx.lineTo(hole.cup.x + 20, hole.cup.y - 28);
    ctx.lineTo(hole.cup.x, hole.cup.y - 21);
    ctx.closePath();
    ctx.fill();
  }

  function drawAim() {
    if (mode !== "aim") return;
    const dx = Math.cos(aimAngle);
    const dy = Math.sin(aimAngle);
    for (let step = 14; step < 90 + power * 60; step += 11) {
      const alpha = 0.55 * (1 - step / (110 + power * 60));
      ctx.fillStyle = `rgba(255,252,240,${0.12 + alpha})`;
      ctx.beginPath();
      ctx.arc(ball.x + dx * step, ball.y + dy * step, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = COLORS.paper;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ball.x - dx * 12, ball.y - dy * 12);
    ctx.lineTo(ball.x - dx * (20 + power * 26), ball.y - dy * (20 + power * 26));
    ctx.stroke();
    ctx.fillStyle = "rgba(255,252,240,0.55)";
    ctx.font = "11px monospace";
    ctx.fillText("POWER", W - 106, H - 20);
    ctx.fillStyle = "rgba(255,252,240,0.16)";
    ctx.fillRect(W - 106, H - 14, 92, 4);
    ctx.fillStyle = COLORS.paper;
    ctx.fillRect(W - 106, H - 14, 92 * power, 4);
  }

  function drawBall() {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(ball.x + 2, ball.y + 3, BALL_R, BALL_R * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    const sheen = ctx.createRadialGradient(ball.x - 2, ball.y - 2, 1, ball.x, ball.y, BALL_R);
    sheen.addColorStop(0, "#ffffff");
    sheen.addColorStop(0.55, "#fffcf0");
    sheen.addColorStop(1, "#cfc3a6");
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(20,17,14,0.35)";
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(ball.x - 2 + i * 2.2, ball.y + 1, 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function draw() {
    drawHole();
    drawAim();
    drawBall();

    ctx.fillStyle = "rgba(255,252,240,0.82)";
    ctx.font = "bold 12px monospace";
    ctx.fillText(`HOLE ${holeIndex + 1}/9`, 20, 22);
    ctx.fillStyle = "rgba(255,252,240,0.5)";
    ctx.font = "11px monospace";
    ctx.fillText(`PAR ${hole.par} · STROKES ${holeStrokes} · TOTAL ${totalStrokes}`, 20, 38);
    ctx.textAlign = "right";
    ctx.fillText(`COURSE PAR ${totalPar()}`, W - 20, 22);
    ctx.textAlign = "left";

    if (messageAge < 2.4 && message) {
      ctx.textAlign = "center";
      ctx.fillStyle = `rgba(239,193,68,${Math.min(1, 2.4 - messageAge)})`;
      ctx.font = "bold 12px monospace";
      ctx.fillText(message, W / 2, 48);
      ctx.textAlign = "left";
    }

    if (mode === "aim" && totalStrokes === 0) {
      ctx.fillStyle = "rgba(255,252,240,0.38)";
      ctx.font = "11px monospace";
      ctx.textAlign = "center";
      ctx.fillText("DRAG TO AIM · RELEASE TO PUTT", W / 2, H - 8);
      ctx.textAlign = "left";
    }
  }

  function loop(now) {
    const dt = Math.min((now - (last || now)) / 1000, 0.033);
    last = now;
    messageAge += dt;
    if (mode === "roll") step(dt);
    if (mode === "holed") {
      holedDelay -= dt;
      if (holedDelay <= 0) nextHole();
    }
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
    const dx = x - ball.x;
    const dy = y - ball.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 5) return;
    aimAngle = Math.atan2(dy, dx);
    power = clamp((distance - 14) / 150, 0.08, 1);
  }

  function onDown(event) {
    if (mode !== "aim") return;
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
    event.preventDefault();
    aiming = false;
    if (moved) shoot();
  }

  function onCancel() {
    aiming = false;
    moved = false;
  }

  function onKeyDown(event) {
    const key = event.key.toLowerCase();
    if (mode !== "aim") return;
    if (key === "arrowleft" || key === "a") {
      event.preventDefault();
      aimAngle -= 0.04;
    } else if (key === "arrowright" || key === "d") {
      event.preventDefault();
      aimAngle += 0.04;
    } else if (key === "arrowup" || key === "w") {
      event.preventDefault();
      power = clamp(power + 0.035, 0.08, 1);
    } else if (key === "arrowdown" || key === "s") {
      event.preventDefault();
      power = clamp(power - 0.035, 0.08, 1);
    } else if (key === " " || key === "enter") {
      event.preventDefault();
      shoot();
    }
  }

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onCancel);
  window.addEventListener("keydown", onKeyDown);

  loadHole(0);
  draw();
  overlay.show({
    titleText: "Putt Club",
    copyText:
      "Nine holes of carpet, timber and one pond that has already decided it does not like you. Drag from the ball toward the cup, further for more power, and release. Sand eats your speed, water sends you back to the tee with a penalty.",
    action: "Tee off",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      mode = "over";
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
