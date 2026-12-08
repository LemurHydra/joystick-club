/* Bubble Grid — a ceiling of colour, a shooter, and one bubble at a time. */
import { clamp, makeCanvas, makeOverlay } from "./shared.js";
import { sound } from "../audio.js";

const W = 480;
const H = 430;
const R = 13;
const DX = 26;
const DY = 22.5;
const COLS = 12;
const TOP = 30;
const LEFT = 97;
const WALL_L = 84;
const WALL_R = 409;
const SHOOTER = { x: 240, y: 392 };
const DANGER = 336;
const MAX_ROWS = 14;

const COLOURS = ["#EFC144", "#2036DE", "#D93A2B", "#FFFCF0", "#6FBF73", "#B06AD9"];

const randColour = () => COLOURS[Math.floor(Math.random() * COLOURS.length)];

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Bubble Grid: a bubble shooter and a wall of coloured bubbles");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let grid = [];
  let shot = null;
  let nextColour = randColour();
  let angle = -Math.PI / 2;
  let shotsFired = 0;
  let score = 0;
  let state = "ready";
  let aiming = false;
  let pops = [];
  let message = "";
  let messageAge = 0;
  let raf = 0;
  let last = 0;

  function cellX(row, col) {
    return LEFT + col * DX + (row % 2 === 1 ? DX / 2 : 0);
  }

  function cellY(row) {
    return TOP + row * DY;
  }

  function existingColours() {
    const set = new Set();
    for (const row of grid) for (const colour of row) if (colour) set.add(colour);
    return [...set];
  }

  function freshColour() {
    const colours = existingColours();
    return colours.length ? colours[Math.floor(Math.random() * colours.length)] : randColour();
  }

  function makeGrid() {
    grid = [];
    for (let row = 0; row < 6; row += 1) {
      const line = [];
      for (let col = 0; col < COLS; col += 1) {
        if (row >= 3 && Math.random() < 0.14) line.push(null);
        else line.push(randColour());
      }
      grid.push(line);
    }
  }

  function reset() {
    makeGrid();
    shot = null;
    nextColour = freshColour();
    angle = -Math.PI / 2;
    shotsFired = 0;
    score = 0;
    pops = [];
    message = "";
    messageAge = 0;
    aiming = false;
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
      titleText: "Ceiling down",
      copyText: `${score} bubbles popped before the wall reached the shooter. ${score > 80 ? "The ceiling never really had a chance." : "Clear clusters, not single bubbles."}`,
      action: "Load the shooter",
      onAction: reset,
    });
    sound.fail();
  }

  function neighbours(row, col) {
    const odd = row % 2 === 1;
    const list = [
      [row, col - 1],
      [row, col + 1],
    ];
    if (odd) {
      list.push([row - 1, col], [row - 1, col + 1], [row + 1, col], [row + 1, col + 1]);
    } else {
      list.push([row - 1, col - 1], [row - 1, col], [row + 1, col - 1], [row + 1, col]);
    }
    return list.filter(([r, c]) => r >= 0 && r < grid.length && c >= 0 && c < COLS);
  }

  function occupied(row, col) {
    return Boolean(grid[row] && grid[row][col]);
  }

  function clusterFrom(row, col) {
    const colour = grid[row][col];
    const seen = new Set();
    const stack = [[row, col]];
    const found = [];
    while (stack.length) {
      const [r, c] = stack.pop();
      const key = `${r},${c}`;
      if (seen.has(key)) continue;
      if (!occupied(r, c) || grid[r][c] !== colour) continue;
      seen.add(key);
      found.push([r, c]);
      for (const [nr, nc] of neighbours(r, c)) {
        if (!seen.has(`${nr},${nc}`)) stack.push([nr, nc]);
      }
    }
    return found;
  }

  function dropFloating() {
    const anchored = new Set();
    const stack = [];
    for (let col = 0; col < COLS; col += 1) {
      if (occupied(0, col)) stack.push([0, col]);
    }
    while (stack.length) {
      const [r, c] = stack.pop();
      const key = `${r},${c}`;
      if (anchored.has(key)) continue;
      if (!occupied(r, c)) continue;
      anchored.add(key);
      for (const [nr, nc] of neighbours(r, c)) {
        if (!anchored.has(`${nr},${nc}`)) stack.push([nr, nc]);
      }
    }
    let dropped = 0;
    for (let row = 0; row < grid.length; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        if (!grid[row][col] || anchored.has(`${row},${col}`)) continue;
        pops.push({ x: cellX(row, col), y: cellY(row), colour: grid[row][col], t: 0.4, life: 0.4 });
        grid[row][col] = null;
        dropped += 1;
      }
    }
    return dropped;
  }

  function dropRow() {
    const line = [];
    for (let col = 0; col < COLS; col += 1) line.push(randColour());
    grid.unshift(line);
    if (grid.length > MAX_ROWS) grid.shift();
    message = "The ceiling drops";
    messageAge = 0;
  }

  function nearestEmpty(candidates, x, y) {
    let best = null;
    let bestDistance = Infinity;
    for (const [row, col] of candidates) {
      if (row < 0 || row >= grid.length || col < 0 || col >= COLS) continue;
      if (grid[row][col]) continue;
      const distance = Math.hypot(cellX(row, col) - x, cellY(row) - y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = { row, col };
      }
    }
    return best;
  }

  function snapAt(x, y, hit) {
    let candidates = [];
    if (hit) {
      candidates = neighbours(hit.row, hit.col);
    } else {
      for (let col = 0; col < COLS; col += 1) candidates.push([0, col]);
    }
    let slot = nearestEmpty(candidates, x, y);
    if (!slot && hit && hit.row === grid.length - 1) {
      grid.push(Array(COLS).fill(null));
      candidates = neighbours(hit.row, hit.col);
      slot = nearestEmpty(candidates, x, y);
    }
    if (!slot) {
      let bestDistance = Infinity;
      for (let row = 0; row < grid.length; row += 1) {
        for (let col = 0; col < COLS; col += 1) {
          if (grid[row][col]) continue;
          const distance = Math.hypot(cellX(row, col) - x, cellY(row) - y);
          if (distance < bestDistance) {
            bestDistance = distance;
            slot = { row, col };
          }
        }
      }
    }
    if (!slot) {
      finish();
      return;
    }
    grid[slot.row][slot.col] = shot.colour;
    shot = null;
    const cluster = clusterFrom(slot.row, slot.col);
    if (cluster.length >= 3) {
      for (const [r, c] of cluster) {
        pops.push({ x: cellX(r, c), y: cellY(r), colour: grid[r][c], t: 0.34, life: 0.34 });
        grid[r][c] = null;
      }
      const dropped = dropFloating();
      score += cluster.length + dropped * 2;
      api.setScore(score);
      sound.click();
    }
    for (let row = 0; row < grid.length; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        if (grid[row][col] && row >= MAX_ROWS - 1) {
          finish();
          return;
        }
      }
    }
    nextColour = freshColour();
    if (shotsFired % 6 === 0) {
      dropRow();
      for (let row = 0; row < grid.length; row += 1) {
        for (let col = 0; col < COLS; col += 1) {
          if (grid[row][col] && row >= MAX_ROWS - 1) {
            finish();
            return;
          }
        }
      }
    }
  }

  function shoot() {
    if (state !== "run" || shot) return;
    shot = {
      x: SHOOTER.x,
      y: SHOOTER.y,
      vx: Math.cos(angle) * 640,
      vy: Math.sin(angle) * 640,
      colour: nextColour,
    };
    shotsFired += 1;
    sound.click();
  }

  function ballHits(x, y) {
    for (let row = 0; row < grid.length; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        if (!grid[row][col]) continue;
        if (Math.hypot(cellX(row, col) - x, cellY(row) - y) < R * 2 - 3) {
          return { row, col };
        }
      }
    }
    return null;
  }

  function stepShot(dt) {
    if (!shot) return;
    const slices = 4;
    const sdt = dt / slices;
    for (let i = 0; i < slices && shot; i += 1) {
      shot.x += shot.vx * sdt;
      shot.y += shot.vy * sdt;
      if (shot.x < WALL_L + R) {
        shot.x = WALL_L + R;
        shot.vx = Math.abs(shot.vx);
      } else if (shot.x > WALL_R - R) {
        shot.x = WALL_R - R;
        shot.vx = -Math.abs(shot.vx);
      }
      const hit = ballHits(shot.x, shot.y);
      if (hit) {
        snapAt(shot.x, shot.y, hit);
        return;
      }
      if (shot && shot.y <= TOP + R) {
        snapAt(shot.x, shot.y, null);
        return;
      }
    }
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#171a33");
    sky.addColorStop(1, "#0a0912");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255,252,240,0.03)";
    for (let x = 0; x < W; x += 24) {
      for (let y = 0; y < H; y += 24) ctx.fillRect(x, y, 1, 1);
    }

    ctx.fillStyle = "rgba(255,252,240,0.08)";
    ctx.fillRect(WALL_L - 8, TOP - 12, 8, DANGER - TOP + 12);
    ctx.fillRect(WALL_R, TOP - 12, 8, DANGER - TOP + 12);
  }

  function drawBubble(x, y, colour, radius = R) {
    const sheen = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.35, 1, x, y, radius);
    sheen.addColorStop(0, "rgba(255,255,255,0.85)");
    sheen.addColorStop(0.22, "rgba(255,255,255,0.22)");
    sheen.addColorStop(1, "rgba(0,0,0,0.32)");
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.22)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, radius - 0.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawAim() {
    let x = SHOOTER.x;
    let y = SHOOTER.y;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let vx = dx;
    let vy = dy;
    ctx.fillStyle = "rgba(255,252,240,0.38)";
    for (let step = 0; step < 110; step += 1) {
      x += vx * 7;
      y += vy * 7;
      if (x < WALL_L + R) {
        x = WALL_L + R;
        vx = Math.abs(vx);
      } else if (x > WALL_R - R) {
        x = WALL_R - R;
        vx = -Math.abs(vx);
      }
      if (y < TOP + R) break;
      if (ballHits(x, y)) break;
      if (step % 2 === 0) {
        ctx.beginPath();
        ctx.arc(x, y, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function draw() {
    drawBackground();

    for (let row = 0; row < grid.length; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        const colour = grid[row][col];
        if (colour) drawBubble(cellX(row, col), cellY(row), colour);
      }
    }

    for (const pop of pops) {
      const progress = 1 - pop.t / pop.life;
      ctx.globalAlpha = 1 - progress;
      ctx.fillStyle = pop.colour;
      ctx.beginPath();
      ctx.arc(pop.x, pop.y, R * (1 - progress * 0.6), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.setLineDash([5, 8]);
    ctx.strokeStyle = "rgba(217,58,43,0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(WALL_L - 4, DANGER);
    ctx.lineTo(WALL_R + 4, DANGER);
    ctx.stroke();
    ctx.setLineDash([]);

    drawAim();

    ctx.fillStyle = "#1a1730";
    ctx.fillRect(SHOOTER.x - 24, SHOOTER.y + 10, 48, 20);
    ctx.fillStyle = "rgba(255,252,240,0.25)";
    ctx.beginPath();
    ctx.moveTo(SHOOTER.x - 10, SHOOTER.y + 14);
    ctx.lineTo(SHOOTER.x, SHOOTER.y - 2);
    ctx.lineTo(SHOOTER.x + 10, SHOOTER.y + 14);
    ctx.closePath();
    ctx.fill();

    drawBubble(SHOOTER.x, SHOOTER.y, shot ? shot.colour : nextColour, R + 1);
    drawBubble(SHOOTER.x + 74, SHOOTER.y, nextColour, R - 3);
    ctx.fillStyle = "rgba(255,252,240,0.45)";
    ctx.font = "10px monospace";
    ctx.fillText("NEXT", SHOOTER.x + 62, SHOOTER.y - 20);

    ctx.fillStyle = "rgba(255,252,240,0.7)";
    ctx.font = "12px monospace";
    ctx.fillText(`${score} popped`, 14, 20);
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255,252,240,0.4)";
    ctx.font = "12px monospace";
    ctx.fillText(`${shotsFired % 6 === 0 && shotsFired ? 6 : 6 - (shotsFired % 6)} shots to drop`, W - 14, 20);
    ctx.textAlign = "left";

    if (messageAge < 1.8 && message) {
      ctx.textAlign = "center";
      ctx.fillStyle = `rgba(239,193,68,${Math.min(1, 1.8 - messageAge)})`;
      ctx.font = "bold 12px monospace";
      ctx.fillText(message, W / 2, 54);
      ctx.textAlign = "left";
    }
  }

  function loop(now) {
    const dt = Math.min((now - (last || now)) / 1000, 0.033);
    last = now;
    messageAge += dt;
    if (state === "run") stepShot(dt);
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

  function aimAt(x, y) {
    let target = Math.atan2(y - SHOOTER.y, x - SHOOTER.x);
    if (target > -0.15) target = x < SHOOTER.x ? -Math.PI + 0.15 : -0.15;
    angle = clamp(target, -Math.PI + 0.15, -0.15);
  }

  function onDown(event) {
    if (state !== "run") return;
    event.preventDefault();
    aiming = true;
    const p = point(event);
    aimAt(p.x, p.y);
    canvas.setPointerCapture?.(event.pointerId);
  }

  function onMove(event) {
    if (state !== "run") return;
    const p = point(event);
    aimAt(p.x, p.y);
  }

  function onUp(event) {
    if (!aiming) return;
    aiming = false;
    if (state !== "run") return;
    event.preventDefault();
    shoot();
  }

  function onCancel() {
    aiming = false;
  }

  function onKeyDown(event) {
    if (state !== "run") return;
    if (event.key === "ArrowLeft" || event.key === "a") {
      event.preventDefault();
      angle = clamp(angle - 0.05, -Math.PI + 0.15, -0.15);
    } else if (event.key === "ArrowRight" || event.key === "d") {
      event.preventDefault();
      angle = clamp(angle + 0.05, -Math.PI + 0.15, -0.15);
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      shoot();
    }
  }

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onCancel);
  window.addEventListener("keydown", onKeyDown);

  makeGrid();
  draw();
  overlay.show({
    titleText: "Bubble Grid",
    copyText:
      "Drag to aim with the mouse or a finger, release to fire, and match three or more of the same colour. Bubbles left hanging lose their anchor and fall for bonus points. The whole ceiling drops a row every six shots, so keep the wall short.",
    action: "Fire away",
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
