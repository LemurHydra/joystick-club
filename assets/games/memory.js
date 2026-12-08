import { makeOverlay } from "./shared.js";

const SYMBOLS = [
  { glyph: "★", name: "star" },
  { glyph: "●", name: "circle" },
  { glyph: "▲", name: "triangle" },
  { glyph: "◆", name: "diamond" },
  { glyph: "✦", name: "spark" },
  { glyph: "✚", name: "cross" },
  { glyph: "❖", name: "flower" },
  { glyph: "⬢", name: "hexagon" },
];

export function create(root, api) {
  const boardEl = document.createElement("div");
  boardEl.className = "memory";
  root.append(boardEl);
  const overlay = makeOverlay(root);

  let cards = [];
  let buttons = [];
  let first = null;
  let lock = false;
  let moves = 0;
  let matched = 0;
  let timeout = 0;

  function build() {
    boardEl.innerHTML = "";
    buttons = [];
    const deck = [];
    SYMBOLS.forEach((symbol, index) => {
      deck.push({ symbol: index, ...symbol });
      deck.push({ symbol: index, ...symbol });
    });
    for (let i = deck.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    cards = deck.map((entry) => ({ ...entry, open: false, done: false }));

    cards.forEach((card, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "mem-card";
      button.textContent = card.glyph;
      button.setAttribute("aria-label", "Hidden card");
      button.addEventListener("click", () => flip(index));
      boardEl.append(button);
      buttons.push(button);
    });
  }

  function paint(index) {
    const card = cards[index];
    const button = buttons[index];
    button.classList.toggle("is-open", card.open || card.done);
    button.classList.toggle("is-match", card.done);
    button.setAttribute(
      "aria-label",
      card.open || card.done ? `${card.name} card` : "Hidden card"
    );
  }

  function reset() {
    clearTimeout(timeout);
    first = null;
    lock = false;
    moves = 0;
    matched = 0;
    api.setScore(0);
    overlay.hide();
    build();
  }

  function finish() {
    api.submit(moves);
    const best = api.getBest();
    const perfect = moves === 8;
    overlay.show({
      titleText: perfect ? "Perfect memory" : "All pairs found",
      copyText: `Board cleared in ${moves} moves.${best !== null && best <= moves ? " That is your best." : ""}`,
      action: "Deal again",
      onAction: reset,
    });
  }

  function flip(index) {
    if (lock) return;
    const card = cards[index];
    if (card.open || card.done) return;

    card.open = true;
    paint(index);
    moves += 1;
    api.setScore(moves);

    if (first === null) {
      first = index;
      return;
    }

    const firstIndex = first;
    const firstCard = cards[firstIndex];
    if (firstCard.symbol === card.symbol) {
      firstCard.done = true;
      card.done = true;
      first = null;
      matched += 1;
      paint(firstIndex);
      paint(index);
      if (matched === SYMBOLS.length) finish();
      return;
    }

    lock = true;
    timeout = setTimeout(() => {
      firstCard.open = false;
      card.open = false;
      paint(firstIndex);
      paint(index);
      first = null;
      lock = false;
    }, 720);
  }

  build();

  return {
    restart() {
      reset();
    },
    destroy() {
      clearTimeout(timeout);
      root.innerHTML = "";
    },
  };
}
