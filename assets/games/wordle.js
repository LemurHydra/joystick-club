import { makeOverlay } from "./shared.js";

const WORDS = [
  "apple", "beach", "brain", "bread", "brick", "brush", "cabin", "candy", "chair", "charm",
  "chase", "chess", "chalk", "cloud", "clown", "crane", "crash", "cream", "crisp", "crown",
  "dance", "dream", "drink", "drive", "eagle", "earth", "eight", "elbow", "empty", "fence",
  "field", "flame", "flash", "fleet", "floor", "flute", "focus", "force", "frame", "fresh",
  "frost", "fruit", "ghost", "giant", "glass", "globe", "grace", "grain", "grape", "grass",
  "green", "group", "guard", "guess", "guest", "guide", "heart", "honey", "horse", "hotel",
  "house", "human", "image", "index", "jelly", "judge", "knife", "knock", "label", "lemon",
  "light", "limit", "lucky", "lunch", "magic", "mango", "maple", "march", "match", "metal",
  "money", "month", "motor", "mouse", "movie", "music", "night", "north", "novel", "ocean",
  "olive", "onion", "opera", "orbit", "order", "other", "paint", "paper", "party", "pasta",
  "patch", "peach", "pearl", "phone", "photo", "piano", "piece", "pilot", "pitch", "pizza",
  "place", "plane", "plant", "plate", "plaza", "point", "pound", "power", "press", "pride",
  "prize", "queen", "quick", "quiet", "radio", "raise", "ranch", "rapid", "reach", "ready",
  "realm", "relax", "rhyme", "river", "roast", "robot", "rocky", "round", "royal", "salad",
  "sauce", "scale", "scarf", "scene", "score", "scout", "sense", "serve", "shape", "share",
  "shark", "sheep", "shelf", "shell", "shift", "shirt", "shock", "shore", "short", "skate",
  "skill", "skirt", "slate", "sleep", "slice", "slide", "slope", "small", "smart", "smile",
  "smoke", "snack", "snake", "solar", "solid", "sound", "south", "space", "spare", "spark",
  "speak", "speed", "spell", "spend", "spice", "spine", "sport", "spray", "squad", "stack",
  "staff", "stage", "stair", "stamp", "stand", "start", "state", "steam", "steel", "stick",
  "still", "stock", "stone", "store", "storm", "story", "stove", "straw", "style", "sugar",
  "sunny", "sweep", "sweet", "swift", "swing", "table", "taste", "teach", "thank", "theme",
  "thick", "thing", "think", "three", "thumb", "tight", "timer", "title", "toast", "today",
  "tooth", "topic", "torch", "total", "touch", "tower", "track", "trade", "trail", "train",
  "treat", "trend", "trial", "tribe", "trick", "truck", "trunk", "trust", "truth", "tulip",
  "twist", "uncle", "under", "union", "unity", "upper", "urban", "value", "vapor", "video",
  "visit", "voice", "wagon", "waste", "watch", "water", "whale", "wheat", "wheel", "where",
  "while", "white", "whole", "width", "woman", "world", "worry", "worth", "wound", "wrist",
  "write", "wrong", "yacht", "young", "zebra",
];

