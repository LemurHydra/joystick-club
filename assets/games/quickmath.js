import { makeOverlay } from "./shared.js";

const SECONDS = 60;
const OPS = ["+", "−", "×", "÷"];

function makeQuestion() {
  const op = OPS[Math.floor(Math.random() * OPS.length)];
  let a;
  let b;
  let answer;
  if (op === "+") {
    a = 3 + Math.floor(Math.random() * 48);
    b = 3 + Math.floor(Math.random() * 48);
    answer = a + b;
  } else if (op === "−") {
    a = 8 + Math.floor(Math.random() * 50);
    b = 1 + Math.floor(Math.random() * (a - 2));
    answer = a - b;
  } else if (op === "×") {
    a = 2 + Math.floor(Math.random() * 11);
    b = 2 + Math.floor(Math.random() * 11);
    answer = a * b;
  } else {
    b = 2 + Math.floor(Math.random() * 9);
    answer = 2 + Math.floor(Math.random() * 11);
    a = b * answer;
  }
  const options = new Set([answer]);
  while (options.size < 4) {
    const wrong = answer + (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 9));
    if (wrong >= 0) options.add(wrong);
  }
  return { text: `${a} ${op} ${b}`, answer, options: [...options].sort(() => Math.random() - 0.5) };
}

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "qm";
  wrap.innerHTML = `
    <div class="qm__bar">
      <span class="qm__stat"><span>Time</span><strong data-time>60</strong></span>
      <span class="qm__stat"><span>Correct</span><strong data-score>0</strong></span>
    </div>
    <p class="qm__question" data-question>—</p>
    <div class="qm__answers" data-answers role="group" aria-label="Answer choices"></div>
    <p class="qm__flash" data-flash aria-live="polite"></p>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const timeEl = wrap.querySelector("[data-time]");
  const scoreEl = wrap.querySelector("[data-score]");
  const questionEl = wrap.querySelector("[data-question]");
  const answersEl = wrap.querySelector("[data-answers]");
  const flashEl = wrap.querySelector("[data-flash]");

  let correct = 0;
  let left = SECONDS;
  let running = false;
  let current = null;
  let clock = 0;
  let flashTimer = 0;

  function flash(text, good) {
    flashEl.textContent = text;
    flashEl.classList.toggle("is-good", !!good);
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      flashEl.textContent = "";
      flashEl.classList.remove("is-good");
    }, 650);
  }

  function paintScore() {
    timeEl.textContent = String(Math.max(left, 0));
    scoreEl.textContent = String(correct);
    api.setScore(correct);
  }

  function nextQuestion() {
    current = makeQuestion();
    questionEl.textContent = current.text;
    answersEl.innerHTML = "";
    for (const value of current.options) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "qm__answer";
      button.dataset.answer = String(value);
      button.textContent = String(value);
      answersEl.append(button);
    }
  }

  function answer(value) {
    if (!running || !current) return;
    if (value === current.answer) {
      correct += 1;
      paintScore();
      flash("Right", true);
    } else {
      flash(`${value} is not it — ${current.text} = ${current.answer}`, false);
    }
    nextQuestion();
  }

  function finish() {
    running = false;
    clearInterval(clock);
    api.submit(correct);
    questionEl.textContent = "Time";
    answersEl.innerHTML = "";
    overlay.show({
      titleText: "Pencil down",
      copyText: `${correct} correct answer${correct === 1 ? "" : "s"} in sixty seconds. One wrong answer costs no point, only time.`,
      action: "Sit another paper",
      onAction: start,
    });
  }

  function start() {
    clearInterval(clock);
    correct = 0;
    left = SECONDS;
    running = true;
    overlay.hide();
    flashEl.textContent = "";
    paintScore();
    nextQuestion();
    clock = setInterval(() => {
      left -= 1;
      paintScore();
      if (left <= 0) finish();
    }, 1000);
  }

  answersEl.addEventListener("click", (event) => {
    const button = event.target.closest(".qm__answer");
    if (!button) return;
    answer(Number(button.dataset.answer));
  });

  paintScore();
  overlay.show({
    titleText: "Quick Math",
    copyText: "Sixty seconds of sums, differences, products and small divisions. Four answers, one of them right. Wrong answers only cost you time.",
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
