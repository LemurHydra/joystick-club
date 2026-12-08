/* Tank Duel — one shell at a time, walls that keep it in play, three rounds. */
import { makeCanvas, makeOverlay, COLORS } from "./shared.js";

const COLS = 15;
const ROWS = 15;
const TILE = 24;
const W = COLS * TILE;
const H = ROWS * TILE;
const DIRS = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, -1],
];
const ROUNDS = 3;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Tank Duel: a maze of walls with two tanks");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let walls = [];
  let player = { r: 13, c: 1, dir: 0 };
  let house = { r: 1, c: 13, dir: 2 };
  let shell = null;
  let round = 1;
  let wins = 0;
  let losses = 0;
  let state = "ready";
  let raf = 0;
  let last = 0;
  let moveIn = 0;
  let shellIn = 0;
  let houseThink = 0;
  let pause = 0;
  const keys = new Set();

  const wallAt = (r, c) => r < 0 || c < 0 || r >= ROWS || c >= COLS || walls[r][c] === 1;

  function buildWalls() {
    walls = Array.from({ length: ROWS }, (_, r) =>
      Array.from({ length: COLS }, (_, c) => (r === 0 || c === 0 || r === ROWS - 1 || c === COLS - 1 ? 1 : 0))
    );
    const blocks = [
      [2, 3],
      [3, 3],
      [4, 3],
      [7, 5],
      [8, 5],
      [7, 6],
      [2, 10],
      [3, 10],
      [10, 3],
      [10, 4],
      [11, 4],
      [10, 10],
      [11, 10],
      [12, 7],
      [6, 8],
      [6, 9],
      [5, 12],
      [9, 11],
      [3, 6],
      [11, 7],
    ];
    for (const [r, c] of blocks) walls[r][c] = 1;
    for (const cell of [[13, 1], [1, 13], [13, 13], [1, 1], [7, 7]]) {
      walls[cell[0]][cell[1]] = 0;
    }
    walls[12][1] = 0;
    walls[13][2] = 0;
    walls[1][12] = 0;
    walls[2][13] = 0;
  }

  function placeTanks() {
    player = { r: 13, c: 1, dir: 0 };
    house = { r: 1, c: 13, dir: 2 };
    shell = null;
    moveIn = 0;
    shellIn = 0;
    houseThink = 600;
  }

  function paintHud() {
    api.setScore(wins);
  }

  function draw() {
    ctx.fillStyle = "#0d0b09";
    ctx.fillRect(0, 0, W, H);

    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        if (!walls[r][c]) continue;
        ctx.fillStyle = "#3a2d21";
        ctx.fillRect(c * TILE + 1, r * TILE + 1, TILE - 2, TILE - 2);
        ctx.fillStyle = "rgba(239,193,68,0.12)";
        ctx.fillRect(c * TILE + 3, r * TILE + 3, TILE - 6, 4);
      }
    }

    const tank = (t, colour) => {
      const x = t.c * TILE + TILE / 2;
      const y = t.r * TILE + TILE / 2;
      const [dr, dc] = DIRS[t.dir];
      ctx.strokeStyle = colour;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dc * 11, y + dr * 11);
      ctx.stroke();
      ctx.fillStyle = colour;
      ctx.fillRect(x - 7, y - 7, 14, 14);
      ctx.fillStyle = "#0d0b09";
      ctx.fillRect(x - 3, y - 3, 6, 6);
    };

    tank(player, COLORS.paper);
    tank(house, COLORS.red);

    if (shell) {
      ctx.fillStyle = COLORS.cream;
      ctx.beginPath();
      ctx.arc(shell.c * TILE + TILE / 2, shell.r * TILE + TILE / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "rgba(255,252,240,0.72)";
    ctx.font = "12px monospace";
    ctx.fillText(`ROUND ${Math.min(round, ROUNDS)}/${ROUNDS}   WINS ${wins}`, 8, H - 8);
  }

  function endMatch(titleText, copyText) {
    state = "over";
    api.submit(wins);
    overlay.show({ titleText, copyText, action: "Fight again", onAction: reset });
  }

  function finishRound(playerWon) {
    state = "pause";
    pause = 1400;
    if (playerWon) wins += 1;
    else losses += 1;
    paintHud();
  }

  function nextRound() {
    if (round >= ROUNDS) {
      if (wins > losses) endMatch("Duel won", `${wins} rounds to ${losses}. The house tank is scrap.`);
      else if (wins === losses) endMatch("Drawn duel", `${wins} rounds each. Nobody burned.`);
      else endMatch("Duel lost", `${wins} rounds to ${losses}. The house keeps the yard.`);
      return;
    }
    round += 1;
    buildWalls();
    placeTanks();
    state = "play";
    draw();
  }

  function fire(from, owner) {
    const [dr, dc] = DIRS[from.dir];
    const r = from.r + dr;
    const c = from.c + dc;
    if (wallAt(r, c)) return;
    shell = { r, c, dir: from.dir, owner, bounces: 0 };
  }

  function houseTurn() {
    if (wallAt(house.r, house.c)) return;
    const aligned =
      (house.r === player.r || house.c === player.c) &&
      (() => {
        if (house.r === player.r) {
          const step = Math.sign(player.c - house.c);
          for (let c = house.c + step; c !== player.c; c += step) if (wallAt(house.r, c)) return false;
          return true;
        }
        const step = Math.sign(player.r - house.r);
        for (let r = house.r + step; r !== player.r; r += step) if (wallAt(r, house.c)) return false;
        return true;
      })();

    if (aligned) {
      house.dir = house.r === player.r ? (player.c > house.c ? 1 : 3) : player.r > house.r ? 2 : 0;
      if (!shell) fire(house, "house");
      return;
    }

    if (Math.random() < 0.45) return;
    const options = [];
    for (let d = 0; d < 4; d += 1) {
      const [dr, dc] = DIRS[d];
      if (!wallAt(house.r + dr, house.c + dc)) options.push(d);
    }
    if (!options.length) return;
    const toward = options.filter((d) => {
      const [dr, dc] = DIRS[d];
      return Math.abs(house.r + dr - player.r) + Math.abs(house.c + dc - player.c) <
        Math.abs(house.r - player.r) + Math.abs(house.c - player.c);
    });
    const pool = toward.length && Math.random() < 0.6 ? toward : options;
    house.dir = pool[Math.floor(Math.random() * pool.length)];
    const [dr, dc] = DIRS[house.dir];
    house.r += dr;
    house.c += dc;
  }

  function step(now) {
    const dt = Math.min(now - (last || now), 40);
    last = now;

    if (state === "pause") {
      pause -= dt;
      if (pause <= 0) nextRound();
    }

    if (state === "play") {
      moveIn -= dt;
      shellIn -= dt;
      houseThink -= dt;

      if (moveIn <= 0) {
        let want = null;
        if (keys.has("up")) want = 0;
        else if (keys.has("right")) want = 1;
        else if (keys.has("down")) want = 2;
        else if (keys.has("left")) want = 3;
        if (want !== null) {
          player.dir = want;
          const [dr, dc] = DIRS[want];
          const nr = player.r + dr;
          const nc = player.c + dc;
          if (!wallAt(nr, nc) && !(nr === house.r && nc === house.c)) {
            player.r = nr;
            player.c = nc;
            moveIn = 135;
          } else {
            moveIn = 90;
          }
        }
      }

      if (shellIn <= 0) {
        if (keys.has("fire") && !shell) {
          fire(player, "player");
          shellIn = 420;
        }
      }

      if (houseThink <= 0) {
        houseTurn();
        houseThink = 620 + Math.random() * 420;
      }

      if (shell) {
        shell.step = (shell.step || 0) + dt;
        while (shell && shell.step >= 85) {
          shell.step -= 85;
          const [dr, dc] = DIRS[shell.dir];
          const nr = shell.r + dr;
          const nc = shell.c + dc;
          if (wallAt(nr, nc)) {
            shell.bounces += 1;
            if (shell.bounces > 6) {
              shell = null;
              break;
            }
            shell.dir = (shell.dir + 2) % 4;
            continue;
          }
          shell.r = nr;
          shell.c = nc;
          const hitPlayer = nr === player.r && nc === player.c;
          const hitHouse = nr === house.r && nc === house.c;
          if (hitPlayer && shell.owner === "house") {
            shell = null;
            finishRound(false);
            break;
          }
          if (hitHouse && shell.owner === "player") {
            shell = null;
            finishRound(true);
            break;
          }
          if (hitPlayer && shell.owner === "player") {
            shell = null;
            break;
          }
          if (hitHouse && shell.owner === "house") {
            shell = null;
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
    KeyW: "up",
    ArrowRight: "right",
    KeyD: "right",
    ArrowDown: "down",
    KeyS: "down",
    ArrowLeft: "left",
    KeyA: "left",
    " ": "fire",
    Space: "fire",
  };

  function onKeyDown(event) {
    const action = keyMap[event.key] || keyMap[event.code];
    if (!action) return;
    if (state === "play") event.preventDefault();
    keys.add(action);
  }

  function onKeyUp(event) {
    const action = keyMap[event.key] || keyMap[event.code];
    if (action) keys.delete(action);
  }

  function onPointer(event) {
    if (state !== "play") return;
    event.preventDefault();
    if (!shell) {
      fire(player, "player");
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * W;
    const y = ((event.clientY - rect.top) / rect.height) * H;
    const dc = Math.round(x / TILE) - player.c;
    const dr = Math.round(y / TILE) - player.r;
    if (Math.abs(dc) > Math.abs(dr)) {
      player.dir = dc > 0 ? 1 : 3;
    } else if (dr !== 0) {
      player.dir = dr > 0 ? 2 : 0;
    }
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("pointerdown", onPointer);

  function reset() {
    round = 1;
    wins = 0;
    losses = 0;
    buildWalls();
    placeTanks();
    state = "play";
    paintHud();
    overlay.hide();
    draw();
  }

  buildWalls();
  placeTanks();
  paintHud();
  draw();
  raf = requestAnimationFrame(step);

  overlay.show({
    titleText: "Tank Duel",
    copyText: "Arrows drive and aim, space fires. Shells bounce off walls, so a corner shot can come back at you. Three rounds against the house tank, most rounds wins.",
    action: "Roll out",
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
      canvas.removeEventListener("pointerdown", onPointer);
      keys.clear();
      root.innerHTML = "";
    },
  };
}
