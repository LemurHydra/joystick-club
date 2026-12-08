/* Shrink Zone — the arena closes, the beams turn, the cells keep coming. */
import { COLORS, clamp, makeCanvas, makeOverlay } from "./shared.js";

const W = 480;
const H = 360;
const CX = W / 2;
const CY = H / 2;
const RUN = 60;
const START_R = 206;
const END_R = 58;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Shrink Zone: a closing arena with turning beams and collectable cells");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);
  const keys = new Set();
  const aim = { x: CX, y: CY };

  let state = "ready";
  let raf = 0;
  let last = 0;
  let steering = false;
  let time = 0;
  let player = { x: CX, y: CY };
  let cells = [];
  let hp = 3;
  let invuln = 0;
  let score = 0;
  let spin = 0;
  let hurt = 0;
  let repair = null;
  let repairTimer = 9;
  let notice = "";
  let noticeAge = 0;
  let warned = false;

  function radius() {
    return START_R + (END_R - START_R) * Math.min(1, time / RUN);
  }

  function spawnCell() {
    const limit = radius() - 18;
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.sqrt(Math.random()) * Math.max(10, limit);
    cells.push({ x: CX + Math.cos(angle) * dist, y: CY + Math.sin(angle) * dist, taken: false });
  }

  function spawnRepair() {
    const limit = Math.max(12, radius() - 26);
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.sqrt(Math.random()) * limit;
    repair = { x: CX + Math.cos(angle) * dist, y: CY + Math.sin(angle) * dist };
  }

  function reset() {
    time = 0;
    player = { x: CX, y: CY };
    cells = [];
    for (let i = 0; i < 8; i += 1) spawnCell();
    hp = 3;
    invuln = 0;
    score = 0;
    spin = 0;
    hurt = 0;
    repair = null;
    repairTimer = 9;
    notice = "";
    noticeAge = 0;
    warned = false;
    state = "run";
    api.setScore(0);
    overlay.hide();
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  function finish(won) {
    state = "over";
    api.submit(score);
    overlay.show({
      titleText: won ? "Zone closed" : "Burned out",
      copyText: won
        ? `The arena shut with you alive and ${score} cell${score === 1 ? "" : "s"} banked.`
        : `${score} cell${score === 1 ? "" : "s"} banked before the beams caught you.`,
      action: "Re-enter",
      onAction: reset,
    });
    draw();
  }

  function step(dt) {
    time += dt;
    hurt = Math.max(0, hurt - dt);
    invuln = Math.max(0, invuln - dt);
    noticeAge = Math.max(0, noticeAge - dt);
    spin += (0.55 + time * 0.012) * dt;

    let dx = 0;
    let dy = 0;
    if (keys.has("left")) dx -= 1;
    if (keys.has("right")) dx += 1;
    if (keys.has("up")) dy -= 1;
    if (keys.has("down")) dy += 1;
    if (!dx && !dy && steering) {
      const gx = aim.x - player.x;
      const gy = aim.y - player.y;
      const dist = Math.hypot(gx, gy);
      if (dist > 6) {
        dx = gx / dist;
        dy = gy / dist;
      }
    }
    const norm = Math.hypot(dx, dy) || 1;
    player.x = clamp(player.x + (dx / norm) * 165 * dt, 8, W - 8);
    player.y = clamp(player.y + (dy / norm) * 165 * dt, 8, H - 8);

    const r = radius();
    const fromCentre = Math.hypot(player.x - CX, player.y - CY);
    if (fromCentre > r - 4) {
      hp -= dt * 0.9;
      hurt = 0.2;
      const pull = (r - 6) / (fromCentre || 1);
      player.x = CX + (player.x - CX) * pull;
      player.y = CY + (player.y - CY) * pull;
      if (hp <= 0) return finish(false);
    }

    if (!warned && time > 30) {
      warned = true;
      notice = "FOURTH BEAM";
      noticeAge = 2.4;
    }

    const arms = time > 30 ? 4 : 3;
    if (invuln <= 0) {
      for (let i = 0; i < arms; i += 1) {
        const angle = spin + (i / arms) * Math.PI * 2;
        const vx = Math.cos(angle);
        const vy = Math.sin(angle);
        const relX = player.x - CX;
        const relY = player.y - CY;
        const along = relX * vx + relY * vy;
        const across = Math.abs(relX * vy - relY * vx);
        if (along > 12 && across < 7) {
          hp -= 1;
          invuln = 1;
          hurt = 0.35;
          if (hp <= 0) return finish(false);
          break;
        }
      }
    }

    for (const cell of cells) {
      const fromRing = Math.hypot(cell.x - CX, cell.y - CY);
      if (fromRing > r - 12) {
        const pull = (r - 18) / (fromRing || 1);
        cell.x = CX + (cell.x - CX) * pull;
        cell.y = CY + (cell.y - CY) * pull;
      }
      if (Math.hypot(cell.x - player.x, cell.y - player.y) < 14) {
        cell.taken = true;
        score += 1;
        api.setScore(score);
      }
    }
    cells = cells.filter((cell) => !cell.taken);
    while (cells.length < 7) spawnCell();

    repairTimer -= dt;
    if (repairTimer <= 0 && !repair) {
      spawnRepair();
      repairTimer = 12;
    }
    if (repair && Math.hypot(repair.x - player.x, repair.y - player.y) < 17) {
      hp = Math.min(3, hp + 0.7);
      repair = null;
      notice = "HULL PATCHED";
      noticeAge = 1.4;
    }

    if (time >= RUN) return finish(true);
  }

  function draw() {
    ctx.fillStyle = "#0b0f0d";
    ctx.fillRect(0, 0, W, H);
    const r = radius();

    ctx.fillStyle = "#152019";
    ctx.beginPath();
    ctx.arc(CX, CY, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = time > RUN - 10 ? "rgba(217,58,43,0.8)" : "rgba(239,193,68,0.55)";
    ctx.lineWidth = 3;
    ctx.stroke();

    const arms = time > 30 ? 4 : 3;
    for (let i = 0; i < arms; i += 1) {
      const angle = spin + (i / arms) * Math.PI * 2;
      ctx.strokeStyle = "rgba(217,58,43,0.55)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(CX, CY);
      ctx.lineTo(CX + Math.cos(angle) * r, CY + Math.sin(angle) * r);
      ctx.stroke();
    }

    for (const cell of cells) {
      ctx.fillStyle = COLORS.paper;
      ctx.fillRect(cell.x - 4, cell.y - 4, 8, 8);
      ctx.strokeStyle = "rgba(255,252,240,0.5)";
      ctx.lineWidth = 1;
      ctx.strokeRect(cell.x - 6, cell.y - 6, 12, 12);
    }

    if (repair) {
      ctx.fillStyle = "#6fdc8c";
      ctx.fillRect(repair.x - 7, repair.y - 2.5, 14, 5);
      ctx.fillRect(repair.x - 2.5, repair.y - 7, 5, 14);
      ctx.strokeStyle = "rgba(111,220,140,0.5)";
      ctx.lineWidth = 1;
      ctx.strokeRect(repair.x - 9, repair.y - 9, 18, 18);
    }

    ctx.save();
    ctx.globalAlpha = invuln > 0 && Math.floor(time * 18) % 2 === 0 ? 0.4 : 1;
    ctx.fillStyle = COLORS.cream;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "rgba(255,252,240,0.85)";
    ctx.font = "11px monospace";
    ctx.fillText(`${score} cells`, 12, 20);
    ctx.textAlign = "right";
    ctx.fillText(`${Math.max(0, Math.ceil(RUN - time))}s`, W - 12, 20);
    ctx.textAlign = "left";

    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < Math.ceil(hp) ? COLORS.red : "rgba(255,252,240,0.15)";
      ctx.fillRect(12 + i * 16, H - 20, 12, 7);
    }

    if (noticeAge > 0) {
      ctx.fillStyle = COLORS.paper;
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.fillText(notice, CX, 44);
      ctx.textAlign = "left";
    }

    if (hurt > 0) {
      ctx.fillStyle = `rgba(217,58,43,${hurt})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function loop(now) {
    const dt = Math.min((now - (last || now)) / 1000, 0.05);
    last = now;
    if (state === "run") step(dt);
    draw();
    if (state === "run") raf = requestAnimationFrame(loop);
  }

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * H,
    };
  }

  const KEYS = { arrowleft: "left", a: "left", arrowright: "right", d: "right", arrowup: "up", w: "up", arrowdown: "down", s: "down" };

  function onKeyDown(event) {
    const dir = KEYS[event.key.toLowerCase()];
    if (!dir) return;
    event.preventDefault();
    keys.add(dir);
  }

  function onKeyUp(event) {
    const dir = KEYS[event.key.toLowerCase()];
    if (dir) keys.delete(dir);
  }

  function onDown(event) {
    if (state !== "run") return;
    event.preventDefault();
    const p = point(event);
    aim.x = p.x;
    aim.y = p.y;
    steering = true;
    canvas.setPointerCapture?.(event.pointerId);
  }

  function onMove(event) {
    if (!steering) return;
    const p = point(event);
    aim.x = p.x;
    aim.y = p.y;
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", () => {
    steering = false;
  });
  canvas.addEventListener("pointercancel", () => {
    steering = false;
  });

  draw();
  overlay.show({
    titleText: "Shrink Zone",
    copyText:
      "The ring closes for a minute and three beams turn across it, with a fourth joining at the halfway mark. Collect the gold cells, stay inside the ring, and keep off the beams. A green patch drifts in now and then and repairs part of a heart. Hold a thumb or the mouse to steer; WASD and arrows work too.",
    action: "Drop in",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      state = "over";
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      root.innerHTML = "";
    },
  };
}
