import { makeOverlay } from "./shared.js";

const LENGTH = 4;
const TURNS = 10;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "bc";
  wrap.innerHTML = `
    <div class="bc__bar">
      <span class="bc__stat"><span>Guess</span><strong data-turn>1/10</strong></span>
      <span class="bc__stat"><span>Last</span><strong data-last>—</strong></span>
    </div>
    <div class="bc__history" data-history aria-live="polite"></div>
    <div class="bc__guess" data-guess role="group" aria-label="Your guess"></div>
    <div class="bc__pad" data-pad role="group" aria-label="Digits"></div>
    <div class="bc__actions">
      <button type="button" class="btn" data-action="back">Backspace</button>
      <button type="button" class="btn btn--primary" data-action="submit">Lock guess</button>
    </div>
    <p class="bc__flash" data-flash aria-live="polite"></p>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const turnEl = wrap.querySelector("[data-turn]");
  const lastEl = wrap.querySelector("[data-last]");
  const historyEl = wrap.querySelector("[data-history]");
  const guessEl = wrap.querySelector("[data-guess]");
  const padEl = wrap.querySelector("[data-pad]");
  const flashEl = wrap.querySelector("[data-flash]");

  let secret = [];
  let guess = [];
  let used = 0;
  let playing = false;
  let flashTimer = 0;

  const slots = [];
  for (let i = 0; i < LENGTH; i += 1) {
    const slot = document.createElement("span");
    slot.className = "bc__slot";
    slot.dataset.index = String(i);
    slot.textContent = "·";
    guessEl.append(slot);
    slots.push(slot);
  }

  for (const digit of "0123456789") {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "bc__key";
    button.dataset.digit = digit;
    button.textContent = digit;
    padEl.append(button);
  }

  function newSecret() {
    secret = Array.from({ length: LENGTH }, () => Math.floor(Math.random() * 10));
  }

  function flash(text, good) {
    flashEl.textContent = text;
    flashEl.classList.toggle("is-good", !!good);
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      flashEl.textContent = "";
      flashEl.classList.remove("is-good");
    }, 1200);
  }

  function paintSlots() {
    slots.forEach((slot, index) => {
      slot.textContent = guess[index] === undefined ? "·" : String(guess[index]);
      slot.classList.toggle("is-filled", guess[index] !== undefined);
    });
    turnEl.textContent = `${Math.min(used + 1, TURNS)}/${TURNS}`;
  }

  function score(values) {
    let bulls = 0;
    let cows = 0;
    const left = secret.slice();
    const given = values.slice();
    for (let i = 0; i < LENGTH; i += 1) {
      if (left[i] === given[i]) {
        bulls += 1;
        left[i] = null;
        given[i] = null;
      }
    }
    for (let i = 0; i < LENGTH; i += 1) {
      if (given[i] === null) continue;
      const at = left.indexOf(given[i]);
      if (at >= 0) {
        cows += 1;
        left[at] = null;
      }
    }
    return { bulls, cows };
  }

  function addRow(values, result) {
    const row = document.createElement("div");
    row.className = "bc__row";
    row.innerHTML = `<span class="bc__tries">${String(used).padStart(2, "0")}</span><span class="bc__digits">${values.join(" ")}</span><span class="bc__marks"><span>${result.bulls} bull${result.bulls === 1 ? "" : "s"}</span><span>${result.cows} cow${result.cows === 1 ? "" : "s"}</span></span>`;
    historyEl.append(row);
    if (historyEl.children.length > 4) historyEl.firstElementChild.remove();
  }

  function win() {
    playing = false;
    api.submit(used);
    overlay.show({
      titleText: "Code broken",
      copyText: `${used} guess${used === 1 ? "" : "es"} and the code was ${secret.join("")}. Fewer guesses is the score.`,
      action: "New code",
      onAction: start,
    });
  }

  function lose() {
    playing = false;
    overlay.show({
      titleText: "Ten guesses gone",
      copyText: `The code was ${secret.join("")}. Bulls are right digit, right place. Cows are right digit, wrong place.`,
      action: "New code",
      onAction: start,
    });
  }

  function lock() {
    if (!playing) return;
    if (guess.length !== LENGTH) {
      flash("Four digits, then lock.", false);
      return;
    }
    used += 1;
    const result = score(guess);
    addRow(guess, result);
    lastEl.textContent = `${result.bulls}b ${result.cows}c`;
    api.setScore(used);
    guess = [];
    paintSlots();
    if (result.bulls === LENGTH) win();
    else if (used >= TURNS) lose();
    else flash(`${result.bulls} bulls, ${result.cows} cows`, result.bulls > 0);
  }

  function start() {
    clearTimeout(flashTimer);
    newSecret();
    guess = [];
    used = 0;
    playing = true;
    historyEl.innerHTML = "";
    lastEl.textContent = "—";
    flashEl.textContent = "";
    api.setScore(0);
    overlay.hide();
    paintSlots();
  }

  padEl.addEventListener("click", (event) => {
    const key = event.target.closest(".bc__key");
    if (!key || !playing) return;
    if (guess.length >= LENGTH) return;
    guess.push(Number(key.dataset.digit));
    paintSlots();
  });

  wrap.querySelector("[data-action=\"back\"]").addEventListener("click", () => {
    if (!playing) return;
    guess.pop();
    paintSlots();
  });

  wrap.querySelector("[data-action=\"submit\"]").addEventListener("click", lock);

  function onKey(event) {
    if (!playing) return;
    if (/^[0-9]$/.test(event.key)) {
      if (guess.length < LENGTH) {
        guess.push(Number(event.key));
        paintSlots();
      }
      return;
    }
    if (event.key === "Backspace") {
      event.preventDefault();
      guess.pop();
      paintSlots();
      return;
    }
    if (event.key === "Enter") lock();
  }

  window.addEventListener("keydown", onKey);
  newSecret();
  paintSlots();
  overlay.show({
    titleText: "Bulls and Cows",
    copyText: "A four-digit code, ten guesses. A bull is a digit in the right place; a cow is a digit the code has, in the wrong place. Digits can repeat.",
    action: "Start guessing",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      clearTimeout(flashTimer);
      window.removeEventListener("keydown", onKey);
      root.innerHTML = "";
    },
  };
}
