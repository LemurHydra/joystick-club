import { COLORS, makeCanvas, makeOverlay, makeTouchPad } from "./shared.js";

const COLS = 40;
const ROWS = 30;
const CELL = 15;
const TICK_MS = 78;

const DIRS = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

export function create(root, api) {
  const canvas = makeCanvas(root, COLS * CELL, ROWS * CELL, "Light Cycles grid");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let trails = new Set();
  let player = { x: 6, y: 15, dx: 1, dy: 0, next: null };
  let ai = { x: 33, y: 15, dx: -1, dy: 0 };
  let state = "idle";
  let acc = 0;
  let last = 0;
  let raf = 0;
  let wins = 0;

  const key = (cell) => `${cell.x},${cell.y}`;

  function occupy(cell, owner) {
    trails.add(key(cell));
    owner.trail.push(cell);
  }

  function resetRound() {
    trails = new Set();
    const y = 5 + Math.floor(Math.random() * (ROWS - 10));
    const y2 = 5 + Math.floor(Math.random() * (ROWS - 10));
    player = { x: 4, y, dx: 1, dy: 0, next: null, trail: [] };
    ai = { x: COLS - 5, y: y2, dx: -1, dy: 0, trail: [] };
    occupy(player, player);
    occupy(ai, ai);
    state = "playing";
    acc = 0;
    last = 0;
    overlay.hide();
    draw();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  function drawCycle(cell, color) {
    ctx.fillStyle = color;
    ctx.fillRect(cell.x * CELL + 2, cell.y * CELL + 2, CELL - 4, CELL - 4);
  }

  function draw() {
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "rgba(255,252,240,0.05)";
    ctx.lineWidth = 1;
    for (let x = 1; x < COLS; x += 1) {
      ctx.beginPath();
      ctx.moveTo(x * CELL + 0.5, 0);
      ctx.lineTo(x * CELL + 0.5, canvas.height);
      ctx.stroke();
    }
    for (let y = 1; y < ROWS; y += 1) {
      ctx.beginPath();
      ctx.moveTo(0, y * CELL + 0.5);
      ctx.lineTo(canvas.width, y * CELL + 0.5);
      ctx.stroke();
    }

    player.trail.forEach((cell) => drawCycle(cell, COLORS.blue));
    ai.trail.forEach((cell) => drawCycle(cell, COLORS.red));
    if (player.trail.length) drawCycle(player.trail[player.trail.length - 1], COLORS.cream);
    if (ai.trail.length) drawCycle(ai.trail[ai.trail.length - 1], COLORS.paper);
  }

  function safe(cell) {
    if (cell.x < 0 || cell.y < 0 || cell.x >= COLS || cell.y >= ROWS) return false;
    return !trails.has(key(cell));
  }

  function chooseAiDir() {
    const options = [];
    for (const dir of DIRS) {
      if (dir.x === -ai.dx && dir.y === -ai.dy) continue;
      const target = { x: ai.x + dir.x, y: ai.y + dir.y };
      if (!safe(target)) continue;
      const distance = Math.abs(target.x - player.x) + Math.abs(target.y - player.y);
      options.push({ dir, score: distance + Math.random() * 4 });
    }
    if (!options.length) return { x: ai.dx, y: ai.dy };
    options.sort((a, b) => b.score - a.score);
    return options[0].dir;
  }

  function endRound(playerDead, aiDead) {
    state = "over";
    cancelAnimationFrame(raf);
    draw();
    if (playerDead && aiDead) {
      overlay.show({
        titleText: "Both cycles down",
        copyText: `Heads collided. Rounds won so far: ${wins}.`,
        action: "Next round",
        onAction: resetRound,
      });
      return;
    }
    if (playerDead) {
      overlay.show({
        titleText: "You crashed",
        copyText: `The house cycle survived. You took ${wins} round${wins === 1 ? "" : "s"}.`,
        action: "Next round",
        onAction: resetRound,
      });
      return;
    }
    wins += 1;
    api.setScore(wins);
    api.submit(wins);
    overlay.show({
      titleText: "House crashed",
      copyText: `Clean round. That is ${wins} in a row this visit.`,
      action: "Next round",
      onAction: resetRound,
    });
  }

  function tick() {
    if (player.next) {
      player.dx = player.next.x;
      player.dy = player.next.y;
      player.next = null;
    }
    const aiDir = chooseAiDir();
    ai.dx = aiDir.x;
    ai.dy = aiDir.y;

    const playerHead = { x: player.x + player.dx, y: player.y + player.dy };
    const aiHead = { x: ai.x + ai.dx, y: ai.y + ai.dy };

    const playerDead = !safe(playerHead);
    const aiDead = !safe(aiHead);
    const sameCell = playerHead.x === aiHead.x && playerHead.y === aiHead.y;

    if (sameCell) {
      endRound(true, true);
      return;
    }
    if (playerDead || aiDead) {
      if (!playerDead) {
        occupy(playerHead, player);
        player.x = playerHead.x;
        player.y = playerHead.y;
      }
      if (!aiDead) {
        occupy(aiHead, ai);
        ai.x = aiHead.x;
        ai.y = aiHead.y;
      }
      endRound(playerDead, aiDead);
      return;
    }

    occupy(playerHead, player);
    occupy(aiHead, ai);
    player.x = playerHead.x;
    player.y = playerHead.y;
    ai.x = aiHead.x;
    ai.y = aiHead.y;
  }

  function loop(time) {
    if (state !== "playing") return;
    raf = requestAnimationFrame(loop);
    if (!last) last = time;
    acc += time - last;
    last = time;
    let guard = 0;
    while (acc >= TICK_MS && guard < 4) {
      acc -= TICK_MS;
      guard += 1;
      tick();
      if (state !== "playing") return;
    }
    draw();
  }

  function onKey(event) {
    const map = {
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
      w: { x: 0, y: -1 },
      s: { x: 0, y: 1 },
      a: { x: -1, y: 0 },
      d: { x: 1, y: 0 },
    };
    const dir = map[event.key];
    if (dir) {
      event.preventDefault();
      if (state === "playing" && !(dir.x === -player.dx && dir.y === -player.dy)) player.next = dir;
    } else if (event.key === " " || event.code === "Space") {
      event.preventDefault();
      if (state !== "playing") resetRound();
    }
  }

  window.addEventListener("keydown", onKey);

  makeTouchPad(root, {
    label: "Turn the cycle",
    onDirection(dir) {
      const map = {
        up: { x: 0, y: -1 },
        down: { x: 0, y: 1 },
        left: { x: -1, y: 0 },
        right: { x: 1, y: 0 },
      };
      const vec = map[dir];
      if (!vec || state !== "playing") return;
      if (vec.x === -player.dx && vec.y === -player.dy) return;
      player.next = vec;
    },
  });

  state = "idle";
  player = { x: 4, y: 15, dx: 1, dy: 0, next: null, trail: [] };
  ai = { x: COLS - 5, y: 15, dx: -1, dy: 0, trail: [] };
  draw();
  overlay.show({
    titleText: "Light Cycles",
    copyText: "You cannot slow down. Turn with the arrow keys, WASD or the pad and make the house cycle hit a wall first.",
    action: "Start round",
    onAction: resetRound,
  });

  return {
    restart() {
      resetRound();
    },
    destroy() {
      state = "idle";
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
      root.innerHTML = "";
    },
  };
}
