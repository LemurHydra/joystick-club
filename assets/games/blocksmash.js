/* Block Party — an eight by eight board, three pieces, and no room to be tidy. */
import { clamp, makeCanvas, makeOverlay, roundedRect } from "./shared.js";
import { sound } from "../audio.js";

const W = 400;
const H = 480;
const COLS = 8;
const ROWS = 8;
const CELL = 40;
const BOARD_X = (W - COLS * CELL) / 2;
const BOARD_Y = 76;
const TRAY_Y = 424;

const COLOURS = ["#EFC144", "#2036DE", "#D93A2B", "#7FC8F8", "#B06AD9", "#6FBF73"];

const SHAPES = [
  [[0, 0]],
  [[0, 0], [1, 0]],
  [[0, 0], [0, 1]],
  [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [0, 1], [0, 2]],
  [[0, 0], [1, 0], [2, 0], [3, 0]],
  [[0, 0], [0, 1], [0, 2], [0, 3]],
  [[0, 0], [1, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
  [[0, 0], [0, 1], [1, 1], [1, 2]],
  [[0, 1], [1, 1], [1, 0], [2, 1]],
  [[0, 0], [1, 0], [1, 1], [2, 1]],
  [[0, 1], [1, 1], [1, 0], [2, 0]],
  [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]],
  [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]],
  [[0, 0], [0, 1], [1, 1], [2, 1]],
];

function normalise(cells) {
  const minX = Math.min(...cells.map(([x]) => x));
  const minY = Math.min(...cells.map(([, y]) => y));
  return cells.map(([x, y]) => [x - minX, y - minY]);
}

