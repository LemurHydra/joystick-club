import { makeOverlay } from "./shared.js";

const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

const isRed = (card) => card.suit === 1 || card.suit === 2;
const stackable = (card, top) => !!top && top.rank === card.rank + 1 && isRed(card) !== isRed(top);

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

function cloneState(state) {
  return {
    cols: state.cols.map((col) => col.slice()),
    cells: state.cells.slice(),
    found: state.found.slice(),
  };
}

function stateKey(state) {
  return `${state.cols
    .map((col) => col.map((card) => card.rank * 4 + card.suit).join("."))
    .sort()
    .join("|")}/${state.cells
    .filter(Boolean)
    .map((card) => card.rank * 4 + card.suit)
    .sort()
    .join(".")}/${state.found.join(",")}`;
}

function movesFrom(state) {
  const out = [];
  const { cols, cells, found } = state;
  const push = (mutate) => {
    const next = cloneState(state);
    mutate(next);
    out.push(next);
  };

  cols.forEach((col, index) => {
    const card = col[col.length - 1];
    if (card && found[card.suit] + 1 === card.rank) {
      push((next) => {
        next.cols[index].pop();
        next.found[card.suit] += 1;
      });
    }
  });
  cells.forEach((card, index) => {
    if (card && found[card.suit] + 1 === card.rank) {
      push((next) => {
        next.cells[index] = null;
        next.found[card.suit] += 1;
      });
    }
  });

  const cellSlot = cells.indexOf(null);
  if (cellSlot !== -1) {
    for (let i = 0; i < 8; i += 1) {
      if (!cols[i].length) continue;
      push((next) => {
        next.cells[cellSlot] = next.cols[i].pop();
      });
    }
  }

  cells.forEach((card, index) => {
    if (!card) return;
    for (let i = 0; i < 8; i += 1) {
      const top = cols[i][cols[i].length - 1];
      if (!top || stackable(card, top)) {
        push((next) => {
          next.cells[index] = null;
          next.cols[i].push(card);
        });
      }
    }
  });

  const freeCells = cells.filter((card) => !card).length;
  const maxRun = freeCells + 1;
  for (let i = 0; i < 8; i += 1) {
    const col = cols[i];
    if (!col.length) continue;
    for (let len = 1; len <= Math.min(maxRun, col.length); len += 1) {
      const start = col.length - len;
      if (len > 1 && !stackable(col[start], col[start + 1])) break;
      const run = col.slice(start);
      for (let j = 0; j < 8; j += 1) {
        if (i === j) continue;
        const top = cols[j][cols[j].length - 1];
        if (!top) {
          if (len > 1 || col.length === 1) continue;
        } else if (!stackable(run[0], top)) {
          continue;
        }
        push((next) => {
          next.cols[i] = next.cols[i].slice(0, start);
          next.cols[j].push(...run);
        });
      }
    }
  }

  return out;
}

function heapPush(heap, item) {
  heap.push(item);
  let index = heap.length - 1;
  while (index > 0) {
    const parent = (index - 1) >> 1;
    if (heap[parent].score >= heap[index].score) break;
    [heap[parent], heap[index]] = [heap[index], heap[parent]];
    index = parent;
  }
}

function heapPop(heap) {
  const top = heap[0];
  const last = heap.pop();
  if (heap.length) {
    heap[0] = last;
    let index = 0;
    for (;;) {
      const left = index * 2 + 1;
      const right = left + 1;
      let best = index;
      if (left < heap.length && heap[left].score > heap[best].score) best = left;
      if (right < heap.length && heap[right].score > heap[best].score) best = right;
      if (best === index) break;
      [heap[best], heap[index]] = [heap[index], heap[best]];
      index = best;
    }
  }
  return top;
}

function rankState(state) {
  const home = state.found[0] + state.found[1] + state.found[2] + state.found[3];
  let free = 0;
  state.cells.forEach((card) => {
    if (!card) free += 1;
  });
  let empty = 0;
  state.cols.forEach((col) => {
    if (!col.length) empty += 1;
  });
  return home * 4 + free + empty * 3;
}

