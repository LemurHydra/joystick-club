import { makeOverlay } from "./shared.js";

const SUITS = [
  { symbol: "♠", red: false },
  { symbol: "♥", red: true },
  { symbol: "♦", red: true },
  { symbol: "♣", red: false },
];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

function freshDeck() {
  const cards = [];
  for (let suit = 0; suit < 4; suit += 1) {
    for (let rank = 1; rank <= 13; rank += 1) {
      cards.push({ rank, suit, red: SUITS[suit].red, up: false });
    }
  }
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "sol";
  wrap.innerHTML = `
    <div class="sol__top">
      <button type="button" class="sol-stock" aria-label="Stock, click to draw"></button>
      <div class="sol-waste" aria-label="Waste pile"></div>
      <div class="sol__spacer"></div>
      <div class="sol__foundations">
        ${SUITS.map(
          (suit, index) =>
            `<button type="button" class="sol-foundation" data-suit="${index}" aria-label="Foundation ${suit.symbol}">${suit.symbol}</button>`
        ).join("")}
      </div>
    </div>
    <div class="sol__tableau">
      ${Array.from({ length: 7 }, (_, col) => `<div class="sol-col" data-col="${col}"></div>`).join("")}
    </div>
    <p class="sol__status" aria-live="polite">Moves 0 · 0:00</p>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const stockEl = wrap.querySelector(".sol-stock");
  const wasteEl = wrap.querySelector(".sol-waste");
  const foundationEls = [...wrap.querySelectorAll(".sol-foundation")];
  const colEls = [...wrap.querySelectorAll(".sol-col")];
  const statusEl = wrap.querySelector(".sol__status");

  let tableau = [[], [], [], [], [], [], []];
  let foundations = [[], [], [], []];
  let stock = [];
  let waste = [];
  let moves = 0;
  let seconds = 0;
  let selection = null;
  let won = false;
  let timer = 0;

  function cardNode(card, faceUp) {
    const el = document.createElement("div");
    el.className = "sol-card";
    if (!faceUp) {
      el.classList.add("is-down");
      el.setAttribute("aria-label", "Face down card");
      return el;
    }
    if (card.red) el.classList.add("is-red");
    el.innerHTML = `<span class="sol-card__rank">${RANKS[card.rank - 1]}</span><span class="sol-card__suit">${SUITS[card.suit].symbol}</span>`;
    el.setAttribute("aria-label", `${RANKS[card.rank - 1]} of ${SUITS[card.suit].symbol}`);
    return el;
  }

  function clock() {
    const minutes = Math.floor(seconds / 60);
    const rest = String(seconds % 60).padStart(2, "0");
    return `${minutes}:${rest}`;
  }

  function paint() {
    colEls.forEach((colEl, col) => {
      colEl.innerHTML = "";
      tableau[col].forEach((card, index) => {
        const node = cardNode(card, card.up);
        node.dataset.col = String(col);
        node.dataset.index = String(index);
        if (selection && selection.from === "tableau" && selection.col === col && selection.index === index) {
          node.classList.add("is-selected");
        }
        colEl.append(node);
      });
    });

    wasteEl.innerHTML = "";
    if (waste.length) {
      const node = cardNode(waste[waste.length - 1], true);
      if (selection && selection.from === "waste") node.classList.add("is-selected");
      wasteEl.append(node);
    }

    stockEl.classList.toggle("is-empty", stock.length === 0);
    stockEl.dataset.count = String(stock.length);
    stockEl.setAttribute("aria-label", stock.length ? `Stock, ${stock.length} cards left` : "Stock empty, click to recycle");

    foundationEls.forEach((button, suit) => {
      const pile = foundations[suit];
      button.innerHTML = "";
      if (pile.length) button.append(cardNode(pile[pile.length - 1], true));
      else button.textContent = SUITS[suit].symbol;
    });

    statusEl.textContent = `Moves ${moves} · ${clock()}`;
    api.setScore(moves);
  }

  function selectedCard() {
    if (!selection) return null;
    if (selection.from === "waste") return waste[waste.length - 1] || null;
    return tableau[selection.col][selection.index] || null;
  }

  function removeSelected() {
    if (selection.from === "waste") return waste.pop();
    return tableau[selection.col].pop();
  }

  function fitsTableau(card, col) {
    const pile = tableau[col];
    if (!pile.length) return card.rank === 13;
    const top = pile[pile.length - 1];
    return top.up && top.red !== card.red && top.rank === card.rank + 1;
  }

  function fitsFoundation(card, suit) {
    if (card.suit !== suit) return false;
    const pile = foundations[suit];
    return pile.length ? pile[pile.length - 1].rank + 1 === card.rank : card.rank === 1;
  }

  function finishMove(fromCol) {
    if (fromCol !== null) {
      const pile = tableau[fromCol];
      if (pile.length && !pile[pile.length - 1].up) pile[pile.length - 1].up = true;
    }
    moves += 1;
    selection = null;
    paint();
    checkWin();
  }

  function toTableau(col) {
    const card = selectedCard();
    if (!card || !fitsTableau(card, col)) return;
    const fromCol = selection.from === "tableau" ? selection.col : null;
    if (fromCol === col) {
      selection = null;
      paint();
      return;
    }
    removeSelected();
    tableau[col].push(card);
    finishMove(fromCol);
  }

  function toFoundation(suit) {
    const card = selectedCard();
    if (!card || !fitsFoundation(card, suit)) return;
    const fromCol = selection.from === "tableau" ? selection.col : null;
    removeSelected();
    foundations[suit].push(card);
    finishMove(fromCol);
  }

  function checkWin() {
    const total = foundations.reduce((sum, pile) => sum + pile.length, 0);
    if (total !== 52 || won) return;
    won = true;
    clearInterval(timer);
    api.submit(moves);
    overlay.show({
      titleText: "Deck cleared",
      copyText: `All fifty-two home in ${moves} moves and ${clock()}. Fewer moves is the score.`,
      action: "New deal",
      onAction: deal,
    });
  }

  function drawStock() {
    if (won) return;
    selection = null;
    if (!stock.length) {
      stock = waste.reverse().map((card) => ({ ...card, up: false }));
      waste = [];
    } else {
      const card = stock.pop();
      card.up = true;
      waste.push(card);
    }
    paint();
  }

  function deal() {
    clearInterval(timer);
    const deck = freshDeck();
    tableau = [[], [], [], [], [], [], []];
    foundations = [[], [], [], []];
    waste = [];
    moves = 0;
    seconds = 0;
    selection = null;
    won = false;
    for (let col = 0; col < 7; col += 1) {
      for (let i = 0; i <= col; i += 1) {
        const card = deck.pop();
        card.up = i === col;
        tableau[col].push(card);
      }
    }
    stock = deck;
    overlay.hide();
    paint();
    timer = setInterval(() => {
      if (won) return;
      seconds += 1;
      statusEl.textContent = `Moves ${moves} · ${clock()}`;
    }, 1000);
  }

  wrap.addEventListener("click", (event) => {
    if (won) return;
    if (event.target.closest(".sol-stock")) {
      drawStock();
      return;
    }

    const foundation = event.target.closest(".sol-foundation");
    if (foundation) {
      toFoundation(Number(foundation.dataset.suit));
      return;
    }

    if (event.target.closest(".sol-waste")) {
      if (!waste.length) return;
      selection = selection && selection.from === "waste" ? null : { from: "waste" };
      paint();
      return;
    }

    const cardEl = event.target.closest(".sol-card");
    if (cardEl && cardEl.dataset.col !== undefined) {
      const col = Number(cardEl.dataset.col);
      const index = Number(cardEl.dataset.index);
      if (selection) {
        if (selection.from === "tableau" && selection.col === col && selection.index === index) {
          selection = null;
          paint();
          return;
        }
        toTableau(col);
        return;
      }
      const card = tableau[col][index];
      if (!card.up || index !== tableau[col].length - 1) return;
      selection = { from: "tableau", col, index };
      paint();
      return;
    }

    const emptyCol = event.target.closest(".sol-col");
    if (emptyCol && selection) toTableau(Number(emptyCol.dataset.col));
  });

  paint();
  overlay.show({
    titleText: "Klondike",
    copyText: "Build the four suits from ace to king. Click a card to lift it, then click where it goes. Click the deck to draw one.",
    action: "Deal the cards",
    onAction: deal,
  });

  return {
    restart() {
      deal();
    },
    destroy() {
      clearInterval(timer);
      root.innerHTML = "";
    },
  };
}
