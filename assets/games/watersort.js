import { makeOverlay } from "./shared.js";

const CAP = 4;
const HUES = ["#d93a2b", "#2036de", "#efc144", "#2f9b58", "#b055d9", "#e07b1f"];

const LEVELS = [
  { colors: 3, empties: 2, scramble: 26 },
  { colors: 5, empties: 2, scramble: 70 },
  { colors: 6, empties: 2, scramble: 110 },
];

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "wat";
  wrap.innerHTML = `
    <div class="wat__bar">
      <span class="wat__stat">Moves <strong data-moves>0</strong></span>
      <span class="wat__stat">Level <strong data-level>1</strong></span>
      <button type="button" class="btn wat__undo" data-action="undo">Undo</button>
    </div>
    <div class="wat__tubes" data-tubes role="group" aria-label="Tubes of liquid"></div>
    <p class="wat__note">Pour only onto the same colour, or into an empty tube.</p>`;
  root.append(wrap);

  const overlay = makeOverlay(root);
  const tubesEl = wrap.querySelector("[data-tubes]");
  const movesEl = wrap.querySelector("[data-moves]");
  const levelEl = wrap.querySelector("[data-level]");
  const undoBtn = wrap.querySelector('[data-action="undo"]');

  let tubes = [];
  let levelIndex = 0;
  let moves = 0;
  let totalMoves = 0;
  let picked = -1;
  let history = [];
  let done = false;

  const topColor = (tube) => (tube.length ? tube[tube.length - 1] : null);

  function runLength(tube) {
    const color = topColor(tube);
    let count = 0;
    for (let i = tube.length - 1; i >= 0 && tube[i] === color; i -= 1) count += 1;
    return count;
  }

  function isSorted(tube) {
    return tube.length === 0 || (tube.length === CAP && tube.every((c) => c === tube[0]));
  }

  function solved() {
    return tubes.every(isSorted);
  }

  function canPour(from, to) {
    if (from === to) return false;
    const source = tubes[from];
    const target = tubes[to];
    if (!source.length) return false;
    if (target.length >= CAP) return false;
    if (source.length === CAP && source.every((c) => c === source[0])) return false;
    return !target.length || topColor(target) === topColor(source);
  }

  function pour(from, to) {
    const source = tubes[from];
    const target = tubes[to];
    const color = topColor(source);
    const amount = Math.min(runLength(source), CAP - target.length);
    for (let i = 0; i < amount; i += 1) target.push(source.pop());
    return { from, to, amount, color };
  }

  function cloneTubes(list) {
    return list.map((tube) => tube.slice());
  }

  function scramble(colors, empties, steps) {
    const base = [];
    for (let c = 0; c < colors; c += 1) base.push(new Array(CAP).fill(c));
    for (let e = 0; e < empties; e += 1) base.push([]);
    const state = cloneTubes(base);
    for (let step = 0; step < steps; step += 1) {
      const options = [];
      for (let from = 0; from < state.length; from += 1) {
        for (let to = 0; to < state.length; to += 1) {
          if (from === to) continue;
          const source = state[from];
          const target = state[to];
          if (!source.length || target.length >= CAP) continue;
          if (target.length && topColor(target) !== topColor(source)) continue;
          options.push([from, to]);
        }
      }
      if (!options.length) break;
      const [from, to] = options[Math.floor(Math.random() * options.length)];
      const amount = Math.min(runLength(state[from]), CAP - state[to].length);
      for (let i = 0; i < amount; i += 1) state[to].push(state[from].pop());
    }
    return state;
  }

  function paint() {
    tubesEl.innerHTML = "";
    tubes.forEach((tube, index) => {
      const tubeEl = document.createElement("button");
      tubeEl.type = "button";
      tubeEl.className = "wat__tube";
      tubeEl.dataset.tube = String(index);
      if (index === picked) tubeEl.classList.add("is-picked");
      if (isSorted(tube)) tubeEl.classList.add("is-done");
      tubeEl.setAttribute("aria-label", `Tube ${index + 1}, ${tube.length} of ${CAP} full`);

      const stack = document.createElement("span");
      stack.className = "wat__stack";
      for (let slot = CAP - 1; slot >= 0; slot -= 1) {
        const cell = document.createElement("span");
        cell.className = "wat__cell";
        const color = tube[slot];
        if (color !== undefined) {
          cell.style.background = HUES[color];
          cell.classList.add("is-filled");
        }
        stack.append(cell);
      }
      tubeEl.append(stack);
      tubesEl.append(tubeEl);
    });
    movesEl.textContent = String(moves);
    levelEl.textContent = String(levelIndex + 1);
    undoBtn.disabled = !history.length || done;
    api.setScore(totalMoves + moves);
  }

  function checkSolved() {
    if (!solved()) return;
    done = true;
    totalMoves += moves;
    const last = levelIndex === LEVELS.length - 1;
    paint();
    if (last) {
      api.submit(totalMoves);
      overlay.show({
        titleText: "Every tube sorted",
        copyText: `Three racks cleared in ${totalMoves} pours. Fewer pours is a tighter run.`,
        action: "New rack",
        onAction: restart,
      });
      return;
    }
    overlay.show({
      titleText: "Rack sorted",
      copyText: `${moves} pours. The next rack has more colours and less room.`,
      action: "Next rack",
      onAction: () => {
        levelIndex += 1;
        overlay.hide();
        load(levelIndex);
      },
    });
  }

  function onTubeClick(event) {
    const tubeEl = event.target.closest(".wat__tube");
    if (!tubeEl || done) return;
    const index = Number(tubeEl.dataset.tube);
    if (picked < 0) {
      if (!tubes[index].length) return;
      if (isSorted(tubes[index])) return;
      picked = index;
      paint();
      return;
    }
    if (picked === index) {
      picked = -1;
      paint();
      return;
    }
    if (!canPour(picked, index)) {
      picked = tubes[index].length && !isSorted(tubes[index]) ? index : -1;
      paint();
      return;
    }
    history.push(cloneTubes(tubes));
    pour(picked, index);
    picked = -1;
    moves += 1;
    paint();
    checkSolved();
  }

  function undo() {
    if (!history.length || done) return;
    tubes = history.pop();
    picked = -1;
    moves = Math.max(0, moves - 1);
    paint();
  }

  function load(index) {
    const level = LEVELS[index];
    tubes = scramble(level.colors, level.empties, level.scramble);
    picked = -1;
    moves = 0;
    history = [];
    done = false;
    paint();
  }

  function restart() {
    levelIndex = 0;
    totalMoves = 0;
    overlay.hide();
    load(0);
  }

  tubesEl.addEventListener("click", onTubeClick);
  undoBtn.addEventListener("click", undo);

  load(0);
  overlay.show({
    titleText: "Water Sort",
    copyText: "Each tube holds four layers. Tap a tube to lift its top colour, then tap a tube of the same colour or an empty one to pour. Sort every tube to a single colour.",
    action: "Start pouring",
    onAction: () => {
      overlay.hide();
      paint();
    },
  });

  return {
    restart() {
      restart();
    },
    destroy() {
      tubesEl.removeEventListener("click", onTubeClick);
      undoBtn.removeEventListener("click", undo);
      root.innerHTML = "";
    },
  };
}
