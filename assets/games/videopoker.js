import { makeOverlay } from "./shared.js";

const SUITS = [
  { symbol: "♠", red: false, id: 0 },
  { symbol: "♥", red: true, id: 1 },
  { symbol: "♦", red: true, id: 2 },
  { symbol: "♣", red: false, id: 3 },
];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

const PAYTABLE = [
  { name: "Royal flush", pay: 250 },
  { name: "Straight flush", pay: 50 },
  { name: "Four of a kind", pay: 25 },
  { name: "Full house", pay: 9 },
  { name: "Flush", pay: 6 },
  { name: "Straight", pay: 4 },
  { name: "Three of a kind", pay: 3 },
  { name: "Two pair", pay: 2 },
  { name: "Jacks or better", pay: 1 },
];

const BET = 5;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "vp";
  wrap.innerHTML = `
    <div class="vp__paytable">
      ${PAYTABLE.map((row) => `<div class="vp__row" data-row="${row.name}"><span>${row.name}</span><span>${row.pay}</span></div>`).join("")}
    </div>
    <div class="vp__hand" data-hand></div>
    <p class="vp__result" data-result aria-live="polite">Place a bet and deal.</p>
    <div class="vp__stats">
      <span class="vp__stat"><span>Credits</span><strong data-credits>100</strong></span>
      <span class="vp__stat"><span>Bet</span><strong data-bet>${BET}</strong></span>
      <span class="vp__stat"><span>Last win</span><strong data-win>0</strong></span>
    </div>
    <div class="vp__actions">
      <button type="button" class="btn btn--primary" data-action="deal">Deal</button>
      <button type="button" class="btn" data-action="draw" disabled>Draw</button>
    </div>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const handEl = wrap.querySelector("[data-hand]");
  const resultEl = wrap.querySelector("[data-result]");
  const creditsEl = wrap.querySelector("[data-credits]");
  const winEl = wrap.querySelector("[data-win]");
  const dealBtn = wrap.querySelector('[data-action="deal"]');
  const drawBtn = wrap.querySelector('[data-action="draw"]');
  const rows = [...wrap.querySelectorAll(".vp__row")];

  let deck = [];
  let hand = [];
  let held = new Set();
  let credits = 100;
  let best = 100;
  let lastWin = 0;
  let state = "idle";

  function freshDeck() {
    const cards = [];
    for (const suit of SUITS) {
      for (let rank = 1; rank <= 13; rank += 1) {
        cards.push({ rank, suit: suit.id, red: suit.red });
      }
    }
    for (let i = cards.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
  }

  function drawCard() {
    if (!deck.length) deck = freshDeck();
    return deck.pop();
  }

  function cardLabel(card) {
    return `${RANKS[card.rank - 1]}${SUITS[card.suit].symbol}`;
  }

  function evaluate(cards) {
    const ranks = cards.map((card) => card.rank).sort((a, b) => a - b);
    const suits = new Set(cards.map((card) => card.suit));
    const flush = suits.size === 1;
    const counts = new Map();
    for (const rank of ranks) counts.set(rank, (counts.get(rank) || 0) + 1);
    const groups = [...counts.values()].sort((a, b) => b - a);
    const unique = new Set(ranks);
    const wheel = ranks.join(",") === "2,3,4,5,14";
    const straight = unique.size === 5 && (ranks[4] - ranks[0] === 4 || wheel);
    const royal = flush && straight && ranks[0] === 10;

    if (royal) return PAYTABLE[0];
    if (flush && straight) return PAYTABLE[1];
    if (groups[0] === 4) return PAYTABLE[2];
    if (groups[0] === 3 && groups[1] === 2) return PAYTABLE[3];
    if (flush) return PAYTABLE[4];
    if (straight) return PAYTABLE[5];
    if (groups[0] === 3) return PAYTABLE[6];
    if (groups[0] === 2 && groups[1] === 2) return PAYTABLE[7];
    if (groups[0] === 2) {
      for (const [rank, count] of counts) {
        if (count === 2 && rank >= 11) return PAYTABLE[8];
      }
    }
    return null;
  }

  function paintHighlights(name) {
    rows.forEach((row) => row.classList.toggle("is-win", row.dataset.row === name));
  }

  function paint() {
    handEl.innerHTML = "";
    hand.forEach((card, index) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "vp-card";
      el.dataset.index = String(index);
      if (SUITS[card.suit].red) el.classList.add("is-red");
      if (held.has(index)) el.classList.add("is-held");
      el.innerHTML = `<span class="vp-card__rank">${RANKS[card.rank - 1]}</span><span class="vp-card__suit">${SUITS[card.suit].symbol}</span><span class="vp-card__tag">${held.has(index) ? "HOLD" : ""}</span>`;
      el.setAttribute("aria-label", `${cardLabel(card)}${held.has(index) ? ", held" : ""}`);
      handEl.append(el);
    });
    creditsEl.textContent = String(credits);
    winEl.textContent = String(lastWin);
    dealBtn.disabled = state !== "idle";
    drawBtn.disabled = state !== "hold";
  }

  function start() {
    credits = 100;
    best = 100;
    lastWin = 0;
    hand = [];
    held = new Set();
    state = "idle";
    resultEl.textContent = "Place a bet and deal.";
    paintHighlights("");
    paint();
    api.setScore(best);
    overlay.hide();
  }

  function dealHand() {
    if (state !== "idle") return;
    if (credits < BET) {
      endSession("Out of credits");
      return;
    }
    credits -= BET;
    deck = freshDeck();
    hand = Array.from({ length: 5 }, () => drawCard());
    held = new Set();
    state = "hold";
    resultEl.textContent = "Click the cards to hold, then draw.";
    paintHighlights("");
    paint();
  }

  function drawCards() {
    if (state !== "hold") return;
    for (let i = 0; i < hand.length; i += 1) {
      if (!held.has(i)) hand[i] = drawCard();
    }
    const result = evaluate(hand);
    const payout = result ? result.pay * BET : 0;
    credits += payout;
    best = Math.max(best, credits);
    lastWin = payout;
    api.setScore(best);
    api.submit(best);
    state = "idle";
    resultEl.textContent = result ? `${result.name} pays ${payout}.` : "No pair, no pay. Deal again.";
    paintHighlights(result ? result.name : "");
    paint();
    if (credits < BET) {
      endSession("Out of credits");
      return;
    }
  }

  function endSession(title) {
    state = "over";
    api.submit(best);
    overlay.show({
      titleText: title,
      copyText: `You finished with ${credits} credit${credits === 1 ? "" : "s"}, best this visit ${best}.`,
      action: "Sit down again",
      onAction: start,
    });
  }

  handEl.addEventListener("click", (event) => {
    const card = event.target.closest(".vp-card");
    if (!card || state !== "hold") return;
    const index = Number(card.dataset.index);
    if (held.has(index)) held.delete(index);
    else held.add(index);
    paint();
  });

  dealBtn.addEventListener("click", dealHand);
  drawBtn.addEventListener("click", drawCards);

  hand = [];
  paint();
  overlay.show({
    titleText: "Draw Poker",
    copyText: "Five cards, one draw, jacks or better pays. Hold the cards you like and replace the rest.",
    action: "Buy in for 100",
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
