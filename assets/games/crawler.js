import { makeCanvas, makeOverlay, COLORS } from "./shared.js";

const TILE = 24;
const COLS = 15;
const ROWS = 18;
const W = COLS * TILE;
const H = ROWS * TILE;
const START_CELL = { x: 7, y: 16 };

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "crw";
  root.append(wrap);

  const canvas = makeCanvas(wrap, W, H, "Crawler: a segmented bug climbing down at you");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let player = { ...START_CELL };
  let chains = [];
  let bullets = [];
  let lives = 3;
  let kills = 0;
  let wave = 1;
  let playing = false;
  let grace = 0;
  let raf = 0;
  let last = 0;
  let chainTimer = 0;
  let moveTimer = 0;
  let fireTimer = 0;
  const keys = new Set();

  const chainMs = () => Math.max(110, 250 - kills * 6);

  function spawnWave() {
    const length = Math.min(12, 7 + wave);
    const segs = [];
    const y = 1;
    for (let i = 0; i < length; i += 1) segs.push({ x: Math.min(COLS - 1, 1 + i), y });
    chains.push({ segs, dir: 1, vdir: 1 });
    api.setScore(kills);
  }

  function reset() {
    player = { ...START_CELL };
    chains = [];
    bullets = [];
    lives = 3;
    kills = 0;
    wave = 1;
    grace = 900;
    chainTimer = 600;
    fireTimer = 0;
    spawnWave();
    api.setScore(0);
  }

  function start() {
    reset();
    playing = true;
    overlay.hide();
  }

  function end(titleText, copyText) {
    playing = false;
    api.submit(kills);
    overlay.show({ titleText, copyText, action: "Play again", onAction: start });
  }

  function stepChains() {
    for (const chain of chains) {
      if (!chain.segs.length) continue;
      const head = chain.segs[0];
      let nx = head.x + chain.dir;
      let ny = head.y;
      if (nx < 0 || nx >= COLS) {
        chain.dir *= -1;
        nx = head.x + chain.dir;
        ny = head.y + chain.vdir;
        if (ny >= ROWS - 3) chain.vdir = -1;
        if (ny <= 1) chain.vdir = 1;
      }
      ny = Math.max(0, Math.min(ROWS - 4, ny));
      chain.segs.unshift({ x: nx, y: ny });
      chain.segs.pop();
    }
  }

  function fire() {
    if (!playing || fireTimer > 0) return;
    fireTimer = 210;
    bullets.push({ x: player.x, y: player.y - 1, cells: [player.y - 1] });
  }

  function loseLife() {
    lives -= 1;
    bullets = [];
    player = { ...START_CELL };
    grace = 1400;
    if (lives <= 0) end("Overrun", `${kills} segment${kills === 1 ? "" : "s"} cut down before the crawler got you.`);
  }

  function draw() {
    ctx.fillStyle = "#080a08";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(46,120,72,0.22)";
    ctx.lineWidth = 1;
    for (let c = 1; c < COLS; c += 1) {
      ctx.beginPath();
      ctx.moveTo(c * TILE, 0);
      ctx.lineTo(c * TILE, H);
      ctx.stroke();
    }

    for (const chain of chains) {
      chain.segs.forEach((seg, index) => {
        const cx = seg.x * TILE + TILE / 2;
        const cy = seg.y * TILE + TILE / 2;
        ctx.fillStyle = index === 0 ? "#d93a2b" : "#7ad17a";
        ctx.beginPath();
        ctx.arc(cx, cy, TILE * 0.38, 0, Math.PI * 2);
        ctx.fill();
        if (index === 0) {
          ctx.fillStyle = "#fffcf0";
          ctx.beginPath();
          ctx.arc(cx - 4, cy - 2, 2, 0, Math.PI * 2);
          ctx.arc(cx + 4, cy - 2, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }

    ctx.fillStyle = COLORS.paper;
    for (const bullet of bullets) {
      ctx.fillRect(bullet.x * TILE + TILE / 2 - 2, bullet.y * TILE + 6, 4, 12);
    }

    const px = player.x * TILE + TILE / 2;
    const py = player.y * TILE + TILE / 2;
    if (grace <= 0 || Math.floor(grace / 120) % 2 === 0) {
      ctx.fillStyle = "#8fc6ff";
      ctx.beginPath();
      ctx.moveTo(px, py - 9);
      ctx.lineTo(px + 10, py + 7);
      ctx.lineTo(px, py + 3);
      ctx.lineTo(px - 10, py + 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#2036de";
      ctx.fillRect(px - 3, py + 4, 6, 8);
    }

    ctx.fillStyle = "rgba(255,252,240,0.8)";
    ctx.font = "12px monospace";
    ctx.fillText(`LIVES ${"●".repeat(Math.max(lives, 0))}`, 8, H - 8);
    ctx.fillText(`KILLS ${kills}`, W - 78, H - 8);
  }

  function step(now) {
    const dt = Math.min(now - (last || now), 48);
    last = now;

    if (playing) {
      if (grace > 0) grace -= dt;
      if (fireTimer > 0) fireTimer -= dt;

      moveTimer -= dt;
      if (moveTimer <= 0) {
        const dir = keys.has("right") ? 1 : keys.has("left") ? -1 : 0;
        if (dir) {
          const nx = player.x + dir;
          if (nx >= 0 && nx < COLS) player.x = nx;
          moveTimer = 95;
        } else {
          moveTimer = 40;
        }
      }

      chainTimer -= dt;
      if (chainTimer <= 0) {
        stepChains();
        chainTimer = chainMs();
      }

      for (const bullet of bullets) {
        const before = Math.round(bullet.y);
        bullet.y -= (dt / 1000) * 15;
        const after = Math.round(bullet.y);
        bullet.cells = [];
        for (let y = after; y <= before; y += 1) bullet.cells.push(y);
      }
      bullets = bullets.filter((bullet) => bullet.y > -1);

      for (const bullet of bullets) {
        let hit = false;
        const cells = bullet.cells && bullet.cells.length ? bullet.cells : [Math.round(bullet.y)];
        for (const chain of chains) {
          const index = chain.segs.findIndex((seg) => seg.x === bullet.x && cells.includes(seg.y));
          if (index === -1) continue;
          if (index === 0) {
            chain.segs.shift();
          } else {
            const tail = chain.segs.slice(index);
            chain.segs = chain.segs.slice(0, index);
            chains.push({ segs: tail, dir: -chain.dir, vdir: chain.vdir });
          }
          kills += 1;
          api.setScore(kills);
          hit = true;
          break;
        }
        if (hit) bullet.y = -99;
      }
      bullets = bullets.filter((bullet) => bullet.y > -1);
      chains = chains.filter((chain) => chain.segs.length);

      if (!chains.length) {
        wave += 1;
        spawnWave();
      }

      if (grace <= 0) {
        for (const chain of chains) {
          if (chain.segs.some((seg) => seg.x === player.x && seg.y === player.y)) {
            loseLife();
            break;
          }
        }
      }
    }

    draw();
    raf = requestAnimationFrame(step);
  }

  function move(event) {
    if (!playing) return;
    const rect = canvas.getBoundingClientRect();
    const cell = Math.floor(((event.clientX - rect.left) / rect.width) * COLS);
    player.x = Math.max(0, Math.min(COLS - 1, cell));
  }

  const keyMap = { ArrowLeft: "left", ArrowRight: "right", KeyA: "left", KeyD: "right" };
  const onKeyDown = (event) => {
    if (event.key === " " || event.code === "Space") {
      if (playing) event.preventDefault();
      fire();
      return;
    }
    const dir = keyMap[event.key] || keyMap[event.code];
    if (!dir) return;
    if (playing) event.preventDefault();
    keys.add(dir);
  };
  const onKeyUp = (event) => {
    const dir = keyMap[event.key] || keyMap[event.code];
    if (dir) keys.delete(dir);
  };
  const onPointer = (event) => {
    event.preventDefault();
    fire();
    move(event);
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("pointerdown", onPointer);
  canvas.addEventListener("pointermove", (event) => {
    if (event.buttons === 1) move(event);
  });

  reset();
  raf = requestAnimationFrame(step);

  overlay.show({
    titleText: "Crawler",
    copyText: "A segmented bug crawls down the grid. Shoot it in the middle and the tail breaks off and crawls on its own. Space or a click fires, arrows or the pointer slide your ship.",
    action: "Start firing",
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
