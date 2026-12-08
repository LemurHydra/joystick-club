/* Dot Chase — a small maze chase. Two ghosts, three lives, one job: eat every dot. */
import { makeCanvas, makeOverlay, makeTouchPad, COLORS } from "./shared.js";

const TILE = 28;
const MAZE = [
  "###############",
  "#......#......#",
  "#.##.#.#.#.##.#",
  "#.............#",
  "#.##.#.#.#.##.#",
  "#....#...#....#",
  "##.#.....#.#.##",
  "#....#...#....#",
  "#.##.#.#.#.##.#",
  "#.............#",
  "#.##.#.#.#.##.#",
  "#......#......#",
  "###############",
];
const ROWS = MAZE.length;
const COLS = MAZE[0].length;
const W = COLS * TILE;
const H = ROWS * TILE;
const DIRS = [
  { r: -1, c: 0 },
  { r: 1, c: 0 },
  { r: 0, c: -1 },
  { r: 0, c: 1 },
];
const START = { r: 9, c: 7 };

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Dot Chase: a maze of dots with two ghosts");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  const isWall = (r, c) => r < 0 || r >= ROWS || c < 0 || c >= COLS || MAZE[r][c] === "#";

  let dots = new Map();
  let player = mover(START.r, START.c, 112);
  let ghosts = [];
  let score = 0;
  let lives = 3;
  let state = "ready";
  let raf = 0;
  let last = 0;
  let tick = 0;
  let grace = 0;
  const keys = new Set();

  function mover(r, c, duration) {
    return { r, c, nr: r, nc: c, t: 0, dir: null, duration };
  }

  function loadMaze() {
    dots = new Map();
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        if (MAZE[r][c] === ".") dots.set(`${r},${c}`, true);
      }
    }
  }

  function resetPositions() {
    player = mover(START.r, START.c, 112);
    ghosts = [mover(1, 1, 300), mover(1, COLS - 2, 340)];
    grace = 1200;
  }

  function start() {
    loadMaze();
    resetPositions();
    score = 0;
    lives = 3;
    state = "play";
    api.setScore(0);
    overlay.hide();
  }

  function advance(who, dt, choose) {
    if (who.t > 0) {
      who.t += dt / who.duration;
      if (who.t >= 1) {
        who.r = who.nr;
        who.c = who.nc;
        who.t = 0;
      }
      return false;
    }
    const dir = choose(who);
    if (dir && !isWall(who.r + dir.r, who.c + dir.c)) {
      who.dir = dir;
      who.nr = who.r + dir.r;
      who.nc = who.c + dir.c;
      who.t = 0.0001;
    }
    return true;
  }

  function playerDir() {
    let want = null;
    if (keys.has("up")) want = DIRS[0];
    else if (keys.has("down")) want = DIRS[1];
    else if (keys.has("left")) want = DIRS[2];
    else if (keys.has("right")) want = DIRS[3];
    if (want && !isWall(player.r + want.r, player.c + want.c)) return want;
    return player.dir;
  }

  function ghostDir(ghost) {
    const options = DIRS.filter((d) => !isWall(ghost.r + d.r, ghost.c + d.c));
    if (!options.length) return null;
    const back = ghost.dir ? DIRS.find((d) => d.r === -ghost.dir.r && d.c === -ghost.dir.c) : null;
    const forward = options.filter((d) => d !== back);
    const pool = forward.length ? forward : options;
    if (Math.random() > 0.8) return pool[Math.floor(Math.random() * pool.length)];
    let best = pool[0];
    let bestDist = Infinity;
    for (const d of pool) {
      const dist = Math.abs(ghost.r + d.r - player.r) + Math.abs(ghost.c + d.c - player.c);
      if (dist < bestDist) {
        bestDist = dist;
        best = d;
      }
    }
    return best;
  }

  const px = (who) => (who.c + (who.nc - who.c) * Math.min(who.t, 1)) * TILE + TILE / 2;
  const py = (who) => (who.r + (who.nr - who.r) * Math.min(who.t, 1)) * TILE + TILE / 2;

  function end(titleText, copyText) {
    state = "done";
    api.submit(score);
    overlay.show({
      titleText,
      copyText,
      action: "Play again",
      onAction: start,
    });
  }

  function hit() {
    lives -= 1;
    if (lives <= 0) {
      end("Caught", `The ghosts got all three lives. Score ${score}.`);
      return;
    }
    resetPositions();
  }

  function draw() {
    ctx.fillStyle = "#0b0908";
    ctx.fillRect(0, 0, W, H);

    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        if (MAZE[r][c] === "#") {
          ctx.fillStyle = "#1b2a72";
          ctx.fillRect(c * TILE + 1, r * TILE + 1, TILE - 2, TILE - 2);
          ctx.fillStyle = "rgba(32,54,222,0.5)";
          ctx.fillRect(c * TILE + 4, r * TILE + 4, TILE - 8, TILE - 8);
        }
      }
    }

    ctx.fillStyle = COLORS.cream;
    for (const key of dots.keys()) {
      const [r, c] = key.split(",").map(Number);
      ctx.beginPath();
      ctx.arc(c * TILE + TILE / 2, r * TILE + TILE / 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    const mouth = Math.abs(Math.sin(tick / 140)) * 0.34 + 0.04;
    ctx.fillStyle = COLORS.paper;
    ctx.beginPath();
    ctx.moveTo(px(player), py(player));
    ctx.arc(px(player), py(player), TILE * 0.38, mouth * Math.PI, (2 - mouth) * Math.PI);
    ctx.closePath();
    ctx.fill();

    ghosts.forEach((ghost, index) => {
      const x = px(ghost);
      const y = py(ghost);
      const radius = TILE * 0.34;
      ctx.fillStyle = index === 0 ? "#8a5cf6" : COLORS.red;
      ctx.beginPath();
      ctx.arc(x, y - 2, radius, Math.PI, 0);
      ctx.lineTo(x + radius, y + radius);
      ctx.lineTo(x, y + radius * 0.55);
      ctx.lineTo(x - radius, y + radius);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = COLORS.cream;
      ctx.beginPath();
      ctx.arc(x - 4, y - 4, 3, 0, Math.PI * 2);
      ctx.arc(x + 4, y - 4, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = "rgba(255,252,240,0.75)";
    ctx.font = "12px monospace";
    ctx.fillText(`LIVES ${"●".repeat(Math.max(lives, 0))}`, 8, H - 8);
  }

  function step(now) {
    const dt = Math.min(now - (last || now), 48);
    last = now;
    tick += dt;

    if (state === "play") {
      if (advance(player, dt, playerDir)) {
        const key = `${player.r},${player.c}`;
        if (dots.has(key)) {
          dots.delete(key);
          score += 10;
          api.setScore(score);
          if (!dots.size) end("Maze cleared", `Every dot eaten for ${score} points.`);
        }
      }
      for (const ghost of ghosts) advance(ghost, dt, ghostDir);
      if (grace > 0) grace -= dt;
      if (state === "play" && grace <= 0) {
        for (const ghost of ghosts) {
          if (Math.hypot(px(ghost) - px(player), py(ghost) - py(player)) < TILE * 0.55) {
            hit();
            break;
          }
        }
      }
    }

    draw();
    raf = requestAnimationFrame(step);
  }

  const keyMap = {
    ArrowUp: "up",
    ArrowDown: "down",
    ArrowLeft: "left",
    ArrowRight: "right",
    KeyW: "up",
    KeyS: "down",
    KeyA: "left",
    KeyD: "right",
  };

  function onKeyDown(event) {
    const action = keyMap[event.key] || keyMap[event.code];
    if (!action) return;
    if (state === "play") event.preventDefault();
    keys.add(action);
  }
  const onKeyUp = (event) => {
    const action = keyMap[event.key] || keyMap[event.code];
    if (action) keys.delete(action);
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  makeTouchPad(root, {
    label: "Steer the dot",
    onDirection(dir, pressed) {
      if (pressed) keys.add(dir);
      else keys.delete(dir);
    },
  });

  loadMaze();
  resetPositions();
  raf = requestAnimationFrame(step);

  overlay.show({
    titleText: "Dot Chase",
    copyText: "Arrow keys, WASD or the pad under the maze steer the dot. Eat every dot, keep away from the two ghosts, and you get three lives to do it.",
    action: "Start the chase",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      keys.clear();
      root.innerHTML = "";
    },
  };
}
