import { makeOverlay } from "./shared.js";

const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

function shuffled(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function freshDeck() {
  const cards = [];
  for (let suit = 0; suit < 4; suit += 1) {
    for (let rank = 1; rank <= 13; rank += 1) cards.push({ rank, suit });
  }
  return shuffled(cards);
}

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "hilo";
  wrap.innerHTML = `
    <div class="hilo__hud">
      <span class="hilo__stat"><span>Streak</span><strong data-streak>0</strong></span>
      <span class="hilo__stat"><span>Best</span><strong data-best>0</strong></span>
      <span class="hilo__stat"><span>Deck</span><strong data-deck>51</strong></span>
    </div>
    <div class="hilo__table">
      <div class="hilo__slot">
        <span class="hilo__label">Now</span>
        <div data-current></div>
      </div>
      <span class="hilo__arrow" data-arrow>?</span>
      <div class="hilo__slot">
        <span class="hilo__label">Next</span>
        <div data-next></div>
      </div>
    </div>
    <div class="hilo__actions">
      <button type="button" class="btn btn--primary" data-action="high">Higher</button>
      <button type="button" class="btn btn--primary" data-action="low">Lower</button>
    </div>
    <p class="hilo__status" data-status aria-live="polite">Will the next card beat the one showing?</p>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const currentSlot = wrap.querySelector("[data-current]");
  const nextSlot = wrap.querySelector("[data-next]");
  const arrowEl = wrap.querySelector("[data-arrow]");
  const streakEl = wrap.querySelector("[data-streak]");
  const bestEl = wrap.querySelector("[data-best]");
  const deckEl = wrap.querySelector("[data-deck]");
  const statusEl = wrap.querySelector("[data-status]");
  const highBtn = wrap.querySelector('[data-action="high"]');
  const lowBtn = wrap.querySelector('[data-action="low"]');

  let deck = [];
  let current = null;
  let next = null;
  let streak = 0;
  let best = 0;
  let playing = false;

  function cardNode(card, extraClass) {
    const el = document.createElement("div");
    el.className = "hilo-card";
    if (extraClass) el.classList.add(extraClass);
    if (!card) {
      el.classList.add("hilo-card--empty");
      return el;
    }
    if (card.suit === 1 || card.suit === 2) el.classList.add("is-red");
    el.innerHTML = `<span class="hilo-card__rank">${RANKS[card.rank - 1]}</span><span class="hilo-card__suit">${SUITS[card.suit]}</span>`;
    return el;
  }

  function paint() {
    currentSlot.innerHTML = "";
    nextSlot.innerHTML = "";
    currentSlot.append(cardNode(current));
    nextSlot.append(cardNode(next));
    if (arrowEl) arrowEl.textContent = next ? (next.rank > current.rank ? "↑" : next.rank < current.rank ? "↓" : "=") : "?";
    streakEl.textContent = String(streak);
    bestEl.textContent = String(best);
    deckEl.textContent = String(deck.length);
    highBtn.disabled = !playing;
    lowBtn.disabled = !playing;
    api.setScore(streak);
  }

  function draw() {
    if (!deck.length) deck = freshDeck();
    return deck.pop();
  }

  function finish(reason) {
    playing = false;
    statusEl.textContent = reason;
    paint();
    overlay.show({
      titleText: reason === "push" ? "A push ends the run" : "Wrong call",
      copyText: `Streak finished at ${streak}. Best this visit ${best}.`,
      action: "Deal again",
      onAction: start,
    });
  }

  function guess(high) {
    if (!playing) return;
    next = draw();
    const correct = high ? next.rank > current.rank : next.rank < current.rank;
    const same = next.rank === current.rank;
    paint();
    if (same) {
      finish("push");
      return;
    }
    if (!correct) {
      finish("wrong");
      return;
    }
    streak += 1;
    best = Math.max(best, streak);
    api.submit(best);
    current = next;
    next = null;
    statusEl.textContent = `Right. Streak ${streak}.`;
    paint();
  }

  function start() {
    deck = freshDeck();
    current = draw();
    next = null;
    streak = 0;
    playing = true;
    api.setScore(0);
    overlay.hide();
    statusEl.textContent = "Higher or lower than the card showing?";
    paint();
  }

  highBtn.addEventListener("click", () => guess(true));
  lowBtn.addEventListener("click", () => guess(false));

  paint();
  overlay.show({
    titleText: "Higher or Lower",
    copyText:
      "One card is showing and one card is coming. Call it: higher or lower. Every right call adds to your streak, and an equal rank counts as a miss.",
    action: "Turn the first card",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      root.innerHTML = "";
    },
  };
}
