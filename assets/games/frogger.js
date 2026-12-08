/* Road Hop — cross the traffic and the river without getting flattened or soaked. */
import { makeCanvas, makeOverlay, COLORS } from "./shared.js";

const CELL = 42;
const COLS = 10;
const ROWS = 10;
const W = COLS * CELL;
const H = ROWS * CELL;
const CAR_W = 48;
const CAR_H = 28;

const LANES = [
  { kind: "goal", row: 0 },
  { kind: "grass", row: 1 },
  { kind: "road", row: 2, dir: 1, speed: 0.13, gap: 210, len: CAR_W },
  { kind: "road", row: 3, dir: -1, speed: 0.17, gap: 230, len: CAR_W },
  { kind: "road", row: 4, dir: 1, speed: 0.1, gap: 190, len: CAR_W },
  { kind: "grass", row: 5 },
  { kind: "water", row: 6, dir: 1, speed: 0.07, gap: 178, len: 84 },
  { kind: "water", row: 7, dir: -1, speed: 0.09, gap: 214, len: 126 },
  { kind: "water", row: 8, dir: 1, speed: 0.06, gap: 178, len: 84 },
  { kind: "grass", row: 9 },
];

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Road Hop: a frog crossing traffic and a river");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  const lanes = LANES.map((lane) => ({ ...lane, stuff: [] }));
  const frog = { x: W / 2, y: 9 * CELL + CELL / 2 };
  let score = 0;
  let lives = 3;
  let speedUp = 1;
  let state = "ready";
  let raf = 0;
  let last = 0;
  let flash = 0;

  function fillRoad() {
    for (const lane of lanes) {
      if (lane.kind !== "road" && lane.kind !== "water") continue;
      lane.stuff = [];
      for (let x = -lane.len; x < W + lane.len; x += lane.gap) {
        lane.stuff.push({ x });
      }
    }
  }

  function resetFrog() {
    frog.x = W / 2;
    frog.y = 9 * CELL + CELL / 2;
  }

  function start() {
    fillRoad();
    resetFrog();
    score = 0;
    lives = 3;
    speedUp = 1;
    state = "play";
    api.setScore(0);
    overlay.hide();
  }

  function end() {
    state = "done";
    api.submit(score);
    overlay.show({
      titleText: "Splat",
      copyText: `You made ${score} crossing${score === 1 ? "" : "s"} before the traffic won.`,
      action: "Hop again",
      onAction: start,
    });
  }

  function loseLife() {
    lives -= 1;
    flash = 260;
    if (lives <= 0) end();
    else resetFrog();
  }

  const rowAt = (y) => Math.max(0, Math.min(ROWS - 1, Math.round((y - CELL / 2) / CELL)));

  function laneFor(y) {
    return lanes[rowAt(y)] || lanes[ROWS - 1];
  }

  function move(dx, dy) {
    if (state !== "play") return;
    const nextX = Math.max(CELL / 2, Math.min(W - CELL / 2, frog.x + dx * CELL));
    const nextY = Math.max(CELL / 2, Math.min(H - CELL / 2, frog.y + dy * CELL));
    frog.x = nextX;
    frog.y = nextY;
    if (rowAt(frog.y) === 0) {
      score += 10;
      api.setScore(score);
      speedUp = Math.min(1.7, speedUp + 0.05);
      resetFrog();
    }
  }

  function update(dt) {
    for (const lane of lanes) {
      if (lane.kind !== "road" && lane.kind !== "water") continue;
      for (const item of lane.stuff) {
        item.x += lane.dir * lane.speed * speedUp * dt;
        if (lane.dir > 0 && item.x > W + 10) item.x = -lane.len - 10;
        if (lane.dir < 0 && item.x < -lane.len - 10) item.x = W + 10;
      }
    }

    if (state !== "play") return;
    if (flash > 0) flash -= dt;

    const lane = laneFor(frog.y);
    if (lane.kind === "water") {
      const support = lane.stuff.find((item) => frog.x >= item.x - 2 && frog.x <= item.x + lane.len + 2);
      if (!support) {
        loseLife();
        return;
      }
      frog.x += lane.dir * lane.speed * speedUp * dt;
      if (frog.x < 6 || frog.x > W - 6) {
        loseLife();
        return;
      }
    }

    if (lane.kind === "road") {
      for (const car of lane.stuff) {
        if (Math.abs(frog.x - (car.x + CAR_W / 2)) < CAR_W / 2 + 12) {
          loseLife();
          return;
        }
      }
    }
  }

  function draw() {
    ctx.fillStyle = "#0b0908";
    ctx.fillRect(0, 0, W, H);

    for (const lane of lanes) {
      const y = lane.row * CELL;
      if (lane.kind === "road") {
        ctx.fillStyle = "#241f1a";
        ctx.fillRect(0, y, W, CELL);
        ctx.fillStyle = "rgba(255,252,240,0.16)";
        for (let x = 6; x < W; x += 28) ctx.fillRect(x, y + CELL / 2 - 1, 14, 2);
      } else if (lane.kind === "water") {
        ctx.fillStyle = "#14305c";
        ctx.fillRect(0, y, W, CELL);
        ctx.fillStyle = "rgba(255,252,240,0.12)";
        for (let x = 8; x < W; x += 34) ctx.fillRect(x, y + 12, 16, 2);
      } else if (lane.kind === "goal") {
        ctx.fillStyle = "#1e4d2b";
        ctx.fillRect(0, y, W, CELL);
        ctx.fillStyle = COLORS.paper;
        for (let x = 6; x < W; x += 30) ctx.fillRect(x, y + 10, 14, CELL - 20);
      } else {
        ctx.fillStyle = "#1e4d2b";
        ctx.fillRect(0, y, W, CELL);
      }

      for (const item of lane.stuff) {
        const top = y + (CELL - CAR_H) / 2;
        if (lane.kind === "road") {
          ctx.fillStyle = COLORS.red;
          ctx.fillRect(item.x, top, CAR_W, CAR_H);
          ctx.fillStyle = COLORS.cream;
          ctx.fillRect(item.x + 8, top + 4, 10, 6);
          ctx.fillRect(item.x + CAR_W - 18, top + 4, 10, 6);
        } else if (lane.kind === "water") {
          ctx.fillStyle = "#6b4a25";
          ctx.fillRect(item.x, y + 12, lane.len, CELL - 24);
          ctx.fillStyle = "rgba(255,252,240,0.25)";
          ctx.fillRect(item.x + 4, y + 15, lane.len - 8, 3);
        }
      }
    }

    ctx.globalAlpha = flash > 0 && Math.floor(flash / 70) % 2 === 0 ? 0.3 : 1;
    ctx.fillStyle = flash > 0 ? COLORS.red : "#7ed957";
    ctx.beginPath();
    ctx.arc(frog.x, frog.y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0b0908";
    ctx.beginPath();
    ctx.arc(frog.x - 4, frog.y - 4, 2, 0, Math.PI * 2);
    ctx.arc(frog.x + 4, frog.y - 4, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = "rgba(255,252,240,0.8)";
    ctx.font = "12px monospace";
    ctx.fillText(`LIVES ${Math.max(lives, 0)}`, 8, H - 8);
    ctx.fillText(`HOP ${score}`, W - 62, H - 8);
  }

  function step(now) {
    const dt = Math.min(now - (last || now), 48);
    last = now;
    update(dt);
    draw();
    raf = requestAnimationFrame(step);
  }

  function onKeyDown(event) {
    if (state !== "play") return;
    switch (event.key) {
      case "ArrowUp":
      case "w":
      case "W":
        event.preventDefault();
        move(0, -1);
        break;
      case "ArrowDown":
      case "s":
      case "S":
        event.preventDefault();
        move(0, 1);
        break;
      case "ArrowLeft":
      case "a":
      case "A":
        event.preventDefault();
        move(-1, 0);
        break;
      case "ArrowRight":
      case "d":
      case "D":
        event.preventDefault();
        move(1, 0);
        break;
      default:
        break;
    }
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (state !== "play") return;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    if (Math.abs(x - (frog.x / W) * rect.width) > Math.abs(y - (frog.y / H) * rect.height)) {
      move(x > (frog.x / W) * rect.width ? 1 : -1, 0);
    } else {
      move(0, y < (frog.y / H) * rect.height ? -1 : 1);
    }
  });

  window.addEventListener("keydown", onKeyDown);

  fillRoad();
  raf = requestAnimationFrame(step);

  overlay.show({
    titleText: "Road Hop",
    copyText: "Arrow keys hop the frog one square at a time. Cars flatten you, water drowns you, logs carry you. Reach the lit strip at the top for ten points.",
    action: "Start hopping",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      root.innerHTML = "";
    },
  };
}
