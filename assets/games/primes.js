import { makeOverlay } from "./shared.js";

const SECONDS = 60;
const SIZE = 16;

function isPrime(n) {
  if (n < 2) return false;
  for (let i = 2; i * i <= n; i += 1) if (n % i === 0) return false;
  return true;
}

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "prm";
  wrap.innerHTML = `
    <div class="prm__bar">
      <span class="prm__stat"><span>Time</span><strong data-time>60</strong></span>
      <span class="prm__stat"><span>Primes</span><strong data-found>0</strong></span>
      <span class="prm__stat"><span>Mistakes</span><strong data-wrong>0</strong></span>
    </div>
    <div class="prm__grid" data-grid role="group" aria-label="Numbers"></div>
    <p class="prm__flash" data-flash aria-live="polite">Tap only the primes.</p>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const timeEl = wrap.querySelector("[data-time]");
  const foundEl = wrap.querySelector("[data-found]");
  const wrongEl = wrap.querySelector("[data-wrong]");
  const gridEl = wrap.querySelector("[data-grid]");
  const flashEl = wrap.querySelector("[data-flash]");

  let found = 0;
  let wrong = 0;
  let left = SECONDS;
  let running = false;
  let clock = 0;
  let flashTimer = 0;
  let primesLeft = 0;

  function flash(text, good) {
    flashEl.textContent = text;
    flashEl.classList.toggle("is-good", !!good);
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      flashEl.textContent = "Tap only the primes.";
      flashEl.classList.remove("is-good");
    }, 900);
  }

  function paint() {
    timeEl.textContent = String(Math.max(left, 0));
    foundEl.textContent = String(found);
    wrongEl.textContent = String(wrong);
    api.setScore(Math.max(found - wrong, 0));
  }

  function dealGrid() {
    const numbers = new Set();
    let primes = 0;
    while (numbers.size < SIZE) {
      const value = 11 + Math.floor(Math.random() * 88);
      if (numbers.has(value)) continue;
      if (isPrime(value)) {
        if (primes >= 5) continue;
        primes += 1;
      }
      numbers.add(value);
    }
    primesLeft = primes;
    gridEl.innerHTML = "";
    [...numbers].sort(() => Math.random() - 0.5).forEach((value) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "prm__cell";
      button.dataset.value = String(value);
      button.textContent = String(value);
      gridEl.append(button);
    });
  }

  function tap(button) {
    if (!running || button.disabled) return;
    const value = Number(button.dataset.value);
    if (isPrime(value)) {
      button.classList.add("is-prime");
      button.disabled = true;
      found += 1;
      primesLeft -= 1;
      paint();
      flash("Prime", true);
      if (primesLeft === 0) {
        flash("Board cleared — next one", true);
        setTimeout(() => {
          if (running) dealGrid();
        }, 320);
      }
      return;
    }
    button.classList.add("is-wrong");
    button.disabled = true;
    wrong += 1;
    paint();
    flash(`${value} is ${value % 2 === 0 ? "even" : "composite"} — no point`, false);
  }

  function finish() {
    running = false;
    clearInterval(clock);
    const score = Math.max(found - wrong, 0);
    api.submit(score);
    gridEl.innerHTML = "";
    flashEl.textContent = "Time.";
    overlay.show({
      titleText: "Time",
      copyText: `${found} primes found, ${wrong} composite number${wrong === 1 ? "" : "s"} tapped. Score ${score}.`,
      action: "Hunt again",
      onAction: start,
    });
  }

  function start() {
    clearInterval(clock);
    found = 0;
    wrong = 0;
    left = SECONDS;
    running = true;
    overlay.hide();
    flashEl.textContent = "Tap only the primes.";
    flashEl.classList.remove("is-good");
    dealGrid();
    paint();
    clock = setInterval(() => {
      left -= 1;
      paint();
      if (left <= 0) finish();
    }, 1000);
  }

  gridEl.addEventListener("click", (event) => {
    const button = event.target.closest(".prm__cell");
    if (button) tap(button);
  });

  dealGrid();
  paint();
  overlay.show({
    titleText: "Prime Hunt",
    copyText: "A board of two-digit numbers. Tap every prime and leave the composites alone. A wrong tap costs a point. Sixty seconds.",
    action: "Start hunting",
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
