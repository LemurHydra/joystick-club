/* Joystick Club — catalogue, cabinet router, shared score handling */

const GAMES = [
  {
    id: "snake",
    no: "01",
    title: "Worm Run",
    kind: "Reflex",
    blurb: "Eat the dots, grow longer, and try not to meet your own tail.",
    goal: "Steer the worm into the dot. Every dot makes you longer and a little quicker. Hitting a wall or your own body ends the run.",
    controls: ["Arrow keys or WASD to steer", "Space or the button starts a new run", "Swipe the board on a phone"],
    scoreLabel: "Dots eaten",
    bestLabel: "Best run",
    lowerIsBetter: false,
    unit: "",
  },
  {
    id: "2048",
    no: "02",
    title: "Double Up",
    kind: "Puzzle",
    blurb: "Slide the tiles, merge matching numbers, and reach 2048.",
    goal: "Arrow keys slide every tile at once. Two equal tiles merge into their sum. Reach 2048 without filling the board.",
    controls: ["Arrow keys or WASD to slide", "Swipe the board on a phone", "Restart wipes the board"],
    scoreLabel: "Score",
    bestLabel: "Best score",
    lowerIsBetter: false,
    unit: "",
  },
  {
    id: "breakout",
    no: "03",
    title: "Brick Shift",
    kind: "Arcade",
    blurb: "One paddle, one ball, and five rows of bricks in the way.",
    goal: "Keep the ball off the floor and clear every brick. Three misses and the cabinet closes. Each brick is worth ten points.",
    controls: ["Mouse or arrow keys move the paddle", "Space or the button serves again", "Touch drag works on a phone"],
    scoreLabel: "Score",
    bestLabel: "Best score",
    lowerIsBetter: false,
    unit: "",
  },
  {
    id: "memory",
    no: "04",
    title: "Pair Hunt",
    kind: "Memory",
    blurb: "Flip two cards at a time and match all eight pairs in as few moves as you can.",
    goal: "Turn over two cards. A matching pair stays face up. Clear the board in the fewest moves — that number is your best.",
    controls: ["Click or tap a card to flip it", "Two cards flip at a time", "Restart deals a fresh shuffle"],
    scoreLabel: "Moves",
    bestLabel: "Fewest moves",
    lowerIsBetter: true,
    unit: "",
  },
  {
    id: "mines",
    no: "05",
    title: "Minesweeper",
    kind: "Logic",
    blurb: "Ten mines under eighty-one squares. Work out where the safe ground is.",
    goal: "The first click is always safe. Numbers count the mines touching that square. Clear every safe square. Right-click or use flag mode to mark a mine.",
    controls: ["Click a square to open it", "Right-click to flag a mine", "Flag mode button for touch screens"],
    scoreLabel: "Time",
    bestLabel: "Fastest clear",
    lowerIsBetter: true,
    unit: "s",
  },
  {
    id: "pong",
    no: "06",
    title: "Night Pong",
    kind: "Sports",
    blurb: "Beat the house paddle to seven. The machine does not get tired.",
    goal: "First to seven points wins the match. The ball speeds up on every rally and the house paddle learns your angles.",
    controls: ["Mouse or arrow keys move your paddle", "Space serves the next ball", "Seven points takes the match"],
    scoreLabel: "Your points",
    bestLabel: "Matches won",
    lowerIsBetter: false,
    unit: "",
  },
];

const store = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* private mode — scores just do not persist */
    }
  },
};

const bestKey = (id) => `jc:best:${id}`;

const grid = document.querySelector("#catalogue-grid");
const stage = document.querySelector("#stage");
const stageIndex = document.querySelector("#stageIndex");
const stageTitle = document.querySelector("#stageTitle");
const stageGoal = document.querySelector("#stageGoal");
const stageControls = document.querySelector("#stageControls");
const screen = document.querySelector("#screen");
const hudScoreLabel = document.querySelector("#hudScoreLabel");
const hudBestLabel = document.querySelector("#hudBestLabel");
const hudScore = document.querySelector("#hudScore");
const hudBest = document.querySelector("#hudBest");
const restartBtn = document.querySelector("#restartBtn");
const closeBtn = document.querySelector("#stageClose");
const randomBtn = document.querySelector("#randomBtn");

