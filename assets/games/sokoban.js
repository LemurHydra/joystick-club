import { makeOverlay } from "./shared.js";

const LEVELS = [
  ["#######", "#     #", "#  .  #", "#  $  #", "#  @  #", "#######"],
  ["#########", "#       #", "#  . .  #", "#  $ $  #", "#   @   #", "#########"],
  ["#########", "#   #   #", "# . # . #", "# $   $ #", "#   @   #", "#########"],
];

const DIRECTIONS = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
};

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "sok";
  root.append(wrap);

  const bar = document.createElement("div");
  bar.className = "sok__bar";
  bar.innerHTML =
    '<span class="sok__stat">Level <strong data-stat="level">1</strong></span>' +
    '<span class="sok__stat">Moves <strong data-stat="moves">0</strong></span>' +
    '<button type="button" class="btn sok__undo" data-action="undo">Undo</button>';
  wrap.append(bar);

  const board = document.createElement("div");
  board.className = "sok__board";
  board.setAttribute("role", "grid");
  board.setAttribute("aria-label", "Crate Push board");
  wrap.append(board);

  const pad = document.createElement("div");
  pad.className = "sok__pad";
  pad.innerHTML =
    '<button type="button" class="sok__key" data-dir="up" aria-label="Move up">▲</button>' +
    '<button type="button" class="sok__key" data-dir="left" aria-label="Move left">◀</button>' +
    '<button type="button" class="sok__key" data-dir="down" aria-label="Move down">▼</button>' +
    '<button type="button" class="sok__key" data-dir="right" aria-label="Move right">▶</button>';
  wrap.append(pad);

  const overlay = makeOverlay(root);

  const levelEl = bar.querySelector('[data-stat="level"]');
  const movesEl = bar.querySelector('[data-stat="moves"]');
  const undoBtn = bar.querySelector('[data-action="undo"]');

  let levelIndex = 0;
  let width = 0;
  let height = 0;
  let walls = new Set();
  let goals = new Set();
  let crates = new Set();
  let player = { x: 0, y: 0 };
  let history = [];
  let moves = 0;
  let totalMoves = 0;
  let cells = [];
  let solved = false;

  const key = (x, y) => `${x},${y}`;

  function loadLevel(index) {
    const map = LEVELS[index];
    height = map.length;
    width = map[0].length;
    walls = new Set();
    goals = new Set();
    crates = new Set();
    history = [];
    moves = 0;
    solved = false;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const ch = map[y][x];
        if (ch === "#") walls.add(key(x, y));
        if (ch === "." || ch === "*") goals.add(key(x, y));
        if (ch === "$" || ch === "*") crates.add(key(x, y));
        if (ch === "@") player = { x, y };
      }
    }
    buildBoard();
    paint();
  }

  function buildBoard() {
    board.innerHTML = "";
    board.style.gridTemplateColumns = `repeat(${width}, 1fr)`;
    cells = [];
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const cell = document.createElement("div");
        cell.className = "sok__cell";
        cell.dataset.x = String(x);
        cell.dataset.y = String(y);
        cell.setAttribute("role", "gridcell");
        board.append(cell);
        cells.push(cell);
      }
    }
  }

  function paint() {
    for (const cell of cells) {
      const x = Number(cell.dataset.x);
      const y = Number(cell.dataset.y);
      const at = key(x, y);
      cell.className = "sok__cell";
      cell.textContent = "";
      if (walls.has(at)) {
        cell.classList.add("is-wall");
        continue;
      }
      if (goals.has(at)) cell.classList.add("is-goal");
      if (crates.has(at)) {
        cell.classList.add("is-crate");
        cell.textContent = "▣";
        if (goals.has(at)) cell.classList.add("is-done");
      }
      if (player.x === x && player.y === y) {
        cell.classList.add("is-player");
        cell.textContent = "☺";
      }
    }
    levelEl.textContent = String(levelIndex + 1);
    movesEl.textContent = String(moves);
    api.setScore(totalMoves + moves);
  }

  function isFree(x, y) {
    return x >= 0 && y >= 0 && x < width && y < height && !walls.has(key(x, y));
  }

  function move(dx, dy) {
    if (solved || !overlay.el.hidden) return;
    const nx = player.x + dx;
    const ny = player.y + dy;
    if (!isFree(nx, ny)) return;
    const target = key(nx, ny);
    let pushed = false;
    if (crates.has(target)) {
      const bx = nx + dx;
      const by = ny + dy;
      if (!isFree(bx, by) || crates.has(key(bx, by))) return;
      history.push({ player: { ...player }, crate: { from: target, to: key(bx, by) } });
      crates.delete(target);
      crates.add(key(bx, by));
      pushed = true;
    } else {
      history.push({ player: { ...player } });
    }
    player = { x: nx, y: ny };
    moves += 1;
    paint();
    if (pushed) checkSolved();
  }

  function undo() {
    if (solved || !history.length) return;
    const last = history.pop();
    player = { ...last.player };
    if (last.crate) {
      crates.delete(last.crate.to);
      crates.add(last.crate.from);
    }
    moves = Math.max(0, moves - 1);
    paint();
  }

  function checkSolved() {
    if (![...crates].every((at) => goals.has(at))) return;
    solved = true;
    totalMoves += moves;
    const last = levelIndex === LEVELS.length - 1;
    if (last) {
      api.submit(totalMoves);
      overlay.show({
        titleText: "All crates home",
        copyText: `Three rooms cleared in ${totalMoves} moves. Fewer moves is a cleaner run.`,
        action: "Start over",
        onAction: restart,
      });
      return;
    }
    overlay.show({
      titleText: "Room cleared",
      copyText: `Done in ${moves} moves. The next room has more to push.`,
      action: "Next room",
      onAction: () => {
        levelIndex += 1;
        overlay.hide();
        loadLevel(levelIndex);
      },
    });
  }

  const keyMap = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0],
  };

  function onKeyDown(event) {
    const dir = DIRECTIONS[event.key] || DIRECTIONS[event.key.toLowerCase()];
    if (!dir) return;
    event.preventDefault();
    move(dir[0], dir[1]);
  }

  function onPad(event) {
    const button = event.target.closest(".sok__key");
    if (!button) return;
    const dir = keyMap[button.dataset.dir];
    move(dir[0], dir[1]);
  }

  function onUndo() {
    undo();
  }

  window.addEventListener("keydown", onKeyDown);
  pad.addEventListener("click", onPad);
  undoBtn.addEventListener("click", onUndo);

  function restart() {
    levelIndex = 0;
    totalMoves = 0;
    overlay.hide();
    loadLevel(0);
  }

  loadLevel(0);
  overlay.show({
    titleText: "Crate Push",
    copyText: "Shove every crate onto a dot. Walk with the arrows and push one crate at a time — you cannot pull, so plan the corners.",
    action: "Open room one",
    onAction: restart,
  });

  return {
    restart() {
      restart();
    },
    destroy() {
      window.removeEventListener("keydown", onKeyDown);
      pad.removeEventListener("click", onPad);
      undoBtn.removeEventListener("click", onUndo);
      root.innerHTML = "";
    },
  };
}
