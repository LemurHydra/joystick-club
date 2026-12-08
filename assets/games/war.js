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
  wrap.className = "war";
  wrap.innerHTML = `
    <div class="war__board">
      <div class="war__side">
        <span class="war__label">House</span>
        <div class="war__slot" data-house></div>
        <span class="war__count" data-house-count>26 cards</span>
      </div>
      <span class="war__pot" data-pot>War pile 0</span>
      <div class="war__side">
        <span class="war__label">You</span>
        <div class="war__slot" data-you></div>
        <span class="war__count" data-you-count>26 cards</span>
      </div>
    </div>
    <p class="war__status" data-status aria-live="polite">Flip a card to start the war.</p>
    <div class="war__actions">
      <button type="button" class="btn btn--primary" data-action="flip">Flip</button>
    </div>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const houseSlot = wrap.querySelector("[data-house]");
  const youSlot = wrap.querySelector("[data-you]");
  const houseCount = wrap.querySelector("[data-house-count]");
  const youCount = wrap.querySelector("[data-you-count]");
  const potEl = wrap.querySelector("[data-pot]");
  const statusEl = wrap.querySelector("[data-status]");
  const flipBtn = wrap.querySelector('[data-action="flip"]');

  let house = [];
  let you = [];
  let pot = [];
  let lastYou = null;
  let lastHouse = null;
  let streak = 0;
  let best = 0;
  let busy = false;
  let over = false;
  let timers = [];

  function later(fn, ms) {
    timers.push(window.setTimeout(fn, ms));
  }

  function clearTimers() {
    timers.forEach((id) => window.clearTimeout(id));
    timers = [];
  }

  function cardNode(card) {
    const el = document.createElement("div");
    el.className = "war-card";
    if (!card) {
      el.classList.add("war-card--empty");
      return el;
    }
    if (card.suit === 1 || card.suit === 2) el.classList.add("is-red");
    el.innerHTML = `<span class="war-card__rank">${RANKS[card.rank - 1]}</span><span class="war-card__suit">${SUITS[card.suit]}</span>`;
    return el;
  }

  function render() {
    houseSlot.innerHTML = "";
    youSlot.innerHTML = "";
    houseSlot.append(cardNode(lastHouse));
    youSlot.append(cardNode(lastYou));
    houseCount.textContent = `${house.length} card${house.length === 1 ? "" : "s"}`;
    youCount.textContent = `${you.length} card${you.length === 1 ? "" : "s"}`;
    potEl.textContent = `War pile ${pot.length}`;
    flipBtn.disabled = busy || over;
    api.setScore(streak);
  }

  function finish() {
    over = true;
    busy = false;
    render();
    const won = house.length === 0 && you.length > 0;
    overlay.show({
      titleText: won ? "House is out of cards" : "You ran out of cards",
      copyText: won
        ? `The house has nothing left. Longest streak ${best}.`
        : `The house holds ${house.length} cards. Longest streak ${best}.`,
      action: "Deal again",
      onAction: start,
    });
  }

  function collect(winner) {
    const pile = shuffled(pot);
    pot = [];
    if (winner === "you") {
      you.push(...pile);
      streak += 1;
      best = Math.max(best, streak);
      api.submit(best);
      statusEl.textContent = `You take ${pile.length} cards. Streak ${streak}.`;
    } else {
      house.push(...pile);
      streak = 0;
      statusEl.textContent = `House takes ${pile.length} cards. Streak reset.`;
    }
    lastYou = null;
    lastHouse = null;
    busy = false;
    render();
    if (!you.length || !house.length) later(finish, 320);
  }

  function battle() {
    lastYou = you.shift();
    lastHouse = house.shift();
    pot.push(lastYou, lastHouse);
    render();
    if (lastYou.rank > lastHouse.rank) {
      statusEl.textContent = `You take it with ${RANKS[lastYou.rank - 1]}.`;
      later(() => collect("you"), 760);
    } else if (lastHouse.rank > lastYou.rank) {
      statusEl.textContent = `House takes it with ${RANKS[lastHouse.rank - 1]}.`;
      later(() => collect("house"), 760);
    } else {
      statusEl.textContent = `Both show ${RANKS[lastYou.rank - 1]} — war.`;
      later(war, 760);
    }
  }

  function war() {
    statusEl.textContent = "Three cards face down each.";
    for (let i = 0; i < 3; i += 1) {
      if (you.length) pot.push(you.shift());
      if (house.length) pot.push(house.shift());
    }
    lastYou = null;
    lastHouse = null;
    render();
    if (!you.length || !house.length) {
      later(finish, 620);
      return;
    }
    later(battle, 620);
  }

  function flip() {
    if (busy || over) return;
    if (!you.length || !house.length) {
      finish();
      return;
    }
    busy = true;
    pot = [];
    lastYou = null;
    lastHouse = null;
    render();
    statusEl.textContent = "Cards coming down…";
    later(battle, 240);
  }

  function start() {
    clearTimers();
    const deck = freshDeck();
    you = deck.slice(0, 26);
    house = deck.slice(26);
    pot = [];
    lastYou = null;
    lastHouse = null;
    streak = 0;
    best = 0;
    busy = false;
    over = false;
    api.setScore(0);
    overlay.hide();
    statusEl.textContent = "Flip a card to start the war.";
    render();
  }

  flipBtn.addEventListener("click", flip);

  render();
  overlay.show({
    titleText: "Card War",
    copyText:
      "Both sides flip the top card. The higher rank takes both. Equal ranks mean war: three cards down each, then flip again. Win a long streak before the house does.",
    action: "Deal the deck",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      clearTimers();
      root.innerHTML = "";
    },
  };
}