let activeGame = null;
let activeInstance = null;
let bestFlashTimer = 0;

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function renderCatalogue() {
  for (const game of GAMES) {
    const best = store.get(bestKey(game.id), null);
    const card = document.createElement("a");
    card.className = "card";
    card.href = `#play=${game.id}`;
    card.dataset.game = game.id;
    card.innerHTML = `
      <div class="card__top">
        <span class="card__no">${game.no}</span>
        <span class="card__kind">${game.kind}</span>
      </div>
      <h3 class="card__title">${game.title}</h3>
      <p class="card__blurb">${game.blurb}</p>
      <div class="card__foot">
        <span>${game.controls[0]}</span>
        <span class="card__best">${best === null ? "No best yet" : `${game.bestLabel}: ${best}${game.unit}`}</span>
      </div>`;
    grid.append(card);
  }
}

function makeApi(game) {
  return {
    setScore(value) {
      hudScore.textContent = String(value);
    },
    getBest() {
      return store.get(bestKey(game.id), null);
    },
    submit(value) {
      if (!Number.isFinite(value)) return;
      const previous = store.get(bestKey(game.id), null);
      const better = previous === null || (game.lowerIsBetter ? value < previous : value > previous);
      if (!better) return;
      store.set(bestKey(game.id), value);
      hudBest.textContent = `${value}${game.unit}`;
      const card = grid.querySelector(`.card[data-game="${game.id}"] .card__best`);
      if (card) card.textContent = `${game.bestLabel}: ${value}${game.unit}`;
      hudBest.classList.add("is-best");
      clearTimeout(bestFlashTimer);
      bestFlashTimer = setTimeout(() => hudBest.classList.remove("is-best"), 1200);
    },
  };
}

function destroyActive() {
  if (activeInstance && typeof activeInstance.destroy === "function") {
    try {
      activeInstance.destroy();
    } catch (error) {
      console.error("Could not close game cleanly", error);
    }
  }
  activeInstance = null;
  screen.innerHTML = "";
}

function showStage(game) {
  stageIndex.textContent = game.no;
  stageTitle.textContent = game.title;
  stageGoal.textContent = game.goal;
  stageControls.innerHTML = game.controls.map((line) => `<li>${line}</li>`).join("");
  hudScoreLabel.textContent = game.scoreLabel;
  hudBestLabel.textContent = game.bestLabel;
  hudScore.textContent = "0";
  const best = store.get(bestKey(game.id), null);
  hudBest.textContent = best === null ? "—" : `${best}${game.unit}`;
  hudBest.classList.remove("is-best");
  stage.hidden = false;
}

async function openGame(id, { updateHash = true } = {}) {
  const game = GAMES.find((entry) => entry.id === id);
  if (!game) {
    closeStage({ updateHash: false });
    return;
  }
  if (activeGame === game && activeInstance) {
    stage.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
    return;
  }

  destroyActive();
  activeGame = game;
  showStage(game);

  try {
    const module = await import(`./games/${game.id}.js`);
    if (activeGame !== game) return;
    activeInstance = module.create(screen, makeApi(game));
    restartBtn.onclick = () => {
      if (activeInstance && typeof activeInstance.restart === "function") activeInstance.restart();
    };
  } catch (error) {
    console.error(error);
    screen.innerHTML = '<p class="load-error">This cabinet is out of order. Reload the page and try again.</p>';
  }

  if (updateHash && location.hash !== `#play=${game.id}`) {
    history.pushState(null, "", `#play=${game.id}`);
  }
  stage.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
}

function closeStage({ updateHash = true } = {}) {
  destroyActive();
  activeGame = null;
  stage.hidden = true;
  if (updateHash && location.hash) history.pushState(null, "", "#catalogue");
  document.querySelector("#catalogue").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
}

function routeFromHash() {
  const match = location.hash.match(/^#play=([a-z0-9]+)/i);
  if (match) {
    openGame(match[1].toLowerCase(), { updateHash: false });
    return;
  }
  if (!stage.hidden) {
    destroyActive();
    activeGame = null;
    stage.hidden = true;
  }
}

randomBtn.addEventListener("click", () => {
  const others = GAMES.filter((game) => game !== activeGame);
  const pick = others[Math.floor(Math.random() * others.length)];
  location.hash = `#play=${pick.id}`;
});

closeBtn.addEventListener("click", () => closeStage());

window.addEventListener("hashchange", routeFromHash);

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !stage.hidden) {
    if (document.activeElement && typeof document.activeElement.blur === "function") {
      document.activeElement.blur();
    }
    closeStage();
  }
});

renderCatalogue();
routeFromHash();
