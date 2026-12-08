import { makeOverlay } from "./shared.js";

const WORDS = [
  "planet", "garden", "rocket", "silver", "goblin", "puzzle", "candle", "winter", "marble", "forest",
  "pirate", "castle", "guitar", "monkey", "cactus", "dragon", "bridge", "jungle", "meadow", "pirate",
  "signal", "tunnel", "velvet", "wizard", "yonder", "zephyr", "basket", "copper", "fabric", "galaxy",
  "hunter", "island", "kitten", "ladder", "magnet", "nectar", "orange", "pepper", "quiver", "ribbon",
  "saddle", "temple", "urchin", "valley", "walnut", "yellow", "anchor", "bubble", "camera", "dinner",
  "engine", "fossil", "ginger", "hollow", "insect", "jacket", "kettle", "lemon", "muffin", "needle",
  "oyster", "pickle", "quartz", "ranger", "sprint", "trophy", "umpire", "violin", "wander", "zenith",
];

const SECONDS = 60;

function scramble(word) {
  const letters = word.split("");
  let mixed = word;
  for (let attempt = 0; attempt < 12 && mixed === word; attempt += 1) {
    for (let i = letters.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [letters[i], letters[j]] = [letters[j], letters[i]];
    }
    mixed = letters.join("");
  }
  return mixed.toUpperCase();
}

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "ana";
  wrap.innerHTML = `
    <div class="ana__stats">
      <div class="ana__stat"><span>Time</span><strong data-stat="time">60</strong></div>
      <div class="ana__stat"><span>Solved</span><strong data-stat="words">0</strong></div>
      <div class="ana__stat"><span>Streak</span><strong data-stat="streak">0</strong></div>
    </div>
    <p class="ana__hint">Unscramble the word</p>
    <p class="ana__word" aria-live="polite"></p>
    <form class="ana__form">
      <input class="ana__input" type="text" aria-label="Your answer" autocomplete="off" autocapitalize="off" spellcheck="false" />
      <div class="ana__actions">
        <button type="submit" class="btn btn--primary">Check</button>
        <button type="button" class="btn" data-action="skip">Skip word</button>
      </div>
    </form>
    <p class="ana__flash" aria-live="polite"></p>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const wordEl = wrap.querySelector(".ana__word");
  const input = wrap.querySelector(".ana__input");
  const flash = wrap.querySelector(".ana__flash");
  const timeEl = wrap.querySelector('[data-stat="time"]');
  const wordsEl = wrap.querySelector('[data-stat="words"]');
  const streakEl = wrap.querySelector('[data-stat="streak"]');

  let answer = "";
  let solved = 0;
  let streak = 0;
  let left = SECONDS;
  let running = false;
  let clock = 0;
  let flashTimer = 0;

  function paint() {
    timeEl.textContent = String(Math.max(left, 0));
    wordsEl.textContent = String(solved);
    streakEl.textContent = String(streak);
  }

  function say(text, good) {
    flash.textContent = text;
    flash.classList.toggle("is-good", Boolean(good));
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      flash.textContent = "";
      flash.classList.remove("is-good");
    }, 1200);
  }

  function nextWord() {
    answer = WORDS[Math.floor(Math.random() * WORDS.length)];
    wordEl.textContent = scramble(answer);
    input.value = "";
    input.focus();
  }

  function finish() {
    running = false;
    clearInterval(clock);
    input.blur();
    api.submit(solved);
    overlay.show({
      titleText: "Time",
      copyText: `${solved} word${solved === 1 ? "" : "s"} unscrambled, best streak ${streak}. The letters have been reshuffled.`,
      action: "Play again",
      onAction: start,
    });
  }

  function start() {
    clearInterval(clock);
    solved = 0;
    streak = 0;
    left = SECONDS;
    running = true;
    overlay.hide();
    paint();
    nextWord();
    api.setScore(0);
    clock = setInterval(() => {
      left -= 1;
      paint();
      if (left <= 0) finish();
    }, 1000);
  }

  wrap.querySelector(".ana__form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (!running) return;
    const guess = input.value.trim().toLowerCase();
    if (!guess) return;
    if (guess === answer) {
      solved += 1;
      streak += 1;
      api.setScore(solved);
      api.submit(solved);
      say("Right", true);
      paint();
      nextWord();
    } else {
      streak = 0;
      say("Not quite", false);
      paint();
      input.select();
    }
  });

  wrap.querySelector('[data-action="skip"]').addEventListener("click", () => {
    if (!running) return;
    streak = 0;
    say(`It was ${answer.toUpperCase()}`, false);
    paint();
    nextWord();
  });

  input.addEventListener("input", () => {
    flash.textContent = "";
    flash.classList.remove("is-good");
  });

  input.disabled = true;
  nextWord();
  input.disabled = false;

  overlay.show({
    titleText: "Word Scramble",
    copyText: "A word arrives with its letters out of order. Type it back and press enter. You get sixty seconds; skipping costs the streak.",
    action: "Start the clock",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      running = false;
      clearInterval(clock);
      clearTimeout(flashTimer);
      root.innerHTML = "";
    },
  };
}
