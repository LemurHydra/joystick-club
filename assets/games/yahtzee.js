import { makeOverlay } from "./shared.js";

const CATEGORIES = [
  { key: "ones", label: "Ones" },
  { key: "twos", label: "Twos" },
  { key: "threes", label: "Threes" },
  { key: "fours", label: "Fours" },
  { key: "fives", label: "Fives" },
  { key: "sixes", label: "Sixes" },
  { key: "three", label: "Three of a kind" },
  { key: "four", label: "Four of a kind" },
  { key: "full", label: "Full house" },
  { key: "small", label: "Small straight" },
  { key: "large", label: "Large straight" },
  { key: "five", label: "Five of a kind" },
  { key: "chance", label: "Chance" },
];

const FACE = { ones: 1, twos: 2, threes: 3, fours: 4, fives: 5, sixes: 6 };

function scoreFor(key, dice) {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  dice.forEach((value) => {
    counts[value] += 1;
  });
  const sum = dice.reduce((total, value) => total + value, 0);
  if (FACE[key]) return counts[FACE[key]] * FACE[key];
  const best = Math.max(...counts.slice(1));
  const used = counts.slice(1).filter((count) => count > 0).length;
  const straight = (need) => {
    let run = 0;
    for (let face = 1; face <= 6; face += 1) {
      if (counts[face]) {
        run += 1;
        if (run >= need) return true;
      } else {
        run = 0;
      }
    }
    return false;
  };
  if (key === "three") return best >= 3 ? sum : 0;
  if (key === "four") return best >= 4 ? sum : 0;
  if (key === "full") return best === 3 && used === 2 ? 25 : 0;
  if (key === "small") return straight(4) ? 30 : 0;
  if (key === "large") return straight(5) ? 40 : 0;
  if (key === "five") return best === 5 ? 50 : 0;
  if (key === "chance") return sum;
  return 0;
}

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "yz";
  wrap.innerHTML = `
    <div class="yz__hud">
      <span class="yz__stat"><span>Round</span><strong data-round>1</strong></span>
      <span class="yz__stat"><span>Rolls left</span><strong data-rolls>3</strong></span>
      <span class="yz__stat"><span>Total</span><strong data-total>0</strong></span>
    </div>
    <div class="yz__dice" data-dice></div>
    <p class="yz__hint" data-hint>Roll the dice to begin.</p>
    <div class="yz__actions">
      <button type="button" class="btn btn--primary" data-action="roll">Roll</button>
    </div>
    <div class="yz__card" data-card></div>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const diceEl = wrap.querySelector("[data-dice]");
  const cardEl = wrap.querySelector("[data-card]");
  const roundEl = wrap.querySelector("[data-round]");
  const rollsEl = wrap.querySelector("[data-rolls]");
  const totalEl = wrap.querySelector("[data-total]");
  const hintEl = wrap.querySelector("[data-hint]");
  const rollBtn = wrap.querySelector('[data-action="roll"]');

  let dice = [0, 0, 0, 0, 0];
  let held = [false, false, false, false, false];
  let rollsLeft = 3;
  let round = 1;
  let scores = {};
  let playing = false;
  let busy = false;

  function total() {
    return Object.values(scores).reduce((sum, value) => sum + value, 0);
  }

  function paintDice() {
    diceEl.innerHTML = "";
    dice.forEach((value, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "yz-die";
      button.dataset.index = String(index);
      if (held[index]) button.classList.add("is-held");
      if (!value) {
        button.classList.add("is-blank");
        button.textContent = "·";
        button.setAttribute("aria-label", `Die ${index + 1}, not rolled`);
      } else {
        button.innerHTML = `<span>${"⚀⚁⚂⚃⚄⚅"[value - 1]}</span><strong>${value}</strong>`;
        button.setAttribute("aria-label", `Die ${index + 1}, ${value}${held[index] ? ", held" : ""}`);
      }
      button.disabled = !playing || rollsLeft === 3 || busy;
      diceEl.append(button);
    });
  }

  function paintCard() {
    cardEl.innerHTML = "";
    for (const category of CATEGORIES) {
      const used = Object.prototype.hasOwnProperty.call(scores, category.key);
      const preview = used || rollsLeft === 3 || !playing ? null : scoreFor(category.key, dice);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "yz-row";
      button.dataset.key = category.key;
      if (used) button.classList.add("is-used");
      button.innerHTML = `<span class="yz-row__label">${category.label}</span><span class="yz-row__value">${
        used ? scores[category.key] : preview === null ? "—" : preview
      }</span>`;
      button.disabled = used || !playing || busy || rollsLeft === 3;
      cardEl.append(button);
    }
  }

  function paint() {
    roundEl.textContent = String(Math.min(round, 13));
    rollsEl.textContent = String(rollsLeft);
    totalEl.textContent = String(total());
    rollBtn.disabled = !playing || busy || rollsLeft === 0;
    paintDice();
    paintCard();
  }

  function finish() {
    playing = false;
    const final = total();
    api.submit(final);
    paint();
    overlay.show({
      titleText: "Scorecard full",
      copyText: `${final} points across thirteen rounds. Play again to beat it.`,
      action: "New card",
      onAction: start,
    });
  }

  function commit(key) {
    if (!playing || busy || rollsLeft === 3) return;
    if (Object.prototype.hasOwnProperty.call(scores, key)) return;
    scores[key] = scoreFor(key, dice);
    round += 1;
    rollsLeft = 3;
    held = [false, false, false, false, false];
    dice = [0, 0, 0, 0, 0];
    api.setScore(total());
    if (round > 13) {
      finish();
      return;
    }
    hintEl.textContent = `Roll for round ${round}.`;
    paint();
  }

  function roll() {
    if (!playing || busy || rollsLeft === 0) return;
    dice = dice.map((value, index) => (held[index] ? value : 1 + Math.floor(Math.random() * 6)));
    if (rollsLeft === 3) held = [false, false, false, false, false];
    rollsLeft -= 1;
    hintEl.textContent =
      rollsLeft === 0 ? "Last roll — pick a category." : `Roll ${3 - rollsLeft} of 3. Hold dice, roll again, or pick a category.`;
    paint();
  }

  function start() {
    dice = [0, 0, 0, 0, 0];
    held = [false, false, false, false, false];
    rollsLeft = 3;
    round = 1;
    scores = {};
    playing = true;
    busy = false;
    api.setScore(0);
    overlay.hide();
    hintEl.textContent = "Roll the dice to begin.";
    paint();
  }

  diceEl.addEventListener("click", (event) => {
    const button = event.target.closest(".yz-die");
    if (!button || !playing || rollsLeft === 3) return;
    const index = Number(button.dataset.index);
    if (!dice[index]) return;
    held[index] = !held[index];
    paintDice();
  });

  cardEl.addEventListener("click", (event) => {
    const button = event.target.closest(".yz-row");
    if (!button) return;
    commit(button.dataset.key);
  });

  rollBtn.addEventListener("click", roll);

  paint();
  overlay.show({
    titleText: "Five Dice",
    copyText:
      "Roll five dice, keep what helps, roll twice more, then score one of thirteen categories. Small straight, large straight, full house and five of a kind all pay fixed points.",
    action: "Start the card",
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
