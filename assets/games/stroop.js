import { makeOverlay } from "./shared.js";

const SECONDS = 60;
const COLORS = [
  { id: "red", name: "Red", hex: "#d93a2b" },
  { id: "blue", name: "Blue", hex: "#3d6bff" },
  { id: "green", name: "Green", hex: "#2f9b58" },
  { id: "yellow", name: "Yellow", hex: "#efc144" },
];

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "str";
  wrap.innerHTML = `
    <div class="str__hud">
      <span class="str__stat"><span>Time</span><strong data-time>60</strong></span>
      <span class="str__stat"><span>Correct</span><strong data-correct>0</strong></span>
      <span class="str__stat"><span>Wrong</span><strong data-wrong>0</strong></span>
    </div>
    <div class="str__card" data-card>
      <span class="str__word" data-word>Red</span>
      <span class="str__prompt">Pick the colour of the ink, not the word</span>
    </div>
    <div class="str__options" data-options>
      ${COLORS.map(
        (color) =>
          `<button type="button" class="str__option" data-color="${color.id}"><span class="str__swatch" style="background:${color.hex}"></span>${color.name}</button>`
      ).join("")}
    </div>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const wordEl = wrap.querySelector("[data-word]");
  const card = wrap.querySelector("[data-card]");
  const timeEl = wrap.querySelector("[data-time]");
  const correctEl = wrap.querySelector("[data-correct]");
  const wrongEl = wrap.querySelector("[data-wrong]");
  const options = [...wrap.querySelectorAll(".str__option")];

  let correct = 0;
  let wrong = 0;
  let left = SECONDS;
  let running = false;
  let clock = 0;
  let answerId = "red";
  let locked = false;

  function paintHud() {
    timeEl.textContent = String(Math.max(left, 0));
    correctEl.textContent = String(correct);
    wrongEl.textContent = String(wrong);
    api.setScore(correct);
  }

  function deal() {
    locked = false;
    const wordIndex = Math.floor(Math.random() * COLORS.length);
    let inkIndex = Math.floor(Math.random() * COLORS.length);
    if (inkIndex === wordIndex) inkIndex = (inkIndex + 1 + Math.floor(Math.random() * 3)) % COLORS.length;
    const word = COLORS[wordIndex];
    const ink = COLORS[inkIndex];
    answerId = ink.id;
    wordEl.textContent = word.name;
    wordEl.style.color = ink.hex;
    card.classList.remove("is-right", "is-wrong");
    void card.offsetWidth;
  }

  function finish() {
    running = false;
    clearInterval(clock);
    api.submit(correct);
    overlay.show({
      titleText: "Time",
      copyText: `${correct} correct, ${wrong} wrong. Reading the word instead of the ink is the whole trap.`,
      action: "Run it again",
      onAction: start,
    });
  }

  function start() {
    clearInterval(clock);
    correct = 0;
    wrong = 0;
    left = SECONDS;
    running = true;
    overlay.hide();
    paintHud();
    deal();
    clock = setInterval(() => {
      left -= 1;
      paintHud();
      if (left <= 0) finish();
    }, 1000);
  }

  options.forEach((button) => {
    button.addEventListener("click", () => {
      if (!running || locked) return;
      locked = true;
      if (button.dataset.color === answerId) {
        correct += 1;
        card.classList.add("is-right");
      } else {
        wrong += 1;
        correct = Math.max(0, correct - 1);
        card.classList.add("is-wrong");
      }
      paintHud();
      setTimeout(() => {
        if (running) deal();
      }, 260);
    });
  });

  paintHud();
  deal();
  overlay.show({
    titleText: "Ink Test",
    copyText:
      "A colour word appears in a different colour of ink. Ignore what it says and pick the ink colour. Sixty seconds, and mistakes take a point back.",
    action: "Start reading",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      running = false;
      clearInterval(clock);
      root.innerHTML = "";
    },
  };
}
