import { makeOverlay } from "./shared.js";

const SIZE = 4;
const CELLS = SIZE * SIZE;

export function create(root, api) {
  const boardEl = document.createElement("div");
  boardEl.className = "slide15";
  root.append(boardEl);
  const overlay = makeOverlay(root);

  const buttons = [];
  for (let i = 0; i < CELLS; i += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tile15";
    boardEl.append(button);
    buttons.push(button);
  }

  let tiles = [];
  let moves = 0;
  let state = "play";

  function blankIndex() {
    return tiles.indexOf(0);
  }

  function neighborsOf(index) {
    const x = index % SIZE;
    const y = Math.floor(index / SIZE);
    const out = [];
    if (x > 0) out.push(index - 1);
    if (x < SIZE - 1) out.push(index + 1);
    if (y > 0) out.push(index - SIZE);
    if (y < SIZE - 1) out.push(index + SIZE);
    return out;
  }

  function isSolved() {
    return tiles.slice(0, CELLS - 1).every((value, index) => value === index + 1);
  }

  function shuffle() {
    let attempts = 0;
    do {
      tiles = Array.from({ length: CELLS - 1 }, (_, index) => index + 1).concat(0);
      for (let i = 0; i < 320; i += 1) {
        const blank = blankIndex();
        const options = neighborsOf(blank);
        const pick = options[Math.floor(Math.random() * options.length)];
        [tiles[blank], tiles[pick]] = [tiles[pick], tiles[blank]];
      }
      attempts += 1;
    } while (isSolved() && attempts < 10);
  }

  function paint() {
    buttons.forEach((button, index) => {
      const value = tiles[index];
      button.textContent = value ? String(value) : "";
      button.classList.toggle("is-empty", value === 0);
      button.disabled = value === 0;
      button.setAttribute("aria-label", value ? `Tile ${value}` : "Empty space");
    });
  }

  function reset() {
    moves = 0;
    state = "play";
    api.setScore(0);
    overlay.hide();
    shuffle();
    paint();
  }

  function click(index) {
    if (state !== "play" || tiles[index] === 0) return;
    const blank = blankIndex();
    if (!neighborsOf(blank).includes(index)) return;
    [tiles[blank], tiles[index]] = [tiles[index], tiles[blank]];
    moves += 1;
    api.setScore(moves);
    paint();
    if (isSolved()) {
      state = "won";
      api.submit(moves);
      overlay.show({
        titleText: "All in order",
        copyText: `1 to 15 sorted in ${moves} moves.`,
        action: "Shuffle again",
        onAction: reset,
      });
    }
  }

  boardEl.addEventListener("click", (event) => {
    const button = event.target.closest(".tile15");
    if (!button) return;
    click(buttons.indexOf(button));
  });

  reset();

  return {
    restart() {
      reset();
    },
    destroy() {
      root.innerHTML = "";
    },
  };
}
