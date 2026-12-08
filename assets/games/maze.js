import { makeCanvas, makeOverlay, COLORS } from "./shared.js";

const SIZE = 420;
const LEVELS = [8, 11, 14];

export function create(root, api) {
  const canvas = makeCanvas(root, SIZE, SIZE, "Maze with a player and an exit");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  const pad = document.createElement("div");
  pad.className = "mz__pad";
  pad.innerHTML =
    '<button type="button" class="mz__key" data-dir="up" aria-label="Move up">▲</button>' +
    '<button type="button" class="mz__key" data-dir="left" aria-label="Move left">◀</button>' +
    '<button type="button" class="mz__key" data-dir="down" aria-label="Move down">▼</button>' +
    '<button type="button" class="mz__key" data-dir="right" aria-label="Move right">▶</button>';
  root.append(pad);

  let size = LEVELS[0];
  let cells = [];
  let player = { x: 0, y: 0 };
  let levelIndex = 0;
  let seconds = 0;
  let total = 0;
  let clock = 0;
  let done = false;

  function makeMaze(n) {
    const grid = Array.from({ length: n * n }, () => ({ n: true, e: true, s: true, w: true, seen: false }));
    const at = (x, y) => grid[y * n + x];
    const stack = [{ x: 0, y: 0 }];
    at(0, 0).seen = true;
    while (stack.length) {
      const { x, y } = stack[stack.length - 1];
      const options = [];
      if (y > 0 && !at(x, y - 1).seen) options.push([x, y - 1, "n", "s"]);
      if (x < n - 1 && !at(x + 1, y).seen) options.push([x + 1, y, "e", "w"]);
      if (y < n - 1 && !at(x, y + 1).seen) options.push([x, y + 1, "s", "n"]);
      if (x > 0 && !at(x - 1, y).seen) options.push([x - 1, y, "w", "e"]);
      if (!options.length) {
        stack.pop();
        continue;
      }
      const [nx, ny, dir, back] = options[Math.floor(Math.random() * options.length)];
      at(x, y)[dir] = false;
      at(nx, ny)[back] = false;
      at(nx, ny).seen = true;
      stack.push({ x: nx, y: ny });
    }
    return grid;
  }

  function paint() {
    const cell = SIZE / size;
    ctx.fillStyle = "#0b0908";
    ctx.fillRect(0, 0, SIZE, SIZE);

    ctx.strokeStyle = COLORS.cream;
    ctx.lineWidth = 2;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const c = cells[y * size + x];
        const px = x * cell;
        const py = y * cell;
        ctx.beginPath();
        if (c.n) {
          ctx.moveTo(px, py);
          ctx.lineTo(px + cell, py);
        }
        if (c.s) {
          ctx.moveTo(px, py + cell);
          ctx.lineTo(px + cell, py + cell);
        }
        if (c.w) {
          ctx.moveTo(px, py);
          ctx.lineTo(px, py + cell);
        }
        if (c.e) {
          ctx.moveTo(px + cell, py);
          ctx.lineTo(px + cell, py + cell);
        }
        ctx.stroke();
      }
    }

    ctx.fillStyle = COLORS.paper;
    ctx.fillRect(SIZE - cell + cell * 0.22, SIZE - cell + cell * 0.22, cell * 0.56, cell * 0.56);

    ctx.fillStyle = COLORS.cream;
    ctx.beginPath();
    ctx.arc(player.x * cell + cell / 2, player.y * cell + cell / 2, cell * 0.26, 0, Math.PI * 2);
    ctx.fill();

    drawHud();
  }

  function drawHud() {
    ctx.fillStyle = "rgba(12,10,9,0.75)";
    ctx.fillRect(0, 0, 168, 26);
    ctx.fillStyle = "rgba(255,252,240,0.8)";
    ctx.font = "12px monospace";
    ctx.fillText(`LEVEL ${levelIndex + 1}/${LEVELS.length}  ${seconds}s`, 10, 17);
  }

  function startLevel(withClock = true) {
    size = LEVELS[levelIndex];
    cells = makeMaze(size);
    player = { x: 0, y: 0 };
    done = false;
    paint();
    clearInterval(clock);
    if (!withClock) return;
    clock = setInterval(() => {
      if (done) return;
      seconds += 1;
      api.setScore(total + seconds);
      paint();
    }, 1000);
  }

  function win() {
    done = true;
    clearInterval(clock);
    total += seconds;
    seconds = 0;
    api.setScore(total);
    if (levelIndex === LEVELS.length - 1) {
      api.submit(total);
      overlay.show({
        titleText: "Out of the labyrinth",
        copyText: `Three mazes in ${total} second${total === 1 ? "" : "s"}. Fewer seconds is the score.`,
        action: "Run again",
        onAction: restart,
      });
      return;
    }
    overlay.show({
      titleText: "Way out",
      copyText: "Level cleared. The next maze is bigger and the clock keeps counting your total.",
      action: "Next maze",
      onAction: () => {
        overlay.hide();
        levelIndex += 1;
        startLevel();
      },
    });
  }

  function move(dx, dy) {
    if (done || !overlay.el.hidden) return;
    const c = cells[player.y * size + player.x];
    const dir = dx === 1 ? "e" : dx === -1 ? "w" : dy === 1 ? "s" : "n";
    if (c[dir]) return;
    player = { x: player.x + dx, y: player.y + dy };
    paint();
    if (player.x === size - 1 && player.y === size - 1) win();
  }

  const KEYMAP = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    w: [0, -1],
    s: [0, 1],
    a: [-1, 0],
    d: [1, 0],
  };

  const PADMAP = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0],
  };

  function onKey(event) {
    const delta = KEYMAP[event.key] || KEYMAP[event.key.toLowerCase()];
    if (!delta) return;
    event.preventDefault();
    move(delta[0], delta[1]);
  }

  function onPad(event) {
    const button = event.target.closest(".mz__key");
    if (!button) return;
    const delta = PADMAP[button.dataset.dir];
    move(delta[0], delta[1]);
  }

  window.addEventListener("keydown", onKey);
  pad.addEventListener("click", onPad);

  function restart() {
    clearInterval(clock);
    levelIndex = 0;
    total = 0;
    seconds = 0;
    overlay.hide();
    startLevel();
  }

  startLevel(false);
  overlay.show({
    titleText: "Labyrinth",
    copyText: "Find the way from the top left corner to the bright square in the bottom right. Three mazes, each bigger than the last.",
    action: "Enter the maze",
    onAction: restart,
  });

  return {
    restart() {
      restart();
    },
    destroy() {
      clearInterval(clock);
      window.removeEventListener("keydown", onKey);
      pad.removeEventListener("click", onPad);
      root.innerHTML = "";
    },
  };
}
