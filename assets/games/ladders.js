import { makeOverlay } from "./shared.js";

const LADDERS = { 3: 22, 8: 30, 20: 41, 28: 77, 50: 91, 71: 92, 88: 99 };
const SNAKES = { 17: 4, 32: 10, 47: 26, 62: 18, 74: 53, 95: 75, 98: 79 };

const cellNumber = (row, col) => row * 10 + (row % 2 === 0 ? col + 1 : 10 - col);

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "snl";

  const bar = document.createElement("div");
  bar.className = "snl-bar";
  const rollBtn = document.createElement("button");
  rollBtn.type = "button";
  rollBtn.className = "btn btn--primary snl-roll";
  rollBtn.textContent = "Roll the die";
  const dice = document.createElement("span");
  dice.className = "snl-die";
  dice.textContent = "–";
  const stats = document.createElement("span");
  stats.className = "snl-stats";
  stats.textContent = "You 0 · House 0";
  bar.append(rollBtn, dice, stats);

  const boardEl = document.createElement("div");
  boardEl.className = "snl-board";
  boardEl.setAttribute("role", "grid");
  boardEl.setAttribute("aria-label", "Snakes and ladders board");

  const cells = [];
  for (let row = 9; row >= 0; row -= 1) {
    for (let col = 0; col < 10; col += 1) {
      const number = cellNumber(row, col);
      const cell = document.createElement("div");
      cell.className = `snl-cell${(row + col) % 2 ? " snl-cell--alt" : ""}`;
      cell.dataset.number = String(number);
      const label = document.createElement("span");
      label.className = "snl-num";
      label.textContent = String(number);
      cell.append(label);
      if (LADDERS[number]) {
        const jump = document.createElement("span");
        jump.className = "snl-jump snl-jump--up";
        jump.textContent = `↑${LADDERS[number]}`;
        cell.append(jump);
      }
      if (SNAKES[number]) {
        const jump = document.createElement("span");
        jump.className = "snl-jump snl-jump--down";
        jump.textContent = `↓${SNAKES[number]}`;
        cell.append(jump);
      }
      const tokens = document.createElement("span");
      tokens.className = "snl-tokens";
      cell.append(tokens);
      boardEl.append(cell);
      cells[number] = cell;
    }
  }

  const status = document.createElement("p");
  status.className = "snl-status";
  wrap.append(bar, boardEl, status);
  root.append(wrap);
  const overlay = makeOverlay(root);

  let you = 0;
  let house = 0;
  let turn = "R";
  let lock = false;
  let wins = 0;
  let streak = 0;
  let timer = 0;

  function jump(n) {
    if (LADDERS[n]) return { at: LADDERS[n], kind: "ladder" };
    if (SNAKES[n]) return { at: SNAKES[n], kind: "snake" };
    return { at: n, kind: null };
  }

  function paint() {
    for (let n = 1; n <= 100; n += 1) {
      const tokens = cells[n].querySelector(".snl-tokens");
      tokens.innerHTML = "";
      if (you === n) {
        const dot = document.createElement("span");
        dot.className = "snl-token snl-token--you";
        tokens.append(dot);
      }
      if (house === n) {
        const dot = document.createElement("span");
        dot.className = "snl-token snl-token--house";
        tokens.append(dot);
      }
    }
    stats.textContent = `You ${you} · House ${house}`;
    rollBtn.disabled = lock || turn !== "R";
    api.setScore(you);
  }

  function finish(winner) {
    lock = true;
    paint();
    if (winner === "R") {
      wins += 1;
      streak += 1;
      api.submit(streak);
      overlay.show({
        titleText: "Hundred first",
        copyText: `You reached the last square. Streak: ${streak}.`,
        action: "Climb again",
        onAction: reset,
      });
      return;
    }
    streak = 0;
    overlay.show({
      titleText: "House wins",
      copyText: "The house landed on a hundred before you did. Streak reset.",
      action: "Try again",
      onAction: reset,
    });
  }

  function resolve(who) {
    const from = who === "R" ? you : house;
    const rolled = rollBtn.dataset.roll ? Number(rollBtn.dataset.roll) : 0;
    const target = from + rolled;
    if (target > 100) {
      status.textContent = `${who === "R" ? "You" : "The house"} rolled ${rolled} and overshot — no move.`;
      return from;
    }
    const landing = jump(target);
    const at = landing.at;
    if (who === "R") you = at;
    else house = at;
    if (landing.kind === "ladder") status.textContent = `Ladder at ${target} — straight up to ${at}.`;
    else if (landing.kind === "snake") status.textContent = `Snake at ${target} — down to ${at}.`;
    else status.textContent = `${who === "R" ? "You" : "The house"} moved to ${at}.`;
    paint();
    if (at === 100) {
      finish(who);
      return null;
    }
    return at;
  }

  function rollFor(who) {
    const rolled = 1 + Math.floor(Math.random() * 6);
    rollBtn.dataset.roll = String(rolled);
    dice.textContent = String(rolled);
    dice.classList.add("is-rolling");
    setTimeout(() => dice.classList.remove("is-rolling"), 260);
    return resolve(who);
  }

  function houseTurn() {
    if (lock) return;
    rollFor("B");
    if (house === 100) return;
    turn = "R";
    lock = false;
    paint();
  }

  function playerRoll() {
    if (lock || turn !== "R") return;
    lock = true;
    paint();
    const at = rollFor("R");
    if (at === null) return;
    turn = "B";
    timer = setTimeout(() => {
      lock = false;
      houseTurn();
    }, 620);
  }

  function reset() {
    clearTimeout(timer);
    you = 0;
    house = 0;
    turn = "R";
    lock = false;
    rollBtn.dataset.roll = "0";
    dice.textContent = "–";
    overlay.hide();
    paint();
    status.textContent = "You start on square zero. Roll a six and climb.";
  }

  rollBtn.addEventListener("click", playerRoll);

  reset();
  overlay.show({
    titleText: "Snakes and Ladders",
    copyText:
      "A hundred squares, seven ladders and seven snakes. Roll the die, climb or slide, and be first to land exactly on a hundred. Overshooting means you stay put.",
    action: "Roll first",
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