/* Best-first check that a deal can be played out. Used to vet the shuffle. */
export function solvable(startCols, cap = 30000, budgetMs = 200) {
  const start = {
    cols: startCols.map((col) => col.map((card) => ({ ...card }))),
    cells: [null, null, null, null],
    found: [0, 0, 0, 0],
  };
  start.score = rankState(start);
  const seen = new Set();
  const heap = [start];
  const deadline = Date.now() + budgetMs;
  let nodes = 0;
  while (heap.length) {
    nodes += 1;
    if (nodes > cap || Date.now() > deadline) return false;
    const state = heapPop(heap);
    if (state.found[0] === 13 && state.found[1] === 13 && state.found[2] === 13 && state.found[3] === 13) return true;
    const key = stateKey(state);
    if (seen.has(key)) continue;
    seen.add(key);
    for (const next of movesFrom(state)) {
      next.score = rankState(next);
      heapPush(heap, next);
    }
  }
  return false;
}

/* Decks that the solver below proved winnable, one letter per card. */
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const DEALS = [
  "KZSxPMokYTazbDQHqyGitlpLAECnJVevNURdsjIfgFuBOXmcWwrh",
  "CqKxJuoQtjSBHwiFrynTGUamRWEDhczksNvdgMZIXpPAYleVbfOL",
  "YLXtjbxPKZFvudBamNWqyQEekprfHMiRVhoGlSwOgTIUsAzncDCJ",
  "bhAHKyFGCROWwqfVgmIuXrsNpMxYlkUTPBezdnjJtiZQocSavDLE",
  "rquNYQyvzgRXdcDskGwJToBOUaIntWhClPMESHeLFKfAVmipZxbj",
  "qHgnKfNQlYmGwPDCIeaJjtrXWxbAzRkToUMZphLOvVFsBuyciEdS",
  "FEbtvgDSYeAXRfcujkpoiVTqLrJHMnmWKhPBadNGlzIyZxOsUQCw",
  "dpYUGLJhCIycwEemMltBWfxaORVZnKiANvzPgsDqHkTuFSXobjQr",
  "FcaTsSNlAJGzouiXCteynwxhvUOgKRVpIbQEfBDrmWZdLMkqjPYH",
  "YfKJIcNLnvBzGDdrQkgqyFxSZauVeljbwERXhoWsPtOCpHiATUmM",
  "aIYLpGVSoRZWzlvFNwmgKBtdbfkneEcCqHDuQxXUPJjiOMAysThr",
  "CEBQxURuIoPVrXZgwscWjlApzYfSiHaJqGOmhbFNTeLvMykKDdtn",
  "FxaPhCkbEZRYuKMNgyrwqzJdemsOQSIiDXlHcjUVAoTWtGfBnLpv",
  "sOSwbzDNajuqKGTHQngZUAIhdEXJWRFrkYempvftMPBiyCcVxLlo",
  "xZAUhyzjJFrRwfQpGOICEHomDWTvSYecNgMnKqXVlLbiBPtsakdu",
  "ejUxJVAhWabvnOPSiLsFTDEXuYpzQHNcKyrRCwMmIGtdlgZfBkoq",
  "fTQZBNjpIUxDYkhGvAmMVsOScPWHobrdXRlFywaztCJLEeKqigun",
  "nVypKWdlSgbjfvoUwLAuCJNGhraXkMzBDYOIQqsFctmePETHxZRi",
  "zXPYkKwHQbdsFnDyEiujeUWRxGTcSMJCofLaZVmOlhrIApqNBtvg",
  "tHqxsmzvLBKNWuwgPhYRbTVeMoGFijrnfECAOcaJdQylXkpSDIZU",
  "WkdBGSZOHwsfQLRzCXVETqhYxcupogMmAiyeraFlbUjtNnDKvJIP",
  "KNTOPMcSuGiyoAxkrznDeIHtXdwpWUvhqELZabmsQFRBglVCJYfj",
  "uQdsYpDWgZnPFKrlAcSURwXoIaLJMtBVvmqzGEhkjONfTHCxibey",
  "SnQUTLkBMvqYZPoAcuaEHVjhWOxXGsgrDeKRitmlIwyNpCFzbJfd",
  "UXhplgeVsKyuzLncDQkGfxZMtWSdorbCaBYwNIiFqvETAJmOPRjH",
  "SUPixveyafCnJwqcVbXEKOklIAQHmuZGsTBWNzYojMRDdLphgrFt",
  "lNuTLtDIPioyzVHKpnRgmqJAxbvSdGsUEBOrZkWMQefFXCYhwjca",
  "LtZyYXcjpbvPliQGFmWnEsoHDSTwVzAxCJhRdeUgMKOfNBkquIar",
  "XjVuYxTDpCmrlGtQMbWUhHvdzfFiIZOsaNKAeSRoBqwkJgnyPcEL",
  "JmunCRkbDAMroTEHUjlBcXwKPhWIZdNSOsqzQeFLYpaivyftGVgx",
  "qYTwybahGJIFVUkNDRlPZpCzciudSxLmjgtQfOMnXKBervAEWHso",
  "WJcewTYBuPpAyxmDNdrGvVgMbRKnQLsqhFjEotZCfHSkXzOaIiUl",
  "KvufIUNXycrxdaDohqmjQVsMBwGOZJASpPEkRCbtWeHzigLYnTFl",
  "abtjuwhEemLJPlTrNWqIgMpkBGRXcnSvQFVYyfUHCdzxiDsAOZoK",
  "EPDROBnlGYIvHUiVeguzxXcSkpKQNWAwtrsCqModThaZjJLFymfb",
  "IhXJrjWLToRKGvzktegpywxOViFsZAQBMabHqUNcndulEfYSCDPm",
  "veEqxCdDBRtLGhNUuKASoFinWfHOJXkVgmYawpzbPrMyZQcTjlsI",
  "gOuCLByPdwqsiQacUYltXkbTSxJZjMmfnehWArIFKVoNEDpzRHvG",
  "KljwVMYInWxitrquSPXQvsANTdZRLbhoakpcmUJFzfgDeOyGECBH",
  "zloJmiwOFHkcLuMvXUIPWpCnDTrGQaYSsdZBVRAbjytxqehNfgKE",
];