const ROWS = [
  "qwertyuiop".split(""),
  "asdfghjkl".split(""),
  ["enter", ..."zxcvbnm".split(""), "back"],
];

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "wordle";
  const gridEl = document.createElement("div");
  gridEl.className = "wordle__grid";
  gridEl.setAttribute("role", "grid");
  const keysEl = document.createElement("div");
  keysEl.className = "wl-keys";
  wrap.append(gridEl, keysEl);
  root.append(wrap);
  const overlay = makeOverlay(root);

  const tiles = [];
  for (let i = 0; i < 30; i += 1) {
    const tile = document.createElement("div");
    tile.className = "wl-tile";
    tile.setAttribute("aria-label", "Empty");
    gridEl.append(tile);
    tiles.push(tile);
  }

  let answer = "";
  let guesses = [];
  let current = "";
  let state = "play";
  let keyState = {};

  function score(guess) {
    const result = Array(5).fill("absent");
    const counts = {};
    for (const char of answer) counts[char] = (counts[char] || 0) + 1;
    for (let i = 0; i < 5; i += 1) {
      if (guess[i] === answer[i]) {
        result[i] = "correct";
        counts[guess[i]] -= 1;
      }
    }
    for (let i = 0; i < 5; i += 1) {
      if (result[i] !== "absent") continue;
      const char = guess[i];
      if (counts[char] > 0) {
        result[i] = "present";
        counts[char] -= 1;
      }
    }
    return result;
  }

  function paint() {
    tiles.forEach((tile, index) => {
      const row = Math.floor(index / 5);
      const col = index % 5;
      tile.className = "wl-tile";
      tile.removeAttribute("data-state");
      if (row < guesses.length) {
        const guess = guesses[row];
        const result = score(guess);
        tile.textContent = guess[col].toUpperCase();
        tile.classList.add(`is-${result[col]}`);
        tile.setAttribute("aria-label", `${guess[col].toUpperCase()} ${result[col]}`);
      } else if (row === guesses.length && state === "play") {
        const char = current[col] || "";
        tile.textContent = char.toUpperCase();
        if (char) tile.classList.add("is-filled");
        tile.setAttribute("aria-label", char ? char.toUpperCase() : "Empty");
      } else {
        tile.textContent = "";
        tile.setAttribute("aria-label", "Empty");
      }
    });

    keysEl.querySelectorAll(".wl-key").forEach((button) => {
      const key = button.dataset.key;
      button.className = "wl-key";
      if (keyState[key]) button.classList.add(`is-${keyState[key]}`);
    });
  }

  function updateKeys(guess) {
    const result = score(guess);
    const rank = { absent: 0, present: 1, correct: 2 };
    result.forEach((stateName, index) => {
      const char = guess[index];
      const currentRank = rank[keyState[char]] ?? -1;
      if (rank[stateName] > currentRank) keyState[char] = stateName;
    });
  }

  function finish(won) {
    state = "done";
    if (won) {
      api.submit(guesses.length);
      overlay.show({
        titleText: "Word found",
        copyText: `${answer.toUpperCase()} in ${guesses.length} guess${guesses.length === 1 ? "" : "es"}.`,
        action: "New word",
        onAction: reset,
      });
    } else {
      overlay.show({
        titleText: "Out of guesses",
        copyText: `The word was ${answer.toUpperCase()}. A new one is waiting.`,
        action: "New word",
        onAction: reset,
      });
    }
  }

  function submitGuess() {
    if (state !== "play" || current.length !== 5) return;
    if (!WORDS.includes(current)) {
      overlay.show({
        titleText: "Not in the list",
        copyText: `${current.toUpperCase()} is not one of the words here. Try a more common word.`,
        action: "Keep guessing",
        onAction: () => overlay.hide(),
      });
      return;
    }
    guesses.push(current);
    updateKeys(current);
    const won = current === answer;
    current = "";
    api.setScore(guesses.length);
    paint();
    if (won) finish(true);
    else if (guesses.length >= 6) finish(false);
  }

  function press(key) {
    if (state !== "play") return;
    if (key === "enter") {
      submitGuess();
    } else if (key === "back") {
      current = current.slice(0, -1);
      paint();
    } else if (/^[a-z]$/.test(key) && current.length < 5) {
      current += key;
      paint();
    }
  }

  function onKey(event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "Enter") {
      event.preventDefault();
      press("enter");
    } else if (event.key === "Backspace") {
      event.preventDefault();
      press("back");
    } else if (/^[a-zA-Z]$/.test(event.key)) {
      press(event.key.toLowerCase());
    }
  }

  function reset() {
    clearTimeout(0);
    answer = WORDS[Math.floor(Math.random() * WORDS.length)];
    guesses = [];
    current = "";
    state = "play";
    keyState = {};
    api.setScore(0);
    overlay.hide();
    paint();
  }

  for (const row of ROWS) {
    const rowEl = document.createElement("div");
    rowEl.className = "wl-row";
    for (const key of row) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "wl-key";
      button.dataset.key = key;
      button.textContent = key === "back" ? "⌫" : key === "enter" ? "↵" : key.toUpperCase();
      button.setAttribute("aria-label", key === "back" ? "Backspace" : key === "enter" ? "Enter" : key.toUpperCase());
      button.addEventListener("click", () => press(key));
      rowEl.append(button);
    }
    keysEl.append(rowEl);
  }

  window.addEventListener("keydown", onKey);
  reset();

  return {
    restart() {
      reset();
    },
    destroy() {
      window.removeEventListener("keydown", onKey);
      root.innerHTML = "";
    },
  };
}
