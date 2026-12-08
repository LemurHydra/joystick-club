import { makeOverlay } from "./shared.js";

const PITS = 6;
const SEEDS = 4;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "mnk";
  root.append(wrap);

  const status = document.createElement("p");
  status.className = "mnk-status";
  wrap.append(status);

  const boardEl = document.createElement("div");
  boardEl.className = "mnk-board";
  wrap.append(boardEl);

  const houseRow = document.createElement("div");
  houseRow.className = "mnk-row";
  const playerRow = document.createElement("div");
  playerRow.className = "mnk-row";
  const stores = document.createElement("div");
  stores.className = "mnk-stores";

  const housePits = [];
  for (let i = 12; i >= 7; i -= 1) {
    const pit = document.createElement("button");
    pit.type = "button";
    pit.className = "mnk-pit";
    pit.dataset.pit = String(i);
    pit.setAttribute("aria-label", `House pit ${13 - i}`);
    houseRow.append(pit);
    housePits.push(pit);
  }
  const playerPits = [];
  for (let i = 0; i < PITS; i += 1) {
    const pit = document.createElement("button");
    pit.type = "button";
    pit.className = "mnk-pit";
    pit.dataset.pit = String(i);
    pit.setAttribute("aria-label", `Your pit ${i + 1}`);
    playerRow.append(pit);
    playerPits.push(pit);
  }
  const houseStore = document.createElement("div");
  houseStore.className = "mnk-store mnk-store--house";
  const playerStore = document.createElement("div");
  playerStore.className = "mnk-store mnk-store--player";
  stores.append(houseStore, playerStore);

  boardEl.append(houseRow, stores, playerRow);
  const overlay = makeOverlay(root);

  let board = [];
  let myTurn = true;
  let playing = false;
  let wins = 0;
  let streak = 0;
  let timer = 0;

  function newBoard() {
    board = new Array(14).fill(SEEDS);
    board[6] = 0;
    board[13] = 0;
  }

  function sow(index, house) {
    let seeds = board[index];
    board[index] = 0;
    let at = index;
    const mine = house ? 13 : 6;
    const theirs = house ? 6 : 13;
    while (seeds > 0) {
      at = (at + 1) % 14;
      if (at === theirs) continue;
      board[at] += 1;
      seeds -= 1;
    }
    let extra = false;
    if (at === mine) extra = true;
    else if (board[at] === 1 && !house && at < 6) {
      const opposite = 12 - at;
      if (board[opposite] > 0) {
        board[6] += board[opposite] + 1;
        board[opposite] = 0;
        board[at] = 0;
      }
    } else if (board[at] === 1 && house && at > 6 && at < 13) {
      const opposite = 12 - at;
      if (board[opposite] > 0) {
        board[13] += board[opposite] + 1;
        board[opposite] = 0;
        board[at] = 0;
      }
    }
    return extra;
  }

  function sideDone(house) {
    const range = house ? [7, 13] : [0, 6];
    for (let i = range[0]; i < range[1]; i += 1) if (board[i] > 0) return false;
    return true;
  }

  function harvest() {
    for (let i = 0; i < 6; i += 1) board[6] += board[i];
    for (let i = 7; i < 13; i += 1) board[13] += board[i];
    for (let i = 0; i < 6; i += 1) board[i] = 0;
    for (let i = 7; i < 13; i += 1) board[i] = 0;
  }

  function houseChoice() {
    let best = -Infinity;
    let pick = 7;
    for (let i = 7; i < 13; i += 1) {
      if (!board[i]) continue;
      const preview = board.slice();
      const saved = board;
      board = preview;
      sow(i, true);
      const score = board[13] * 2 - board[6] + (sideDone(false) ? 100 : 0);
      board = saved;
      if (score > best) {
        best = score;
        pick = i;
      }
    }
    return pick;
  }

  function paint() {
    const houseTotal = board.slice(7, 13).reduce((sum, n) => sum + n, 0);
    const playerTotal = board.slice(0, 6).reduce((sum, n) => sum + n, 0);
    housePits.forEach((pit) => {
      const i = Number(pit.dataset.pit);
      pit.textContent = String(board[i]);
      pit.disabled = true;
    });
    playerPits.forEach((pit) => {
      const i = Number(pit.dataset.pit);
      pit.textContent = String(board[i]);
      pit.disabled = !playing || !myTurn || board[i] === 0;
    });
    houseStore.textContent = `House ${board[13]}`;
    playerStore.textContent = `You ${board[6]}`;
    status.textContent = playing
      ? myTurn
        ? `Your move · ${playerTotal} seeds in your pits`
        : `House thinking · ${houseTotal} seeds left`
      : "Press start";
    api.setScore(board[6]);
  }

  function finish() {
    harvest();
    playing = false;
    paint();
    if (board[6] > board[13]) {
      wins += 1;
      streak += 1;
      api.setScore(wins);
      api.submit(streak);
      overlay.show({
        titleText: "Store filled",
        copyText: `${board[6]} seeds to ${board[13]}. Streak: ${streak}.`,
        action: "Play again",
        onAction: reset,
      });
    } else if (board[13] > board[6]) {
      streak = 0;
      overlay.show({
        titleText: "House wins",
        copyText: `${board[13]} seeds to ${board[6]}. Streak reset.`,
        action: "Try again",
        onAction: reset,
      });
    } else {
      overlay.show({
        titleText: "All square",
        copyText: `${board[6]} seeds each.`,
        action: "Play again",
        onAction: reset,
      });
    }
  }

  function checkEnd() {
    if (sideDone(false) || sideDone(true)) {
      finish();
      return true;
    }
    return false;
  }

  function afterMove(extra, house) {
    if (checkEnd()) return;
    if (extra) {
      paint();
      if (house) timer = setTimeout(houseTurn, 460);
      else myTurn = true;
      return;
    }
    if (house) {
      myTurn = true;
      paint();
    } else {
      myTurn = false;
      paint();
      timer = setTimeout(houseTurn, 520);
    }
  }

  function houseTurn() {
    if (!playing) return;
    if (sideDone(true)) {
      finish();
      return;
    }
    let extra = sow(houseChoice(), true);
    while (extra) {
      paint();
      if (checkEnd()) return;
      if (sideDone(true)) {
        finish();
        return;
      }
      extra = sow(houseChoice(), true);
    }
    afterMove(false, true);
  }

  function play(index) {
    if (!playing || !myTurn || !board[index]) return;
    const extra = sow(index, false);
    if (checkEnd()) return;
    if (extra) {
      myTurn = true;
      paint();
      return;
    }
    myTurn = false;
    paint();
    timer = setTimeout(houseTurn, 520);
  }

  function reset() {
    clearTimeout(timer);
    newBoard();
    myTurn = true;
    playing = true;
    overlay.hide();
    paint();
  }

  boardEl.addEventListener("click", (event) => {
    const pit = event.target.closest(".mnk-pit");
    if (!pit) return;
    const index = Number(pit.dataset.pit);
    if (index < 6) play(index);
  });

  newBoard();
  paint();
  overlay.show({
    titleText: "Kalah",
    copyText: "Sow seeds anticlockwise from one of your six pits. Land the last seed in your store for a free turn. Land in an empty pit to capture the opposite seeds.",
    action: "Sow the first seed",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      clearTimeout(timer);
      root.innerHTML = "";
    },
  };
}
