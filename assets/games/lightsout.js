import { makeOverlay } from "./shared.js";

const SIZE = 5;
const CELLS = SIZE * SIZE;

export function create(root, api) {
  const boardEl = document.createElement("div");
  boardEl.className = "blackout";
  root.append(boardEl);
  const overlay = makeOverlay(root);

  const buttons = [];
  for (let i = 0; i < CELLS; i += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "lo-cell";
    button.dataset.index = String(i);
    button.setAttribute("aria-label", `Light ${i + 1}`);
    boardEl.append(button);
    buttons.push(button);
  }

  let on = new Array(CELLS).fill(false);
  let moves = 0;
  let state = "play";

  function toggle(index) {
    const x = index % SIZE;
    const y = Math.floor(index / SIZE);
    for (const [cx, cy] of [[x, y], [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (cx < 0 || cy < 0 || cx >= SIZE || cy >= SIZE) continue;
      const i = cy * SIZE + cx;
      on[i] = !on[i];
    }
  }

  function paint() {
    buttons.forEach((button, index) => {
      button.classList.toggle("is-on", on[index]);
      button.setAttribute("aria-pressed", String(on[index]));
    });
  }

  function scramble() {
    on = new Array(CELLS).fill(true);
    let last = -1;
    for (let i = 0; i < 14; i += 1) {
      let pick = -1;
      do {
        pick = Math.floor(Math.random() * CELLS);
      } while (pick === last);
      last = pick;
      toggle(pick);
    }
    if (on.every((value) => !value)) on[12] = true;
  }

  function reset() {
    moves = 0;
    state = "play";
    api.setScore(0);
    overlay.hide();
    scramble();
    paint();
  }

  function press(index) {
    if (state !== "play") return;
    toggle(index);
    moves += 1;
    api.setScore(moves);
    paint();
    if (on.every((value) => !value)) {
      state = "won";
      api.submit(moves);
      overlay.show({
        titleText: "All dark",
        copyText: `Every light off in ${moves} press${moves === 1 ? "" : "es"}.`,
        action: "New board",
        onAction: reset,
      });
    }
  }

  boardEl.addEventListener("click", (event) => {
    const button = event.target.closest(".lo-cell");
    if (!button) return;
    press(Number(button.dataset.index));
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
