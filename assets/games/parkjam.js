/* Park Jam — six crowded lots, one exit, and a gold car that needs the road. */
import { makeCanvas, makeOverlay, roundedRect } from "./shared.js";
import { sound } from "../audio.js";

const W = 480;
const H = 480;
const CELL = 64;
const BX = 48;
const BY = 80;
const COLS = 6;
const ROWS = 6;
const RETRY = { x: 330, y: 8, w: 134, h: 44 };

const LOTS = [
  {
    exit: 4,
    cars: [
      [2, 4, 2, "h", 1],
      [4, 3, 2, "v"],
      [0, 0, 2, "h"],
      [2, 2, 2, "h"],
      [1, 2, 2, "v"],
      [0, 4, 2, "v"],
      [2, 0, 3, "h"],
    ],
  },
  {
    exit: 1,
    cars: [
      [0, 1, 2, "h", 1],
      [1, 2, 3, "h"],
      [0, 2, 2, "v"],
      [4, 3, 2, "v"],
      [0, 5, 3, "h"],
      [4, 0, 2, "v"],
      [2, 0, 2, "h"],
    ],
  },
  {
    exit: 4,
    cars: [
      [0, 4, 2, "h", 1],
      [3, 2, 2, "h"],
      [0, 0, 3, "h"],
      [1, 1, 2, "h"],
      [2, 3, 3, "v"],
      [1, 2, 2, "h"],
      [5, 2, 2, "v"],
    ],
  },
  {
    exit: 4,
    cars: [
      [1, 4, 2, "h", 1],
      [2, 1, 3, "h"],
      [1, 0, 2, "v"],
      [1, 2, 2, "h"],
      [2, 3, 2, "h"],
      [4, 2, 3, "v"],
      [0, 1, 3, "v"],
    ],
  },
  {
    exit: 2,
    cars: [
      [0, 2, 2, "h", 1],
      [0, 3, 2, "v"],
      [4, 2, 3, "v"],
      [2, 2, 2, "v"],
      [3, 1, 3, "v"],
      [2, 0, 3, "h"],
      [2, 4, 2, "h"],
    ],
  },
  {
    exit: 2,
    cars: [
      [0, 2, 2, "h", 1],
      [3, 1, 2, "v"],
      [2, 1, 3, "v"],
      [1, 0, 3, "h"],
      [4, 2, 2, "v"],
      [0, 5, 3, "h"],
      [0, 4, 3, "h"],
    ],
  },
];

