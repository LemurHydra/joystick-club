import { makeOverlay } from "./shared.js";

const PHRASES = [
  "A PENNY FOR YOUR THOUGHTS",
  "BETTER LATE THAN NEVER",
  "THE EARLY BIRD CATCHES THE WORM",
  "NO PAIN NO GAIN",
  "EASY COME EASY GO",
  "LOOK BEFORE YOU LEAP",
  "ONCE IN A BLUE MOON",
  "STRIKE WHILE THE IRON IS HOT",
  "ALL THAT GLITTERS IS NOT GOLD",
  "THE WIZARD OF OZ",
  "BACK TO THE FUTURE",
  "THE LION KING",
  "TOY STORY",
  "FINDING NEMO",
  "JURASSIC PARK",
  "THE SILENCE OF THE LAMBS",
];

const LETTERS = "abcdefghijklmnopqrstuvwxyz".split("");
const LIVES = 6;

function pickPhrase() {
  const phrase = PHRASES[Math.floor(Math.random() * PHRASES.length)];
  if (phrase.replace(/[^A-Z]/g, "").length >= 10) return phrase;
  return PHRASES[0];
}

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "phr";
  wrap.innerHTML = `
    <div class="phr-bar">
      <span class="phr-stat"><span>Solved</span><strong data-solved>0</strong></span>
      <span class="phr-stat"><span>Wrong</span><strong data-wrong>0 / ${LIVES}</strong></span>
    </div>
    <p class="phr-text" data-text aria-live="polite"></p>
    <p class="phr-wrong" data-misses aria-label="Wrong letters"></p>
    <div class="phr-keys" data-keys></div>
    <p class="phr-flash" data-flash aria-live="polite"></p>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const textEl = wrap.querySelector("[data-text]");
  const missesEl = wrap.querySelector("[data-misses]");
  const keysEl = wrap.querySelector("[data-keys]");
  const flashEl = wrap.querySelector("[data-flash]");
  const solvedEl = wrap.querySelector("[data-solved]");
  const wrongEl = wrap.querySelector("[data-wrong]");

  let phrase = pickPhrase();
  let guessed = new Set();
  let wrong = [];
  let solved = 0;
  let playing = false;
  let flashTimer = 0;

  function flash(text, good) {
    flashEl.textContent = text;
    flashEl.classList.toggle("is-good", Boolean(good));
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      flashEl.textContent = "";
    }, 2400);
  }

  function paint() {
    solvedEl.textContent = String(solved);
    wrongEl.textContent = `${wrong.length} / ${LIVES}`;
    textEl.innerHTML = "";
    for (const ch of phrase) {
      if (ch === " ") {
        const gap = document.createElement("span");
        gap.className = "phr-gap";
        textEl.append(gap);
        continue;
      }
      const slot = document.createElement("span");
      slot.className = "phr-slot";
      const known = guessed.has(ch);
      slot.textContent = known ? ch : "•";
      if (known) slot.classList.add("is-known");
      else if (wrong.includes(ch)) slot.classList.add("is-miss");
      textEl.append(slot);
    }
    missesEl.textContent = wrong.length ? `Out: ${wrong.join(" ").toUpperCase()}` : "";
    keysEl.innerHTML = "";
    for (const letter of LETTERS) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "phr-key";
      button.dataset.letter = letter;
      button.textContent = letter.toUpperCase();
      if (guessed.has(letter.toUpperCase())) {
        button.classList.add("is-hit");
        button.disabled = true;
      } else if (wrong.includes(letter.toUpperCase())) {
        button.classList.add("is-out");
        button.disabled = true;
      }
      keysEl.append(button);
    }
  }

  function won() {
    return [...phrase].every((ch) => ch === " " || guessed.has(ch));
  }

  function nextPhrase() {
    phrase = pickPhrase();
    guessed = new Set();
    wrong = [];
    playing = true;
    paint();
  }

  function endRun() {
    playing = false;
    api.submit(solved);
    overlay.show({
      titleText: "The phrase wins",
      copyText: `Six wrong letters. You solved ${solved} phrase${solved === 1 ? "" : "s"} in a row.`,
      action: "Try again",
      onAction: start,
    });
  }

  function guess(letter) {
    if (!playing) return;
    const upper = letter.toUpperCase();
    if (guessed.has(upper) || wrong.includes(upper)) return;
    if (phrase.includes(upper)) {
      guessed.add(upper);
      paint();
      if (won()) {
        solved += 1;
        api.setScore(solved);
        flash("Phrase solved", true);
        setTimeout(() => {
          if (playing) nextPhrase();
        }, 900);
      }
    } else {
      wrong.push(upper);
      paint();
      if (wrong.length >= LIVES) endRun();
    }
  }

  function start() {
    clearTimeout(flashTimer);
    solved = 0;
    flashEl.textContent = "";
    overlay.hide();
    api.setScore(0);
    nextPhrase();
  }

  function onKey(event) {
    if (!playing) return;
    if (/^[a-zA-Z]$/.test(event.key)) {
      event.preventDefault();
      guess(event.key);
    }
  }

  keysEl.addEventListener("click", (event) => {
    const key = event.target.closest(".phr-key");
    if (key) guess(key.dataset.letter);
  });

  window.addEventListener("keydown", onKey);

  paint();

  overlay.show({
    titleText: "Phrase Guess",
    copyText: "A proverb or a film title hides behind the dots. Guess letters one at a time — six wrong and the phrase gets away, so pick the common ones first.",
    action: "Start guessing",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      playing = false;
      clearTimeout(flashTimer);
      window.removeEventListener("keydown", onKey);
      root.innerHTML = "";
    },
  };
}
