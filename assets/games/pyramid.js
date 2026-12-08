import { makeOverlay } from "./shared.js";

const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const ROWS = 7;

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
  wrap.className = "pyr";
  wrap.innerHTML = `
    <div class="pyr__hud">
      <span class="pyr__stat"><span>Cleared</span><strong data-cleared>0</strong></span>
      <span class="pyr__stat"><span>Stock</span><strong data-stock>24</strong></span>
      <span class="pyr__stat"><span>Pyramid</span><strong data-left>28</strong></span>
    </div>
    <div class="pyr__board" data-board></div>
    <div class="pyr__tray">
      <button type="button" class="pyr-stock" data-draw aria-label="Draw the next stock card"></button>
      <div class="pyr__waste" data-waste></div>
      <p class="pyr__hint" data-hint>Pairs add to thirteen. Kings go alone.</p>
    </div>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const board = wrap.querySelector("[data-board]");
  const drawBtn = wrap.querySelector("[data-draw]");
  const wasteEl = wrap.querySelector("[data-waste]");
  const hintEl = wrap.querySelector("[data-hint]");
  const clearedEl = wrap.querySelector("[data-cleared]");
  const stockEl = wrap.querySelector("[data-stock]");
  const leftEl = wrap.querySelector("[data-left]");

  let nodes = [];
  let stock = [];
  let waste = null;
  let selection = null;
  let cleared = 0;
  let playing = false;

  function makeNodes(deck) {
    const list = [];
    let index = 0;
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c <= r; c += 1) {
        list.push({ r, c, card: deck[index], removed: false });
        index += 1;
      }
    }
    return list;
  }

  function isOpen(node) {
    if (node.removed) return false;
    if (node.r === ROWS - 1) return true;
    return nodes
      .filter((other) => other.r === node.r + 1 && (other.c === node.c || other.c === node.c + 1))
      .every((other) => other.removed);
  }

  function remaining() {
    return nodes.filter((node) => !node.removed).length;
  }

  function hasMove() {
    const open = nodes.filter((node) => isOpen(node)).map((node) => node.card);
    if (open.some((card) => card.rank === 13)) return true;
    if (waste && waste.rank === 13) return true;
    const pool = waste ? [...open, waste] : open;
    for (let i = 0; i < pool.length; i += 1) {
      for (let j = i + 1; j < pool.length; j += 1) {
        if (pool[i].rank + pool[j].rank === 13) return true;
      }
    }
    return false;
  }

  function cardNode(card, extra) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = `pyr-card ${extra || ""}`.trim();
    if (card.suit === 1 || card.suit === 2) el.classList.add("is-red");
    el.innerHTML = `<span class="pyr-card__rank">${RANKS[card.rank - 1]}</span><span class="pyr-card__suit">${SUITS[card.suit]}</span>`;
    el.setAttribute("aria-label", `${RANKS[card.rank - 1]} of ${SUITS[card.suit]}`);
    return el;
  }

  function paint() {
    board.innerHTML = "";
    for (let r = 0; r < ROWS; r += 1) {
      const row = document.createElement("div");
      row.className = "pyr-row";
      for (let c = 0; c <= r; c += 1) {
        const node = nodes.find((entry) => entry.r === r && entry.c === c);
        if (!node || node.removed) {
          const gap = document.createElement("span");
          gap.className = "pyr-gap";
          row.append(gap);
          continue;
        }
        const open = isOpen(node);
        const card = cardNode(node.card, open ? "is-open" : "is-blocked");
        card.dataset.r = String(r);
        card.dataset.c = String(c);
        if (selection && selection.node === node) card.classList.add("is-selected");
        if (!open) card.disabled = false;
        row.append(card);
      }
      board.append(row);
    }

    wasteEl.innerHTML = "";
    if (waste) {
      const card = cardNode(waste, "is-open pyr-card--waste");
      if (selection && selection.waste) card.classList.add("is-selected");
      wasteEl.append(card);
    }

    drawBtn.classList.toggle("is-empty", stock.length === 0);
    drawBtn.disabled = !playing || stock.length === 0;
    drawBtn.setAttribute("aria-label", stock.length ? `Draw a card, ${stock.length} left` : "Stock empty");
    clearedEl.textContent = String(cleared);
    stockEl.textContent = String(stock.length);
    leftEl.textContent = String(remaining());
    api.setScore(cleared);
  }

  function finish(title, copy) {
    playing = false;
    selection = null;
    paint();
    api.submit(cleared);
    overlay.show({ titleText: title, copyText: copy, action: "New pyramid", onAction: start });
  }

  function checkEnd() {
    if (remaining() === 0) {
      finish("Pyramid cleared", `All twenty-eight cards gone. ${cleared} cleared from the stock too.`);
      return true;
    }
    if (!stock.length && !hasMove()) {
      finish("No moves left", `${cleared} cards cleared before the table locked up.`);
      return true;
    }
    return false;
  }

  function clearCards(list, useWaste) {
    list.forEach((node) => {
      node.removed = true;
    });
    cleared += list.length + (useWaste ? 1 : 0);
    if (useWaste) waste = null;
    selection = null;
    hintEl.textContent = list.length === 2 ? "Pair cleared." : "King cleared.";
    paint();
    checkEnd();
  }

  function clickNode(node) {
    if (!playing) return;
    if (!isOpen(node)) {
      hintEl.textContent = "That card is still covered.";
      return;
    }
    if (node.card.rank === 13) {
      clearCards([node], false);
      return;
    }
    if (selection && selection.node === node) {
      selection = null;
      paint();
      return;
    }
    if (!selection) {
      selection = { node };
      hintEl.textContent = "Pick a card worth thirteen minus that one.";
      paint();
      return;
    }
    const other = selection.waste ? waste : selection.node.card;
    if (other && other.rank + node.card.rank === 13) {
      if (selection.waste) {
        clearCards([node], true);
      } else {
        clearCards([selection.node, node], false);
      }
      return;
    }
    selection = { node };
    hintEl.textContent = "Those two do not add to thirteen.";
    paint();
  }

  function clickWaste() {
    if (!playing || !waste) return;
    if (waste.rank === 13) {
      clearCards([], true);
      return;
    }
    if (selection && selection.waste) {
      selection = null;
      paint();
      return;
    }
    selection = { waste: true };
    hintEl.textContent = "Pick a pyramid card worth thirteen minus that one.";
    paint();
  }

  function draw() {
    if (!playing || !stock.length) return;
    waste = stock.pop();
    selection = null;
    hintEl.textContent = stock.length ? `${stock.length} cards left in the stock.` : "Stock empty.";
    paint();
    checkEnd();
  }

  function start() {
    const deck = freshDeck();
    nodes = makeNodes(deck.slice(0, 28));
    stock = deck.slice(28);
    waste = null;
    selection = null;
    cleared = 0;
    playing = true;
    api.setScore(0);
    overlay.hide();
    hintEl.textContent = "Pairs add to thirteen. Kings go alone.";
    paint();
  }

  board.addEventListener("click", (event) => {
    const card = event.target.closest(".pyr-card");
    if (!card || card.dataset.r === undefined) return;
    const node = nodes.find((entry) => entry.r === Number(card.dataset.r) && entry.c === Number(card.dataset.c));
    if (node) clickNode(node);
  });

  wasteEl.addEventListener("click", clickWaste);
  drawBtn.addEventListener("click", draw);

  paint();
  overlay.show({
    titleText: "Pyramid",
    copyText:
      "Twenty-eight cards in seven rows. Clear pairs that add to thirteen — aces are one, jacks eleven, queens twelve. A king goes on its own. Only uncovered cards count, and the stock gives one card at a time.",
    action: "Lay the pyramid",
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
