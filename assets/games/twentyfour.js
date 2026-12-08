import { makeOverlay } from "./shared.js";

const PUZZLES = 5;
const OPS = ["+", "−", "×", "÷"];

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

function frac(n, d = 1) {
  let num = n;
  let den = d;
  if (den < 0) {
    num = -num;
    den = -den;
  }
  const g = gcd(Math.abs(num), Math.abs(den)) || 1;
  return { n: num / g, d: den / g };
}

const OPS_FN = {
  "+": (x, y) => frac(x.n * y.d + y.n * x.d, x.d * y.d),
  "−": (x, y) => frac(x.n * y.d - y.n * x.d, x.d * y.d),
  "×": (x, y) => frac(x.n * y.n, x.d * y.d),
  "÷": (x, y) => (y.n === 0 ? null : frac(x.n * y.d, x.d * y.n)),
};

const fmt = (f) => (f.d === 1 ? String(f.n) : `${f.n}/${f.d}`);

function solvable(values) {
  if (values.length === 1) return values[0].d === 1 && values[0].n === 24;
  for (let i = 0; i < values.length; i += 1) {
    for (let j = 0; j < values.length; j += 1) {
      if (i === j) continue;
      const rest = values.filter((_, k) => k !== i && k !== j);
      for (const op of OPS) {
        const result = OPS_FN[op](values[i], values[j]);
        if (result && solvable([...rest, result])) return true;
      }
    }
  }
  return false;
}

function makePuzzle() {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const numbers = Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 9));
    if (solvable(numbers.map((n) => frac(n)))) return numbers;
  }
  return [4, 6, 1, 1];
}

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "t24";
  wrap.innerHTML = `
    <div class="t24__bar">
      <span class="t24__stat"><span>Puzzle</span><strong data-round>1/5</strong></span>
      <span class="t24__stat"><span>Solved</span><strong data-score>0</strong></span>
    </div>
    <p class="t24__prompt" data-prompt>Pick a number, pick an operator, pick another number.</p>
    <div class="t24__tiles" data-tiles role="group" aria-label="Numbers"></div>
    <div class="t24__ops" data-ops role="group" aria-label="Operators"></div>
    <div class="t24__actions">
      <button type="button" class="btn" data-action="undo">Undo</button>
      <button type="button" class="btn" data-action="reset">Reset puzzle</button>
    </div>
    <p class="t24__flash" data-flash aria-live="polite"></p>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const roundEl = wrap.querySelector("[data-round]");
  const scoreEl = wrap.querySelector("[data-score]");
  const promptEl = wrap.querySelector("[data-prompt]");
  const tilesEl = wrap.querySelector("[data-tiles]");
  const opsEl = wrap.querySelector("[data-ops]");
  const flashEl = wrap.querySelector("[data-flash]");

  let round = 0;
  let solved = 0;
  let tiles = [];
  let history = [];
  let startTiles = [];
  let selected = null;
  let pendingOp = null;
  let running = false;
  let holdTimer = 0;

  function buildOps() {
    OPS.forEach((op) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "t24__op";
      button.dataset.op = op;
      button.textContent = op;
      opsEl.append(button);
    });
  }

  function flash(text, good) {
    flashEl.textContent = text;
    flashEl.classList.toggle("is-good", !!good);
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      flashEl.textContent = "";
      flashEl.classList.remove("is-good");
    }, 1600);
  }

  function paint() {
    roundEl.textContent = `${Math.min(round + 1, PUZZLES)}/${PUZZLES}`;
    scoreEl.textContent = String(solved);
    api.setScore(solved);
    tilesEl.innerHTML = "";
    tiles.forEach((tile) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "t24__tile";
      button.dataset.id = String(tile.id);
      button.textContent = fmt(tile.value);
      if (tile.id === selected) button.classList.add("is-selected");
      button.setAttribute("aria-label", `Tile ${fmt(tile.value)}`);
      tilesEl.append(button);
    });
    for (const button of opsEl.querySelectorAll(".t24__op")) {
      button.classList.toggle("is-armed", button.dataset.op === pendingOp);
    }
    promptEl.textContent =
      tiles.length === 1
        ? "One number left."
        : selected === null
          ? "Pick a number, pick an operator, pick another number."
          : pendingOp === null
            ? "Pick an operator."
            : "Pick a second number to combine.";
  }

  function nextPuzzle() {
    if (round >= PUZZLES) {
      finish();
      return;
    }
    round += 1;
    const numbers = makePuzzle();
    tiles = numbers.map((value, index) => ({ id: index, value: frac(value) }));
    startTiles = tiles;
    history = [];
    selected = null;
    pendingOp = null;
    paint();
  }

  function finish() {
    running = false;
    api.submit(solved);
    overlay.show({
      titleText: "Five puzzles",
      copyText: `You made twenty-four ${solved} time${solved === 1 ? "" : "s"} out of five. Combine two tiles at a time until one number is left.`,
      action: "Deal another five",
      onAction: start,
    });
  }

  function combine(firstId, secondId) {
    const a = tiles.find((tile) => tile.id === firstId);
    const b = tiles.find((tile) => tile.id === secondId);
    if (!a || !b || a === b) return;
    const value = OPS_FN[pendingOp](a.value, b.value);
    if (!value) {
      flash("You cannot divide by zero.", false);
      return;
    }
    history.push(tiles.slice());
    const rest = tiles.filter((tile) => tile !== a && tile !== b);
    tiles = [...rest, { id: Math.max(...tiles.map((tile) => tile.id)) + 1, value }];
    selected = null;
    pendingOp = null;
    paint();
    if (tiles.length === 1) {
      const final = tiles[0].value;
      if (final.d === 1 && final.n === 24) {
        solved += 1;
        api.setScore(solved);
        flash("Twenty-four. Next puzzle.", true);
        running = false;
        holdTimer = setTimeout(() => {
          running = true;
          nextPuzzle();
        }, 900);
      } else {
        flash(`That is ${fmt(final)}, not 24. Undo or reset.`, false);
      }
    }
  }

  function start() {
    clearTimeout(holdTimer);
    round = 0;
    solved = 0;
    running = true;
    overlay.hide();
    nextPuzzle();
  }

  tilesEl.addEventListener("click", (event) => {
    const button = event.target.closest(".t24__tile");
    if (!button || !running) return;
    const id = Number(button.dataset.id);
    if (selected === id) {
      selected = null;
      paint();
      return;
    }
    if (selected !== null && pendingOp) {
      combine(selected, id);
      return;
    }
    selected = id;
    paint();
  });

  opsEl.addEventListener("click", (event) => {
    const button = event.target.closest(".t24__op");
    if (!button || selected === null) return;
    pendingOp = button.dataset.op;
    paint();
  });

  wrap.querySelector("[data-action=\"undo\"]").addEventListener("click", () => {
    if (!running || !history.length) return;
    tiles = history.pop();
    selected = null;
    pendingOp = null;
    paint();
  });

  wrap.querySelector("[data-action=\"reset\"]").addEventListener("click", () => {
    if (!running) return;
    tiles = startTiles.slice();
    history = [];
    selected = null;
    pendingOp = null;
    paint();
  });

  buildOps();
  paint();
  overlay.show({
    titleText: "24 Game",
    copyText: "Four numbers, four operators. Combine two tiles at a time until one number is left — make it 24. Five puzzles per run.",
    action: "Deal the first four",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      clearTimeout(holdTimer);
      root.innerHTML = "";
    },
  };
}