let lastDeal = -1;

export function dealColumns() {
  let index = Math.floor(Math.random() * DEALS.length);
  if (DEALS.length > 1 && index === lastDeal) index = (index + 1) % DEALS.length;
  lastDeal = index;
  const encoded = DEALS[index];
  const deck = [];
  for (const letter of encoded) {
    const id = ALPHABET.indexOf(letter);
    if (id >= 0) deck.push({ rank: Math.floor(id / 4) + 1, suit: id % 4 });
  }
  const cols = Array.from({ length: 8 }, () => []);
  deck.forEach((card, index) => cols[index % 8].push(card));
  return cols;
}

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "fc";
  wrap.innerHTML = `
    <div class="fc__hud">
      <span class="fc__stat"><span>Moves</span><strong data-moves>0</strong></span>
      <span class="fc__stat"><span>Free cells</span><strong data-free>4</strong></span>
      <span class="fc__stat"><span>Home</span><strong data-home>0/52</strong></span>
    </div>
    <div class="fc__top">
      <div class="fc__cells" data-cells></div>
      <div class="fc__found" data-found></div>
    </div>
    <div class="fc__cols" data-cols></div>
    <p class="fc__hint" data-hint>Click a card, then a column, a free cell or a foundation.</p>
    <div class="fc__actions">
      <button type="button" class="btn" data-action="home">Send home</button>
      <button type="button" class="btn" data-action="undo">Undo</button>
      <button type="button" class="btn btn--primary" data-action="deal">New deal</button>
    </div>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const cellsEl = wrap.querySelector("[data-cells]");
  const foundEl = wrap.querySelector("[data-found]");
  const colsEl = wrap.querySelector("[data-cols]");
  const hintEl = wrap.querySelector("[data-hint]");
  const movesEl = wrap.querySelector("[data-moves]");
  const freeEl = wrap.querySelector("[data-free]");
  const homeEl = wrap.querySelector("[data-home]");
  const homeBtn = wrap.querySelector('[data-action="home"]');
  const undoBtn = wrap.querySelector('[data-action="undo"]');
  const dealBtn = wrap.querySelector('[data-action="deal"]');

  let cols = Array.from({ length: 8 }, () => []);
  let cells = [null, null, null, null];
  let found = [0, 0, 0, 0];
  let moves = 0;
  let selection = null;
  let history = [];
  let playing = false;

  function snapshot() {
    history.push({
      cols: cols.map((col) => col.slice()),
      cells: cells.slice(),
      found: found.slice(),
      moves,
    });
    if (history.length > 80) history.shift();
  }

  function freeSlots() {
    return cells.filter((card) => !card).length;
  }

  function canRun(col, index) {
    for (let i = index; i < col.length - 1; i += 1) {
      if (!stackable(col[i], col[i + 1])) return false;
    }
    return true;
  }

  function selectedRun() {
    if (!selection) return null;
    if (selection.type === "cell") {
      const card = cells[selection.index];
      return card ? [card] : null;
    }
    const col = cols[selection.col];
    return col.slice(selection.index);
  }

  function say(text) {
    hintEl.textContent = text;
  }

  function cardButton(card, extra, tag) {
    const el = document.createElement(tag || "button");
    if (!tag || tag === "button") el.type = "button";
    el.className = `fc-card ${extra || ""}`.trim();
    if (isRed(card)) el.classList.add("is-red");
    el.innerHTML = `<span class="fc-card__rank">${RANKS[card.rank - 1]}</span><span class="fc-card__suit">${SUITS[card.suit]}</span>`;
    el.setAttribute("aria-label", `${RANKS[card.rank - 1]} of ${SUITS[card.suit]}`);
    return el;
  }

  function paint() {
    cellsEl.innerHTML = "";
    cells.forEach((card, index) => {
      const slot = document.createElement("button");
      slot.type = "button";
      slot.className = "fc-cell";
      slot.dataset.cell = String(index);
      if (!card) {
        slot.classList.add("is-empty");
        slot.textContent = "free";
      } else {
        slot.append(cardButton(card, "fc-card--small", "div"));
        if (selection && selection.type === "cell" && selection.index === index) slot.classList.add("is-selected");
      }
      slot.setAttribute("aria-label", card ? `Free cell with ${RANKS[card.rank - 1]}` : "Empty free cell");
      cellsEl.append(slot);
    });

    foundEl.innerHTML = "";
    for (let suit = 0; suit < 4; suit += 1) {
      const slot = document.createElement("button");
      slot.type = "button";
      slot.className = "fc-found";
      slot.dataset.suit = String(suit);
      if (found[suit]) {
        slot.append(cardButton({ rank: found[suit], suit }, "fc-card--small", "div"));
      } else {
        slot.textContent = SUITS[suit];
        slot.classList.add("is-empty");
      }
      slot.setAttribute("aria-label", `Foundation ${SUITS[suit]}, ${found[suit]} of 13`);
      foundEl.append(slot);
    }

    colsEl.innerHTML = "";
    cols.forEach((col, colIndex) => {
      const column = document.createElement("div");
      column.className = "fc-col";
      column.dataset.col = String(colIndex);
      if (!col.length) column.classList.add("is-empty");
      col.forEach((card, cardIndex) => {
        const button = cardButton(card);
        button.dataset.col = String(colIndex);
        button.dataset.index = String(cardIndex);
        if (selection && selection.type === "col" && selection.col === colIndex && cardIndex >= selection.index) {
          button.classList.add("is-selected");
        }
        column.append(button);
      });
      colsEl.append(column);
    });

    const home = found.reduce((sum, value) => sum + value, 0);
    movesEl.textContent = String(moves);
    freeEl.textContent = String(freeSlots());
    homeEl.textContent = `${home}/52`;
    homeBtn.disabled = !playing;
    undoBtn.disabled = !playing || !history.length;
    api.setScore(moves);
  }

  function checkWin() {
    if (!found.every((value) => value === 13)) return false;
    playing = false;
    selection = null;
    paint();
    api.submit(moves);
    overlay.show({
      titleText: "All four suits home",
      copyText: `Fifty-two cards up in ${moves} moves. Fewer moves is the score.`,
      action: "New deal",
      onAction: start,
    });
    return true;
  }

  function moveToFoundation(suit) {
    const run = selectedRun();
    if (!run) return;
    const card = run[run.length - 1];
    if (found[suit] + 1 !== card.rank || card.suit !== suit) {
      say(`${RANKS[card.rank - 1]}${SUITS[card.suit]} does not go on that foundation.`);
      return;
    }
    snapshot();
    if (selection.type === "cell") cells[selection.index] = null;
    else cols[selection.col].pop();
    found[suit] += 1;
    moves += 1;
    selection = null;
    say("Home.");
    paint();
    checkWin();
  }

  function moveToCell(index) {
    const run = selectedRun();
    if (!run) return;
    if (cells[index]) {
      say("That free cell is taken.");
      return;
    }
    if (run.length > 1) {
      say("A free cell takes one card.");
      return;
    }
    if (selection.type === "cell") {
      selection = null;
      say("That card already has a free cell.");
      paint();
      return;
    }
    snapshot();
    const card = cols[selection.col].pop();
    cells[index] = card;
    moves += 1;
    selection = null;
    say("Parked in a free cell.");
    paint();
  }

  function moveToColumn(target) {
    const run = selectedRun();
    if (!run) return;
    if (selection.type === "col" && selection.col === target) {
      selection = null;
      paint();
      return;
    }
    const targetCol = cols[target];
    const top = targetCol[targetCol.length - 1];
    if (top && !stackable(run[0], top)) {
      say(`Put ${RANKS[run[0].rank - 1]} on ${RANKS[top.rank - 1]}${SUITS[top.suit]}, or on an empty column.`);
      return;
    }
    if (run.length > freeSlots() + 1) {
      say(`Only ${freeSlots() + 1} cards can move at once.`);
      return;
    }
    snapshot();
    if (selection.type === "cell") cells[selection.index] = null;
    else cols[selection.col].splice(selection.index);
    targetCol.push(...run);
    moves += 1;
    selection = null;
    say("Moved.");
    paint();
    checkWin();
  }

  function clickCard(colIndex, cardIndex) {
    if (!playing) return;
    if (selection) {
      if (selection.type === "col" && selection.col === colIndex && selection.index === cardIndex) {
        selection = null;
        paint();
        return;
      }
      moveToColumn(colIndex);
      return;
    }
    if (!canRun(cols[colIndex], cardIndex)) {
      say("That is not a descending run of alternating colours.");
      return;
    }
    selection = { type: "col", col: colIndex, index: cardIndex };
    say("Now pick where it goes.");
    paint();
  }

  function sendHome() {
    if (!playing) return;
    let moved = 0;
    let progress = true;
    snapshot();
    while (progress) {
      progress = false;
      for (let i = 0; i < 8; i += 1) {
        const col = cols[i];
        const card = col[col.length - 1];
        if (card && found[card.suit] + 1 === card.rank) {
          cols[i].pop();
          found[card.suit] += 1;
          moved += 1;
          progress = true;
        }
      }
      cells.forEach((card, index) => {
        if (card && found[card.suit] + 1 === card.rank) {
          cells[index] = null;
          found[card.suit] += 1;
          moved += 1;
          progress = true;
        }
      });
    }
    if (!moved) {
      history.pop();
      say("Nothing is ready to go home.");
      return;
    }
    moves += moved;
    selection = null;
    say(`${moved} card${moved === 1 ? "" : "s"} sent home.`);
    paint();
    checkWin();
  }

  function undo() {
    const previous = history.pop();
    if (!previous) return;
    cols = previous.cols;
    cells = previous.cells;
    found = previous.found;
    moves = previous.moves;
    selection = null;
    say("Move taken back.");
    paint();
  }

  function start() {
    const dealt = dealColumns();
    cols = dealt.map((col) => col.slice());
    cells = [null, null, null, null];
    found = [0, 0, 0, 0];
    moves = 0;
    selection = null;
    history = [];
    playing = true;
    api.setScore(0);
    overlay.hide();
    say("Click a card, then a column, a free cell or a foundation.");
    paint();
  }

  colsEl.addEventListener("click", (event) => {
    const card = event.target.closest(".fc-card");
    if (!card || card.dataset.col === undefined) {
      const column = event.target.closest(".fc-col");
      if (column && selection) moveToColumn(Number(column.dataset.col));
      return;
    }
    clickCard(Number(card.dataset.col), Number(card.dataset.index));
  });

  cellsEl.addEventListener("click", (event) => {
    const slot = event.target.closest(".fc-cell");
    if (!slot) return;
    const index = Number(slot.dataset.cell);
    if (selection) {
      moveToCell(index);
      return;
    }
    if (!cells[index]) return;
    selection = { type: "cell", index };
    say("Now pick where it goes.");
    paint();
  });

  foundEl.addEventListener("click", (event) => {
    const slot = event.target.closest(".fc-found");
    if (!slot) return;
    if (selection) moveToFoundation(Number(slot.dataset.suit));
  });

  homeBtn.addEventListener("click", sendHome);
  undoBtn.addEventListener("click", undo);
  dealBtn.addEventListener("click", start);

  paint();
  overlay.show({
    titleText: "FreeCell",
    copyText:
      "Every card is face up. Build each column down in alternating colours, park cards in the four free cells, and send aces upward. Shift a run of up to five cards, and don't be shy with undo.",
    action: "Deal the cards",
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
