import { makeOverlay } from "./shared.js";

const FIRST = 3;
const SHOW = 620;
const GAP = 260;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "dsp";
  wrap.innerHTML = `
    <div class="dsp__bar">
      <span class="dsp__stat"><span>Span</span><strong data-span>3</strong></span>
      <span class="dsp__stat"><span>Best</span><strong data-best>—</strong></span>
    </div>
    <div class="dsp__screen" data-screen aria-live="polite">Watch</div>
    <div class="dsp__entry" data-entry aria-label="Your answer"></div>
    <div class="dsp__pad" data-pad role="group" aria-label="Digits"></div>
    <div class="dsp__actions">
      <button type="button" class="btn" data-action="back">Backspace</button>
      <button type="button" class="btn btn--primary" data-action="submit">Check</button>
    </div>
    <p class="dsp__flash" data-flash aria-live="polite"></p>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const spanEl = wrap.querySelector("[data-span]");
  const bestEl = wrap.querySelector("[data-best]");
  const screenEl = wrap.querySelector("[data-screen]");
  const entryEl = wrap.querySelector("[data-entry]");
  const padEl = wrap.querySelector("[data-pad]");
  const flashEl = wrap.querySelector("[data-flash]");

  let size = FIRST;
  let best = 0;
  let sequence = [];
  let typed = [];
  let phase = "idle";
  let showTimer = 0;
  let gapTimer = 0;
  let holdTimer = 0;

  for (const digit of "0123456789") {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "dsp__key";
    button.dataset.digit = digit;
    button.textContent = digit;
    padEl.append(button);
  }

  function paint() {
    spanEl.textContent = String(size);
    bestEl.textContent = best ? String(best) : "—";
    api.setScore(size);
    entryEl.innerHTML = "";
    for (let i = 0; i < size; i += 1) {
      const slot = document.createElement("span");
      slot.className = "dsp__slot";
      slot.textContent = typed[i] === undefined ? "·" : String(typed[i]);
      if (typed[i] !== undefined) slot.classList.add("is-filled");
      entryEl.append(slot);
    }
    for (const button of padEl.querySelectorAll(".dsp__key")) {
      button.disabled = phase !== "entry";
    }
  }

  function flash(text, good) {
    flashEl.textContent = text;
    flashEl.classList.toggle("is-good", !!good);
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      flashEl.textContent = "";
      flashEl.classList.remove("is-good");
    }, 1400);
  }

  function play(nextSize) {
    size = nextSize;
    sequence = Array.from({ length: size }, () => Math.floor(Math.random() * 10));
    typed = [];
    phase = "show";
    paint();
    screenEl.textContent = "Watch";
    let index = 0;
    const step = () => {
      if (index >= sequence.length) {
        screenEl.textContent = "Your turn";
        phase = "entry";
        paint();
        return;
      }
      screenEl.textContent = String(sequence[index]);
      screenEl.classList.add("is-flash");
      index += 1;
      clearTimeout(showTimer);
      showTimer = setTimeout(() => {
        screenEl.classList.remove("is-flash");
        screenEl.textContent = "";
        gapTimer = setTimeout(step, GAP);
      }, SHOW);
    };
    showTimer = setTimeout(step, 480);
  }

  function finish() {
    phase = "idle";
    api.submit(best);
    paint();
    overlay.show({
      titleText: "Sequence lost",
      copyText: best
        ? `You held ${best} digit${best === 1 ? "" : "s"} in a row. The sequence was ${sequence.join(" ")}.`
        : `That was ${sequence.join(" ")}. It starts at three digits, so no score this time.`,
      action: "Try again",
      onAction: start,
    });
  }

  function check() {
    if (phase !== "entry") return;
    if (typed.length !== size) {
      flash(`Type ${size} digits first`, false);
      return;
    }
    if (typed.join("") === sequence.join("")) {
      best = Math.max(best, size);
      api.setScore(best);
      flash(`${size} digits. One more.`, true);
      phase = "show";
      paint();
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => play(size + 1), 800);
      return;
    }
    finish();
  }

  function start() {
    clearTimeout(showTimer);
    clearTimeout(gapTimer);
    clearTimeout(holdTimer);
    best = 0;
    typed = [];
    flashEl.textContent = "";
    overlay.hide();
    play(FIRST);
  }

  padEl.addEventListener("click", (event) => {
    const key = event.target.closest(".dsp__key");
    if (!key || phase !== "entry") return;
    if (typed.length >= size) return;
    typed.push(Number(key.dataset.digit));
    paint();
  });

  wrap.querySelector("[data-action=\"back\"]").addEventListener("click", () => {
    if (phase !== "entry") return;
    typed.pop();
    paint();
  });

  wrap.querySelector("[data-action=\"submit\"]").addEventListener("click", check);

  function onKey(event) {
    if (phase !== "entry") return;
    if (/^[0-9]$/.test(event.key)) {
      if (typed.length < size) {
        typed.push(Number(event.key));
        paint();
      }
      return;
    }
    if (event.key === "Backspace") {
      event.preventDefault();
      typed.pop();
      paint();
      return;
    }
    if (event.key === "Enter") check();
  }

  window.addEventListener("keydown", onKey);

  paint();
  overlay.show({
    titleText: "Digit Span",
    copyText: "Digits flash one at a time. Type them back in order. Get it right and the next sequence is one digit longer.",
    action: "Show me three",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      clearTimeout(showTimer);
      clearTimeout(gapTimer);
      clearTimeout(holdTimer);
      window.removeEventListener("keydown", onKey);
      root.innerHTML = "";
    },
  };
}
