import { makeOverlay } from "./shared.js";

const WORDS = [
  "giraffe", "penguin", "dolphin", "leopard", "octopus", "cheetah", "buffalo", "gorilla",
  "hamster", "peacock", "rabbit", "squirrel", "tortoise", "walrus", "zebra", "antelope",
  "badger", "beaver", "camel", "condor", "donkey", "falcon", "ferret", "gecko", "hedgehog",
  "iguana", "jaguar", "koala", "lemur", "llama", "mammoth", "mongoose", "narwhal", "ocelot",
  "ostrich", "otter", "panther", "pelican", "platypus", "puffin", "raccoon", "salmon",
  "scorpion", "seahorse", "shark", "sloth", "sparrow", "stingray", "swallow", "toucan",
  "vulture", "weasel", "wombat", "woodpecker", "yak", "alpaca", "bison", "cobra", "cricket",
];

const MAX_WRONG = 6;
const ALPHABET = "abcdefghijklmnopqrstuvwxyz".split("");

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "hangman";
  wrap.innerHTML = `
    <canvas width="200" height="200" aria-label="Hangman drawing"></canvas>
    <p class="hangman__word"></p>
    <div class="hangman__letters" role="group" aria-label="Letters"></div>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const canvas = wrap.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const wordEl = wrap.querySelector(".hangman__word");
  const lettersEl = wrap.querySelector(".hangman__letters");

  let answer = "";
  let guessed = new Set();
  let wrong = 0;
  let solved = 0;
  let state = "play";
  let letterButtons = [];

  function draw() {
    ctx.clearRect(0, 0, 200, 200);
    ctx.strokeStyle = "#fffcf0";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(20, 180);
    ctx.lineTo(180, 180);
    ctx.moveTo(60, 180);
    ctx.lineTo(60, 30);
    ctx.lineTo(140, 30);
    ctx.lineTo(140, 52);
    ctx.stroke();

    ctx.strokeStyle = "#efc144";
    ctx.lineWidth = 5;
    const parts = [
      () => {
        ctx.beginPath();
        ctx.arc(140, 72, 18, 0, Math.PI * 2);
        ctx.stroke();
      },
      () => {
        ctx.beginPath();
        ctx.moveTo(140, 90);
        ctx.lineTo(140, 135);
        ctx.stroke();
      },
      () => {
        ctx.beginPath();
        ctx.moveTo(140, 100);
        ctx.lineTo(116, 122);
        ctx.stroke();
      },
      () => {
        ctx.beginPath();
        ctx.moveTo(140, 100);
        ctx.lineTo(164, 122);
        ctx.stroke();
      },
      () => {
        ctx.beginPath();
        ctx.moveTo(140, 135);
        ctx.lineTo(120, 164);
        ctx.stroke();
      },
      () => {
        ctx.beginPath();
        ctx.moveTo(140, 135);
        ctx.lineTo(160, 164);
        ctx.stroke();
      },
    ];
    for (let i = 0; i < Math.min(wrong, MAX_WRONG); i += 1) parts[i]();
    if (wrong >= MAX_WRONG) {
      ctx.strokeStyle = "#d93a2b";
      ctx.beginPath();
      ctx.moveTo(128, 64);
      ctx.lineTo(134, 72);
      ctx.moveTo(134, 64);
      ctx.lineTo(128, 72);
      ctx.stroke();
    }
  }

  function paint() {
    wordEl.textContent = answer
      .split("")
      .map((char) => (guessed.has(char) ? char.toUpperCase() : "_"))
      .join(" ");
    letterButtons.forEach((button) => {
      const char = button.dataset.letter;
      button.classList.toggle("is-right", guessed.has(char) && answer.includes(char));
      button.classList.toggle("is-wrong", guessed.has(char) && !answer.includes(char));
      button.disabled = guessed.has(char) || state !== "play";
    });
    draw();
  }

  function reset() {
    answer = WORDS[Math.floor(Math.random() * WORDS.length)];
    guessed = new Set();
    wrong = 0;
    state = "play";
    api.setScore(solved);
    overlay.hide();
    paint();
  }

  function finish(won) {
    state = "done";
    if (won) {
      solved += 1;
      api.setScore(solved);
      api.submit(solved);
      overlay.show({
        titleText: "Word solved",
        copyText: `${answer.toUpperCase()} with ${MAX_WRONG - wrong} mistakes to spare.`,
        action: "Next word",
        onAction: reset,
      });
    } else {
      overlay.show({
        titleText: "Six mistakes",
        copyText: `The word was ${answer.toUpperCase()}. The drawing is finished.`,
        action: "Next word",
        onAction: reset,
      });
    }
  }

  function guess(char) {
    if (state !== "play" || guessed.has(char)) return;
    guessed.add(char);
    if (!answer.includes(char)) wrong += 1;
    paint();
    if (answer.split("").every((letter) => guessed.has(letter))) finish(true);
    else if (wrong >= MAX_WRONG) finish(false);
  }

  for (const char of ALPHABET) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "letter";
    button.dataset.letter = char;
    button.textContent = char.toUpperCase();
    button.addEventListener("click", () => guess(char));
    lettersEl.append(button);
    letterButtons.push(button);
  }

  reset();

  return {
    restart() {
      reset();
    },
    destroy() {
      root.innerHTML = "";
    },
  };
}
