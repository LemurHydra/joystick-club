import { makeOverlay } from "./shared.js";

const LENGTH = 4;
const TURNS = 10;
const COLORS = ["red", "blue", "paper", "cream", "green", "violet"];

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "master";
  wrap.setAttribute("role", "group");
  wrap.setAttribute("aria-label", "Crack the code board");
  root.append(wrap);

  const history = document.createElement("div");
  history.className = "mm-history";
  history.setAttribute("aria-live", "polite");
  wrap.append(history);

  const current = document.createElement("div");
  current.className = "mm-current";
  wrap.append(current);

  const slots = [];
  for (let i = 0; i < LENGTH; i += 1) {
    const slot = document.createElement("button");
    slot.type = "button";
    slot.className = "mm-slot";
    slot.dataset.index = String(i);
    slot.setAttribute("aria-label", `Slot ${i + 1}, empty`);
    current.append(slot);
    slots.push(slot);
  }

  const palette = document.createElement("div");
  palette.className = "mm-palette";
  palette.setAttribute("role", "group");
  palette.setAttribute("aria-label", "Colours");
  COLORS.forEach((color) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `mm-swatch mm-swatch--${color}`;
    button.dataset.color = color;
    button.setAttribute("aria-label", color);
    palette.append(button);
  });
  wrap.append(palette);

  const actions = document.createElement("div");
  actions.className = "mm-actions";
  actions.innerHTML =
    '<button type="button" class="btn" data-action="clear">Clear</button><button type="button" class="btn btn--primary" data-action="submit">Lock guess</button>';
  wrap.append(actions);

  const overlay = makeOverlay(root);

  let secret = [];
  let guess = [];
  let used = 0;
  let playing = false;

  function setSecret() {
    secret = Array.from({ length: LENGTH }, () => COLORS[Math.floor(Math.random() * COLORS.length)]);
  }

  function paintSlots() {
    slots.forEach((slot, index) => {
      const color = guess[index];
      slot.className = color ? `mm-slot mm-slot--${color}` : "mm-slot";
      slot.setAttribute("aria-label", `Slot ${index + 1}, ${color || "empty"}`);
    });
  }

  function scoreGuess(colors) {
    let exact = 0;
    let near = 0;
    const poolSecret = [];
    const poolGuess = [];
    for (let i = 0; i < LENGTH; i += 1) {
      if (colors[i] === secret[i]) exact += 1;
      else {
        poolSecret.push(secret[i]);
        poolGuess.push(colors[i]);
      }
    }
    for (const color of poolGuess) {
      const at = poolSecret.indexOf(color);
      if (at >= 0) {
        near += 1;
        poolSecret.splice(at, 1);
      }
    }
    return { exact, near };
  }

  function addRow(colors, result) {
    const row = document.createElement("div");
    row.className = "mm-row";
    const pegs = colors
      .map((color) => `<span class="mm-peg mm-peg--${color}"></span>`)
      .join("");
    const marks = `${'<span class="mm-mark mm-mark--exact"></span>'.repeat(result.exact)}${'<span class="mm-mark"></span>'.repeat(result.near)}`;
    row.innerHTML = `<span class="mm-tries">${String(used).padStart(2, "0")}</span><span class="mm-pegs">${pegs}</span><span class="mm-marks">${marks || '<span class="mm-none">—</span>'}</span>`;
    history.append(row);
    if (history.children.length > 5) history.firstElementChild.remove();
  }

  function reset() {
    setSecret();
    guess = [];
    used = 0;
    playing = true;
    history.innerHTML = "";
    paintSlots();
    api.setScore(0);
    overlay.hide();
  }

  function win() {
    playing = false;
    api.submit(used);
    overlay.show({
      titleText: "Code cracked",
      copyText: `You broke it in ${used} guess${used === 1 ? "" : "es"}. Fewer guesses is the score.`,
      action: "New code",
      onAction: reset,
    });
  }

  function lose() {
    playing = false;
    overlay.show({
      titleText: "Out of turns",
      copyText: `Ten guesses gone. The code was ${secret.join(", ")}.`,
      action: "New code",
      onAction: reset,
    });
  }

  function submit() {
    if (!playing || guess.length !== LENGTH) {
      wrap.classList.remove("is-shake");
      void wrap.offsetWidth;
      wrap.classList.add("is-shake");
      return;
    }
    used += 1;
    const result = scoreGuess(guess);
    addRow(guess, result);
    api.setScore(used);
    guess = [];
    paintSlots();
    if (result.exact === LENGTH) win();
    else if (used >= TURNS) lose();
  }

  palette.addEventListener("click", (event) => {
    const swatch = event.target.closest(".mm-swatch");
    if (!swatch || !playing) return;
    if (guess.length >= LENGTH) return;
    guess.push(swatch.dataset.color);
    paintSlots();
  });

  current.addEventListener("click", (event) => {
    const slot = event.target.closest(".mm-slot");
    if (!slot || !playing) return;
    const index = Number(slot.dataset.index);
    if (index === guess.length - 1) guess.pop();
    else if (index < guess.length) guess.splice(index, 1);
    paintSlots();
  });

  actions.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    if (button.dataset.action === "clear") {
      guess = [];
      paintSlots();
      return;
    }
    submit();
  });

  root.addEventListener("keydown", (event) => {
    if (event.key === "Enter") submit();
  });

  reset();
  overlay.show({
    titleText: "Crack the Code",
    copyText: "Six colours, four slots, ten guesses. A filled mark means right colour in the right slot. A hollow mark means right colour, wrong slot.",
    action: "Close the curtain",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      root.innerHTML = "";
    },
  };
}