const COLOURS = ["#EFC144", "#D93A2B", "#7FC8F8", "#6FBF73", "#B06AD9", "#E08A3C", "#FFFCF0"];

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Park Jam: six by six parking lots with a gold car to free");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let cars = [];
  let lotIndex = 0;
  let bankedMoves = 0;
  let lotMoves = 0;
  let selected = null;
  let drag = null;
  let leaving = null;
  let state = "ready";
  let lotFlash = 0;
  let raf = 0;
  let last = 0;
  let time = 0;

  function lot() {
    return LOTS[lotIndex];
  }

  function loadLot(index) {
    lotIndex = index;
    const source = LOTS[index];
    cars = source.cars.map(([x, y, len, dir, gold], number) => ({
      x,
      y,
      len,
      dir,
      gold: Boolean(gold),
      colour: COLOURS[number % COLOURS.length],
      startX: x,
      startY: y,
    }));
    lotMoves = 0;
    selected = null;
    drag = null;
    leaving = null;
    api.setScore(bankedMoves);
  }

  function reset() {
    bankedMoves = 0;
    lotMoves = 0;
    drag = null;
    selected = null;
    state = "run";
    lotFlash = 0;
    time = 0;
    loadLot(0);
    overlay.hide();
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  function finish() {
    if (state === "over") return;
    state = "over";
    api.submit(bankedMoves);
    overlay.show({
      titleText: "All lots clear",
      copyText: `${bankedMoves} slide${bankedMoves === 1 ? "" : "s"} for six lots. ${bankedMoves <= 30 ? "That is valet-level parking." : "The cars are out; the paintwork is a separate matter."}`,
      action: "Park them again",
      onAction: reset,
    });
  }

  function occupant(x, y, ignore) {
    for (let i = cars.length - 1; i >= 0; i -= 1) {
      const car = cars[i];
      if (car === ignore) continue;
      if (car.dir === "h") {
        if (y === car.y && x >= car.x && x < car.x + car.len) return car;
      } else if (x === car.x && y >= car.y && y < car.y + car.len) {
        return car;
      }
    }
    return null;
  }

  function canSlide(car, delta) {
    if (delta === 0) return true;
    const sign = Math.sign(delta);
    for (let step = 1; step <= Math.abs(delta); step += 1) {
      if (car.dir === "h") {
        const nx = car.x + sign * step;
        if (nx < 0 || nx + car.len > COLS) return false;
        const edge = sign > 0 ? nx + car.len - 1 : nx;
        if (occupant(edge, car.y, car)) return false;
      } else {
        const ny = car.y + sign * step;
        if (ny < 0 || ny + car.len > ROWS) return false;
        const edge = sign > 0 ? ny + car.len - 1 : ny;
        if (occupant(car.x, edge, car)) return false;
      }
    }
    return true;
  }

  function rangeFor(car) {
    let min = 0;
    let max = 0;
    while (canSlide(car, min - 1)) min -= 1;
    while (canSlide(car, max + 1)) max += 1;
    return { min, max };
  }

  function dotsFor(car) {
    const { min, max } = rangeFor(car);
    const dots = [];
    for (let offset = min; offset <= max; offset += 1) {
      if (offset === 0) continue;
      dots.push({
        offset,
        x: BX + (car.x + (car.dir === "h" ? offset : 0)) * CELL + (car.dir === "h" ? car.len * CELL : CELL) / 2,
        y: BY + (car.y + (car.dir === "v" ? offset : 0)) * CELL + (car.dir === "v" ? car.len * CELL : CELL) / 2,
      });
    }
    return dots;
  }

  function checkGold(car) {
    if (!car.gold) return false;
    if (car.dir === "h" && car.x + car.len >= COLS) {
      leaving = { car, offset: 0, timer: 0 };
      selected = null;
      return true;
    }
    return false;
  }

  function moveBy(car, offset) {
    if (!canSlide(car, offset)) return false;
    if (car.dir === "h") car.x += offset;
    else car.y += offset;
    lotMoves += 1;
    api.setScore(bankedMoves + lotMoves);
    sound.click();
    checkGold(car);
    return true;
  }

  function nextLot() {
    bankedMoves += lotMoves;
    lotMoves = 0;
    if (lotIndex + 1 >= LOTS.length) {
      finish();
      return;
    }
    lotFlash = 0.5;
    loadLot(lotIndex + 1);
    sound.click();
  }

  function retryLot() {
    loadLot(lotIndex);
  }

  function update(dt) {
    time += dt;
    lotFlash = Math.max(0, lotFlash - dt);
    if (leaving) {
      leaving.timer += dt;
      leaving.offset += dt * 9;
      if (leaving.timer > 0.55) {
        const car = leaving.car;
        leaving = null;
        cars = cars.filter((entry) => entry !== car);
        nextLot();
      }
    }
  }

  function drawBoard() {
    const backdrop = ctx.createLinearGradient(0, 0, 0, H);
    backdrop.addColorStop(0, "#151218");
    backdrop.addColorStop(1, "#0a080c");
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255,252,240,0.55)";
    ctx.font = "11px monospace";
    ctx.fillText("LOT", 16, 28);
    ctx.fillStyle = "#FFFCF0";
    ctx.font = "bold 20px monospace";
    ctx.fillText(`${lotIndex + 1}/${LOTS.length}`, 16, 52);

    ctx.fillStyle = "rgba(255,252,240,0.55)";
    ctx.font = "11px monospace";
    ctx.fillText("MOVES", 112, 28);
    ctx.fillStyle = "#EFC144";
    ctx.font = "bold 20px monospace";
    ctx.fillText(String(lotMoves), 112, 52);

    ctx.fillStyle = "rgba(255,252,240,0.35)";
    ctx.font = "10px monospace";
    ctx.fillText(`TOTAL ${bankedMoves + lotMoves}`, 112, 67);

    roundedRect(ctx, RETRY.x, RETRY.y, RETRY.w, RETRY.h, 5);
    ctx.strokeStyle = "rgba(255,252,240,0.25)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,252,240,0.55)";
    ctx.font = "11px monospace";
    ctx.textAlign = "center";
    ctx.fillText("RETRY LOT", RETRY.x + RETRY.w / 2, RETRY.y + 27);
    ctx.textAlign = "left";

    ctx.fillStyle = "#29252e";
    ctx.fillRect(BX, BY, COLS * CELL, ROWS * CELL);
    ctx.strokeStyle = "rgba(239,193,68,0.28)";
    ctx.lineWidth = 2;
    ctx.strokeRect(BX, BY, COLS * CELL, ROWS * CELL);

    ctx.strokeStyle = "rgba(255,252,240,0.14)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= COLS; x += 1) {
      ctx.beginPath();
      ctx.moveTo(BX + x * CELL, BY);
      ctx.lineTo(BX + x * CELL, BY + ROWS * CELL);
      ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y += 1) {
      ctx.beginPath();
      ctx.moveTo(BX, BY + y * CELL);
      ctx.lineTo(BX + COLS * CELL, BY + y * CELL);
      ctx.stroke();
    }

    ctx.fillStyle = "rgba(255,252,240,0.22)";
    ctx.font = "10px monospace";
    for (let y = 0; y < ROWS; y += 1) {
      ctx.fillText(`P${y + 1}`, BX + 4, BY + y * CELL + 12);
    }

    const exitY = BY + lot().exit * CELL;
    ctx.fillStyle = "#0a080c";
    ctx.fillRect(BX + COLS * CELL, exitY + 4, 24, CELL - 8);
    ctx.fillStyle = "rgba(239,193,68,0.8)";
    ctx.font = "bold 10px monospace";
    ctx.save();
    ctx.translate(BX + COLS * CELL + 36, exitY + CELL / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.fillText("EXIT", 0, 0);
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(BX + COLS * CELL + 8, exitY + CELL / 2);
    ctx.lineTo(BX + COLS * CELL + 20, exitY + CELL / 2 - 8);
    ctx.lineTo(BX + COLS * CELL + 20, exitY + CELL / 2 + 8);
    ctx.closePath();
    ctx.fill();
  }

  function drawCar(car, offset = { x: 0, y: 0 }, alpha = 1) {
    const x = BX + (car.x + offset.x) * CELL;
    const y = BY + (car.y + offset.y) * CELL;
    const horizontal = car.dir === "h";
    const w = horizontal ? car.len * CELL : CELL;
    const h = horizontal ? CELL : car.len * CELL;
    ctx.save();
    ctx.globalAlpha = alpha;

    ctx.fillStyle = "rgba(0,0,0,0.4)";
    roundedRect(ctx, x + 7, y + 8, w - 12, h - 12, 9);
    ctx.fill();

    ctx.fillStyle = car.gold ? "#EFC144" : car.colour;
    roundedRect(ctx, x + 5, y + 5, w - 10, h - 10, 9);
    ctx.fill();
    ctx.strokeStyle = car.gold ? "rgba(255,252,240,0.9)" : "rgba(20,17,14,0.35)";
    ctx.lineWidth = car.gold ? 2 : 1;
    ctx.stroke();

    ctx.fillStyle = "rgba(20,17,14,0.42)";
    if (horizontal) {
      roundedRect(ctx, x + w * 0.42, y + 17, w * 0.2, h - 34, 4);
      ctx.fill();
      ctx.fillStyle = "rgba(255,252,240,0.55)";
      roundedRect(ctx, x + w * 0.16, y + 18, w * 0.14, h - 36, 3);
      ctx.fill();
      roundedRect(ctx, x + w * 0.74, y + 18, w * 0.1, h - 36, 3);
      ctx.fill();
    } else {
      roundedRect(ctx, x + 17, y + h * 0.42, w - 34, h * 0.2, 4);
      ctx.fill();
      ctx.fillStyle = "rgba(255,252,240,0.55)";
      roundedRect(ctx, x + 18, y + h * 0.16, w - 36, h * 0.14, 3);
      ctx.fill();
      roundedRect(ctx, x + 18, y + h * 0.74, w - 36, h * 0.1, 3);
      ctx.fill();
    }

    if (car.gold) {
      ctx.fillStyle = "#2036DE";
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFCF0";
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("\u2605", x + w / 2, y + h / 2 + 1);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
    }
    ctx.restore();
  }

  function draw() {
    drawBoard();

    for (const car of cars) {
      if (leaving && car === leaving.car) {
        drawCar(car, { x: leaving.offset, y: 0 }, Math.max(0, 1 - leaving.timer));
      } else {
        const isDrag = drag && drag.car === car && drag.offset !== 0;
        drawCar(
          car,
          isDrag ? { x: car.dir === "h" ? drag.offset : 0, y: car.dir === "v" ? drag.offset : 0 } : { x: 0, y: 0 },
        );
      }
    }

    if (selected !== null && !drag) {
      const car = cars[selected];
      if (car) {
        for (const dot of dotsFor(car)) {
          ctx.fillStyle = "rgba(239,193,68,0.82)";
          ctx.beginPath();
          ctx.arc(dot.x, dot.y, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(20,17,14,0.5)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.strokeStyle = "rgba(239,193,68,0.8)";
        ctx.lineWidth = 2;
        const px = BX + car.x * CELL + 3;
        const py = BY + car.y * CELL + 3;
        const pw = (car.dir === "h" ? car.len : 1) * CELL - 6;
        const ph = (car.dir === "v" ? car.len : 1) * CELL - 6;
        roundedRect(ctx, px, py, pw, ph, 8);
        ctx.stroke();
      }
    }

    if (lotFlash > 0) {
      ctx.textAlign = "center";
      ctx.fillStyle = `rgba(239,193,68,${Math.min(1, lotFlash * 2)})`;
      ctx.font = "bold 24px monospace";
      ctx.fillText("LOT CLEARED", W / 2, BY - 14);
      ctx.textAlign = "left";
    }

    ctx.fillStyle = "rgba(255,252,240,0.32)";
    ctx.font = "10px monospace";
    ctx.fillText("DRAG A CAR ALONG ITS BAY · GOLD CAR TO THE EXIT", 16, H - 4);

    if (state === "ready") {
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(0, 0, W, H);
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

  function cellFromPoint(px, py) {
    const x = Math.floor((px - BX) / CELL);
    const y = Math.floor((py - BY) / CELL);
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
    return { x, y };
  }

  function carAt(px, py) {
    const cell = cellFromPoint(px, py);
    if (!cell) return -1;
    for (let i = cars.length - 1; i >= 0; i -= 1) {
      const car = cars[i];
      if (car.dir === "h") {
        if (cell.y === car.y && cell.x >= car.x && cell.x < car.x + car.len) return i;
      } else if (cell.x === car.x && cell.y >= car.y && cell.y < car.y + car.len) {
        return i;
      }
    }
    return -1;
  }

  function onDown(event) {
    if (state !== "run" || leaving) return;
    event.preventDefault();
    const p = point(event);
    canvas.setPointerCapture?.(event.pointerId);

    if (p.x >= RETRY.x && p.x <= RETRY.x + RETRY.w && p.y >= RETRY.y && p.y <= RETRY.y + RETRY.h) {
      retryLot();
      return;
    }

    if (selected !== null) {
      const car = cars[selected];
      if (car) {
        for (const dot of dotsFor(car)) {
          if (Math.hypot(p.x - dot.x, p.y - dot.y) < 19) {
            moveBy(car, dot.offset);
            return;
          }
        }
      }
    }

    const index = carAt(p.x, p.y);
    if (index >= 0) {
      selected = index;
      const car = cars[index];
      drag = { car, startX: p.x, startY: p.y, offset: 0 };
      return;
    }
    selected = null;
    drag = null;
  }

  function onMove(event) {
    if (!drag) return;
    const p = point(event);
    const car = drag.car;
    const { min, max } = rangeFor(car);
    const delta = car.dir === "h" ? (p.x - drag.startX) / CELL : (p.y - drag.startY) / CELL;
    drag.offset = Math.max(min, Math.min(max, Math.round(delta)));
  }

  function onUp(event) {
    if (!drag) return;
    event.preventDefault();
    const offset = drag.offset;
    const car = drag.car;
    drag = null;
    if (offset !== 0) {
      if (!moveBy(car, offset)) selected = cars.indexOf(car);
    }
  }

  function onCancel() {
    drag = null;
    selected = null;
  }

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onCancel);

  draw();
  overlay.show({
    titleText: "Park Jam",
    copyText:
      "Six lots, one exit on the right, and a gold car that has somewhere to be. Drag any car along its bay, or tap it and then tap a gold dot to slide it. Get the gold car to the exit in as few slides as you can across all six lots.",
    action: "Open the lot",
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
