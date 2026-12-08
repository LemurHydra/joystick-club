import { makeOverlay } from "./shared.js";

const SUITS = [
  { symbol: "♠", red: false },
  { symbol: "♥", red: true },
  { symbol: "♦", red: true },
  { symbol: "♣", red: false },
];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "bj";
  wrap.innerHTML = `
    <div class="bj__row"><span class="bj__label">House</span><span class="bj__total" data-total="house">—</span></div>
    <div class="bj__hand" data-hand="house"></div>
    <div class="bj__row"><span class="bj__label">You</span><span class="bj__total" data-total="you">—</span></div>
    <div class="bj__hand" data-hand="you"></div>
    <div class="bj__actions">
      <button type="button" class="btn" data-action="hit">Hit</button>
      <button type="button" class="btn" data-action="stand">Stand</button>
      <button type="button" class="btn btn--primary" data-action="deal">New round</button>
    </div>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const houseHand = wrap.querySelector('[data-hand="house"]');
  const youHand = wrap.querySelector('[data-hand="you"]');
  const houseTotal = wrap.querySelector('[data-total="house"]');
  const youTotal = wrap.querySelector('[data-total="you"]');
  const hitBtn = wrap.querySelector('[data-action="hit"]');
  const standBtn = wrap.querySelector('[data-action="stand"]');
  const dealBtn = wrap.querySelector('[data-action="deal"]');

  let deck = [];
  let house = [];
  let you = [];
  let state = "idle";
  let streak = 0;
  let revealHouse = false;

  function freshDeck() {
    const cards = [];
    for (const suit of SUITS) {
      for (const rank of RANKS) cards.push({ rank, suit });
    }
    for (let i = cards.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
  }

  function draw() {
    if (!deck.length) deck = freshDeck();
    return deck.pop();
  }

  function value(cards) {
    let total = 0;
    let aces = 0;
    for (const card of cards) {
      if (card.rank === "A") {
        aces += 1;
        total += 11;
      } else if (["K", "Q", "J"].includes(card.rank)) {
        total += 10;
      } else {
        total += Number(card.rank);
      }
    }
    while (total > 21 && aces > 0) {
      total -= 10;
      aces -= 1;
    }
    return total;
  }

  function cardEl(card, hidden) {
    const el = document.createElement("div");
    el.className = "bj-card";
    if (hidden) {
      el.textContent = "?";
      el.style.background = "#241f1a";
      el.style.color = "rgba(255,252,240,0.5)";
      return el;
    }
    if (card.suit.red) el.classList.add("is-red");
    el.innerHTML = `<span>${card.rank}</span><span>${card.suit.symbol}</span>`;
    return el;
  }

  function render() {
    youHand.innerHTML = "";
    houseHand.innerHTML = "";
    you.forEach((card) => youHand.append(cardEl(card, false)));
    house.forEach((card, index) => houseHand.append(cardEl(card, !revealHouse && index === 1)));
    youTotal.textContent = you.length ? String(value(you)) : "—";
    houseTotal.textContent = house.length ? (revealHouse ? String(value(house)) : `${value([house[0]])} + ?`) : "—";
    hitBtn.disabled = state !== "player";
    standBtn.disabled = state !== "player";
  }

  function reset() {
    deck = freshDeck();
    house = [];
    you = [];
    revealHouse = false;
    state = "idle";
    streak = 0;
    api.setScore(0);
    overlay.hide();
    render();
    dealRound();
  }

  function dealRound() {
    if (deck.length < 12) deck = freshDeck();
    house = [draw(), draw()];
    you = [draw(), draw()];
    revealHouse = false;
    state = "player";
    render();
    if (value(you) === 21) stand();
  }

  function resolve(result) {
    revealHouse = true;
    render();
    if (result === "win") {
      streak += 1;
      api.setScore(streak);
      api.submit(streak);
    } else if (result === "lose") {
      streak = 0;
    }
    state = "done";
    api.setScore(streak);
    const messages = {
      win: `You ${value(you)} — house ${value(house)}. Streak: ${streak}.`,
      blackjack: "Twenty-one on the deal. That counts.",
      lose: `You ${value(you)} — house ${value(house)}. Streak reset.`,
      bust: `You went over with ${value(you)}. Streak reset.`,
      push: `Both on ${value(you)}. Nobody wins this one.`,
      dealerBust: `The house busted with ${value(house)}. Streak: ${streak}.`,
    };
    overlay.show({
      titleText: result === "win" || result === "blackjack" || result === "dealerBust" ? "You win" : result === "push" ? "Push" : "House wins",
      copyText: messages[result],
      action: "Next round",
      onAction: () => {
        overlay.hide();
        dealRound();
      },
    });
  }

  function hit() {
    if (state !== "player") return;
    you.push(draw());
    render();
    if (value(you) > 21) resolve("bust");
  }

  function stand() {
    if (state !== "player") return;
    state = "dealer";
    revealHouse = true;
    while (value(house) < 17) house.push(draw());
    render();
    const mine = value(you);
    const theirs = value(house);
    if (theirs > 21) resolve("dealerBust");
    else if (mine > theirs) resolve("win");
    else if (mine === theirs) resolve("push");
    else resolve("lose");
  }

  hitBtn.addEventListener("click", hit);
  standBtn.addEventListener("click", stand);
  dealBtn.addEventListener("click", () => {
    overlay.hide();
    dealRound();
  });

  deck = freshDeck();
  state = "idle";
  render();
  overlay.show({
    titleText: "Twenty-One",
    copyText: "Beat the dealer to 21 without busting. Dealer stands on 17. Build the longest win streak.",
    action: "Deal a hand",
    onAction: () => {
      overlay.hide();
      dealRound();
    },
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