const NORMALISED = SHAPES.map((cells) => {
  const shape = normalise(cells);
  return {
    cells: shape,
    w: Math.max(...shape.map(([x]) => x)) + 1,
    h: Math.max(...shape.map(([, y]) => y)) + 1,
  };
});

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Block Party: an eight by eight block board and a tray of three pieces");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let board = [];
  let tray = [null, null, null];
  let score = 0;
  let streak = 0;
  let state = "ready";
  let selected = null;
  let drag = null;
  let pops = [];
  let message = "";
  let messageAge = 0;
  let raf = 0;
  let last = 0;

  function emptyBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function randomPiece() {
    const shape = NORMALISED[Math.floor(Math.random() * NORMALISED.length)];
    return {
      cells: shape.cells,
      w: shape.w,
      h: shape.h,
      colour: COLOURS[Math.floor(Math.random() * COLOURS.length)],
    };
  }

  function fits(piece, cx, cy) {
    if (!piece) return false;
    if (cx < 0 || cy < 0 || cx + piece.w > COLS || cy + piece.h > ROWS) return false;
    return piece.cells.every(([x, y]) => !board[cy + y][cx + x]);
  }

  function anyMove() {
    return tray.some((piece) => {
      if (!piece) return false;
      for (let y = 0; y <= ROWS - piece.h; y += 1) {
        for (let x = 0; x <= COLS - piece.w; x += 1) {
          if (fits(piece, x, y)) return true;
        }
      }
      return false;
    });
  }

  function deal() {
    tray = [randomPiece(), randomPiece(), randomPiece()];
    selected = null;
    if (!anyMove()) finish();
  }

  function reset() {
    board = emptyBoard();
    score = 0;
    streak = 0;
    pops = [];
    message = "";
    messageAge = 0;
    selected = null;
    drag = null;
    state = "run";
    api.setScore(0);
    overlay.hide();
    deal();
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  function finish() {
    if (state === "over") return;
    state = "over";
    drag = null;
    api.submit(score);
    overlay.show({
      titleText: "No room",
      copyText: `${score} points before the board closed. ${streak > 1 ? `Best run of clears: ${streak}.` : "Clear rows and columns to keep the tray moving."}`,
      action: "Clear the table",
      onAction: reset,
    });
    sound.fail();
  }

  function place(index, cx, cy) {
    const piece = tray[index];
    if (!fits(piece, cx, cy)) return false;
    for (const [x, y] of piece.cells) {
      board[cy + y][cx + x] = piece.colour;
      pops.push({ x: cx + x, y: cy + y, colour: piece.colour, t: 0.16, life: 0.16 });
    }
    score += piece.cells.length;
    tray[index] = null;

    const fullRows = [];
    const fullCols = [];
    for (let y = 0; y < ROWS; y += 1) {
      if (board[y].every(Boolean)) fullRows.push(y);
    }
    for (let x = 0; x < COLS; x += 1) {
      if (board.every((row) => row[x])) fullCols.push(x);
    }
    const lines = fullRows.length + fullCols.length;
    if (lines) {
      for (const y of fullRows) {
        for (let x = 0; x < COLS; x += 1) {
          pops.push({ x, y, colour: board[y][x], t: 0.34, life: 0.34 });
          board[y][x] = null;
        }
      }
      for (const x of fullCols) {
        for (let y = 0; y < ROWS; y += 1) {
          if (!board[y][x]) continue;
          pops.push({ x, y, colour: board[y][x], t: 0.34, life: 0.34 });
          board[y][x] = null;
        }
      }
      streak += 1;
      score += lines * 10 + (lines - 1) * 15 + Math.min(20, streak * 3);
      message = lines > 1 ? `${lines} lines at once` : "Line clear";
      messageAge = 0;
      sound.tick(lines);
    } else {
      streak = 0;
    }

    api.setScore(score);
    if (tray.every((piece) => piece === null)) deal();
    else if (!anyMove()) finish();
    selected = null;
    return true;
  }

  function cellFromPoint(px, py) {
    const cx = Math.round((px - BOARD_X - CELL / 2) / CELL);
    const cy = Math.round((py - BOARD_Y - CELL / 2) / CELL);
    if (cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS) return null;
    return { cx, cy };
  }

  function traySlot(index) {
    return { x: 16 + index * 124, y: TRAY_Y, w: 116, h: 56 };
  }

  function pieceRect(piece, cx, cy) {
    return { x: BOARD_X + cx * CELL, y: BOARD_Y + cy * CELL, w: piece.w * CELL, h: piece.h * CELL };
  }

  function hitTray(px, py) {
    for (let i = 0; i < tray.length; i += 1) {
      if (!tray[i]) continue;
      const slot = traySlot(i);
      if (px >= slot.x && px <= slot.x + slot.w && py >= slot.y && py <= slot.y + slot.h) return i;
    }
    return -1;
  }

  function dragOrigin(px, py) {
    return { left: px - drag.grabX * CELL, top: py - drag.grabY * CELL };
  }

  function dragCell(px, py) {
    const piece = tray[drag.index];
    if (!piece) return null;
    const origin = dragOrigin(px, py);
    return cellFromPoint(origin.left + CELL / 2, origin.top + CELL / 2);
  }

  function onDown(event) {
    if (state !== "run") return;
    event.preventDefault();
    const p = point(event);
    const index = hitTray(p.x, p.y);
    if (index >= 0) {
      selected = index;
      const piece = tray[index];
      const slot = traySlot(index);
      const scale = 20;
      const pieceLeft = slot.x + slot.w / 2 - (piece.w * scale) / 2;
      const pieceTop = slot.y + slot.h / 2 - (piece.h * scale) / 2;
      drag = {
        index,
        grabX: clamp((p.x - pieceLeft) / scale, 0, piece.w),
        grabY: clamp((p.y - pieceTop) / scale, 0, piece.h),
        startX: p.x,
        startY: p.y,
        px: p.x,
        py: p.y,
        moved: false,
      };
      canvas.setPointerCapture?.(event.pointerId);
      return;
    }
    if (selected !== null) {
      const cell = cellFromPoint(p.x, p.y);
      if (cell && place(selected, cell.cx, cell.cy)) sound.click();
    }
  }

  function onMove(event) {
    if (!drag) return;
    const p = point(event);
    drag.px = p.x;
    drag.py = p.y;
    if (Math.hypot(p.x - drag.startX, p.y - drag.startY) > 8) drag.moved = true;
  }

  function onUp(event) {
    if (!drag) return;
    event.preventDefault();
    const p = point(event);
    const cell = dragCell(p.x, p.y);
    if (drag.moved && cell && place(drag.index, cell.cx, cell.cy)) {
      sound.click();
    } else {
      selected = drag.index;
    }
    drag = null;
  }

  function draw() {
    const backdrop = ctx.createLinearGradient(0, 0, 0, H);
    backdrop.addColorStop(0, "#1a1730");
    backdrop.addColorStop(1, "#0d0b14");
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255,252,240,0.55)";
    ctx.font = "10px monospace";
    ctx.fillText("SCORE", 16, 24);
    ctx.fillStyle = "#FFFCF0";
    ctx.font = "bold 24px monospace";
    ctx.fillText(String(score), 16, 50);
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255,252,240,0.45)";
    ctx.font = "10px monospace";
    ctx.fillText(streak > 1 ? `STREAK ×${streak}` : "CLEAR LINES", W - 16, 24);
    ctx.textAlign = "left";

    roundedRect(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * CELL + 16, ROWS * CELL + 16, 10);
    ctx.fillStyle = "rgba(8,6,12,0.7)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,252,240,0.09)";
    ctx.lineWidth = 1;
    ctx.stroke();

    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        const px = BOARD_X + x * CELL;
        const py = BOARD_Y + y * CELL;
        ctx.fillStyle = "rgba(255,252,240,0.045)";
        roundedRect(ctx, px + 2, py + 2, CELL - 4, CELL - 4, 5);
        ctx.fill();
        const colour = board[y][x];
        if (colour) {
          ctx.fillStyle = colour;
          roundedRect(ctx, px + 2, py + 2, CELL - 4, CELL - 4, 5);
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.22)";
          roundedRect(ctx, px + 5, py + 5, CELL - 10, 7, 3);
          ctx.fill();
          ctx.fillStyle = "rgba(0,0,0,0.16)";
          roundedRect(ctx, px + 5, py + CELL - 12, CELL - 10, 7, 3);
          ctx.fill();
        }
      }
    }

    if (drag && drag.moved) {
      const piece = tray[drag.index];
      const cell = dragCell(drag.px, drag.py);
      if (piece) {
        const ok = cell && fits(piece, cell.cx, cell.cy);
        const origin = ok ? { left: BOARD_X + cell.cx * CELL, top: BOARD_Y + cell.cy * CELL } : dragOrigin(drag.px, drag.py);
        for (const [x, y] of piece.cells) {
          const px = origin.left + x * CELL;
          const py = origin.top + y * CELL;
          ctx.globalAlpha = ok ? 0.42 : 0.28;
          ctx.fillStyle = ok ? piece.colour : "#D93A2B";
          roundedRect(ctx, px + 2, py + 2, CELL - 4, CELL - 4, 5);
          ctx.fill();
          ctx.globalAlpha = 1;
          if (!ok) {
            ctx.strokeStyle = "rgba(217,58,43,0.8)";
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        }
      }
    }

    if (selected !== null && !drag) {
      const piece = tray[selected];
      if (piece) {
        for (let y = 0; y <= ROWS - piece.h; y += 1) {
          for (let x = 0; x <= COLS - piece.w; x += 1) {
            if (!fits(piece, x, y)) continue;
            const px = BOARD_X + x * CELL + CELL / 2;
            const py = BOARD_Y + y * CELL + CELL / 2;
            ctx.fillStyle = "rgba(239,193,68,0.28)";
            ctx.beginPath();
            ctx.arc(px, py, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    for (const pop of pops) {
      const progress = 1 - pop.t / pop.life;
      const px = BOARD_X + pop.x * CELL + CELL / 2;
      const py = BOARD_Y + pop.y * CELL + CELL / 2;
      ctx.globalAlpha = 1 - progress;
      ctx.fillStyle = pop.colour;
      ctx.beginPath();
      ctx.arc(px, py, (CELL / 2) * (1 - progress * 0.7), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    for (let i = 0; i < tray.length; i += 1) {
      const slot = traySlot(i);
      const active = selected === i;
      ctx.fillStyle = active ? "rgba(239,193,68,0.12)" : "rgba(255,252,240,0.04)";
      roundedRect(ctx, slot.x, slot.y, slot.w, slot.h, 8);
      ctx.fill();
      if (active) {
        ctx.strokeStyle = "rgba(239,193,68,0.5)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      const piece = tray[i];
      if (!piece || i === drag?.index) continue;
      const scale = 20;
      const offsetX = slot.x + slot.w / 2 - (piece.w * scale) / 2;
      const offsetY = slot.y + slot.h / 2 - (piece.h * scale) / 2;
      for (const [x, y] of piece.cells) {
        ctx.fillStyle = piece.colour;
        roundedRect(ctx, offsetX + x * scale + 1, offsetY + y * scale + 1, scale - 2, scale - 2, 3);
        ctx.fill();
      }
    }



    if (messageAge < 1.6 && message) {
      ctx.textAlign = "center";
      ctx.fillStyle = `rgba(239,193,68,${Math.min(1, 1.6 - messageAge)})`;
      ctx.font = "bold 12px monospace";
      ctx.fillText(message, W / 2, BOARD_Y - 20);
      ctx.textAlign = "left";
    }
  }

  function loop(now) {
    const dt = Math.min((now - (last || now)) / 1000, 0.05);
    last = now;
    messageAge += dt;
    for (const pop of pops) pop.t -= dt;
    pops = pops.filter((pop) => pop.t > 0);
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

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);

  board = emptyBoard();
  draw();
  overlay.show({
    titleText: "Block Party",
    copyText:
      "Three pieces, an eight by eight board, and no second tray. Drag a piece onto the grid, or tap one and then tap a slot. Fill a whole row or column to clear it; clear several at once for more points. The board closes when none of the three pieces fits.",
    action: "Deal me in",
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
