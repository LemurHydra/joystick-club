import { makeOverlay } from "./shared.js";

const WORDS = `stone paper river candle garden window engine pocket silk narrow copper thunder market island winter orange bottle silver yellow marble rocket desert forest pencil planet button shadow rocket canyon feather harbor jungle kettle ladder meadow needle oxygen pepper quartz ribbon saddle temple velvet walnut whisper. harbor marble pepper window garden thunder.`.split(/\s+/).filter(Boolean);

const SECONDS = 60;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "typing";
  root.append(wrap);

  const stats = document.createElement("div");
  stats.className = "typing__stats";
  stats.innerHTML =
    '<div class="typing__stat"><span>Time</span><strong data-stat="time">60</strong></div>' +
    '<div class="typing__stat"><span>Words</span><strong data-stat="words">0</strong></div>' +
    '<div class="typing__stat"><span>WPM</span><strong data-stat="wpm">0</strong></div>';
  wrap.append(stats);

  const wordEl = document.createElement("p");
  wordEl.className = "typing__word";
  wordEl.textContent = "press any key";
  wrap.append(wordEl);

  const hint = document.createElement("p");
  hint.className = "typing__hint";
  hint.textContent = "Type the word and hit space. Sixty seconds on the clock.";
  wrap.append(hint);

  const input = document.createElement("input");
  input.className = "typing__input";
  input.type = "text";
  input.setAttribute("autocomplete", "off");
  input.setAttribute("autocapitalize", "off");
  input.setAttribute("autocorrect", "off");
  input.setAttribute("spellcheck", "false");
  input.setAttribute("aria-label", "Type the word here");
  wrap.append(input);

  const overlay = makeOverlay(root);

  let word = "";
  let words = 0;
  let chars = 0;
  let left = SECONDS;
  let running = false;
  let clock = 0;

  const timeEl = stats.querySelector('[data-stat="time"]');
  const wordsEl = stats.querySelector('[data-stat="words"]');
  const wpmEl = stats.querySelector('[data-stat="wpm"]');

  function wpm() {
    const minutes = Math.max((SECONDS - left) / 60, 1 / 60);
    const raw = chars / 5 / minutes;
    return left === SECONDS ? 0 : Math.round(raw);
  }

  function paint() {
    timeEl.textContent = String(Math.max(left, 0));
    wordsEl.textContent = String(words);
    wpmEl.textContent = String(wpm());
    api.setScore(wpm());
  }

  function nextWord() {
    word = WORDS[Math.floor(Math.random() * WORDS.length)];
    wordEl.textContent = word;
    input.value = "";
  }

  function finish() {
    running = false;
    clearInterval(clock);
    const score = wpm();
    api.submit(score);
    input.disabled = true;
    input.blur();
    overlay.show({
      titleText: "Time",
      copyText: `${words} word${words === 1 ? "" : "s"} in a minute, ${score} words per minute. Typing everything correctly beats typing fast.`,
      action: "Run it again",
      onAction: start,
    });
  }

  function start() {
    clearInterval(clock);
    words = 0;
    chars = 0;
    left = SECONDS;
    running = true;
    input.disabled = false;
    overlay.hide();
    nextWord();
    paint();
    input.focus();
    clock = setInterval(() => {
      left -= 1;
      paint();
      if (left <= 0) finish();
    }, 1000);
  }

  input.addEventListener("input", () => {
    if (!running) return;
    if (input.value.trim().toLowerCase() === word && input.value.length >= word.length) {
      words += 1;
      chars += word.length + 1;
      nextWord();
      paint();
      return;
    }
    if (input.value.includes(" ")) {
      input.value = "";
    }
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      input.value = "";
      event.preventDefault();
    }
  });

  nextWord();
  input.disabled = true;

  overlay.show({
    titleText: "Typing Sprint",
    copyText: "You get sixty seconds and a stream of ordinary words. Type each one and press space. Score is words per minute.",
    action: "Start typing",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      running = false;
      clearInterval(clock);
      root.innerHTML = "";
    },
  };
}
