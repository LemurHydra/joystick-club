/* Joystick Club — game library, cabinet router, shared score handling */

const GAMES = [
  {
    id: "snake",
    no: "01",
    title: "Worm Run",
    kind: "Arcade",
    era: "1976",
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
    era: "2014",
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
    era: "1976",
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
    kind: "Puzzle",
    era: "1959",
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
    kind: "Puzzle",
    era: "1989",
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
    kind: "Arcade",
    era: "1972",
    blurb: "Beat the house paddle to seven. The machine does not get tired.",
    goal: "First to seven points wins the match. The ball speeds up on every rally and the house paddle learns your angles.",
    controls: ["Mouse or arrow keys move your paddle", "Space serves the next ball", "Seven points takes the match"],
    scoreLabel: "Your points",
    bestLabel: "Matches won",
    lowerIsBetter: false,
    unit: "",
  },
  {
    id: "tetris",
    no: "07",
    title: "Falling Blocks",
    kind: "Arcade",
    era: "1984",
    blurb: "Stack the falling shapes and clear full lines before the pile reaches the top.",
    goal: "Shapes fall one square at a time. Fill a whole row to clear it. The game speeds up as you clear more lines. Game over when a new shape cannot enter the board.",
    controls: ["Left and right arrows move the shape", "Up arrow rotates, down arrow soft drops", "Space drops the shape all the way"],
    scoreLabel: "Score",
    bestLabel: "Best score",
    lowerIsBetter: false,
    unit: "",
  },
  {
    id: "invaders",
    no: "08",
    title: "Invaders",
    kind: "Arcade",
    era: "1978",
    blurb: "A formation of aliens is walking down the screen. Shoot them before they land.",
    goal: "Clear all twenty-eight aliens without losing three lives. The formation speeds up as its numbers thin out, and the aliens shoot back.",
    controls: ["Left and right arrows steer the ship", "Space fires, or use the fire button", "Touch buttons appear on a phone"],
    scoreLabel: "Score",
    bestLabel: "Best score",
    lowerIsBetter: false,
    unit: "",
  },
  {
    id: "flappy",
    no: "09",
    title: "Cave Flap",
    kind: "Arcade",
    era: "2013",
    blurb: "One button, endless cave walls, and a bird with no sense of self-preservation.",
    goal: "Tap or press space to flap upward. Gravity does the rest. Every wall you pass is a point. Touch a wall, the ceiling or the floor and the run ends.",
    controls: ["Space, click or tap to flap", "Gravity pulls the bird down between flaps", "Pass a wall to score"],
    scoreLabel: "Walls passed",
    bestLabel: "Best run",
    lowerIsBetter: false,
    unit: "",
  },
  {
    id: "tron",
    no: "10",
    title: "Light Cycles",
    kind: "Arcade",
    era: "1982",
    blurb: "Two light cycles, one grid, and walls that never disappear.",
    goal: "Steer your cycle so the house cycle hits a wall or a trail before you do. You cannot stop and you cannot reverse. Every round you survive is a point.",
    controls: ["Arrow keys or WASD to turn", "Touching any trail or wall ends the round", "First to make the house crash wins"],
    scoreLabel: "Rounds won",
    bestLabel: "Best run",
    lowerIsBetter: false,
    unit: "",
  },
  {
    id: "lightsout",
    no: "11",
    title: "Blackout",
    kind: "Puzzle",
    era: "1995",
    blurb: "Every press flips a cross of lights. Turn the whole board dark.",
    goal: "Pressing a square toggles it and its four neighbours. Start from a scrambled board and switch everything off in as few presses as you can.",
    controls: ["Click a square to toggle it and its neighbours", "The board starts scrambled but always solvable", "Fewer presses is a better score"],
    scoreLabel: "Presses",
    bestLabel: "Fewest presses",
    lowerIsBetter: true,
    unit: "",
  },
  {
    id: "slide15",
    no: "12",
    title: "Slide Fifteen",
    kind: "Puzzle",
    era: "1880",
    blurb: "Fifteen numbered tiles, one empty space, and a very old argument with your patience.",
    goal: "Slide tiles into the empty space until the numbers read 1 to 15 in order, with the gap in the bottom right corner. Fewer moves is better.",
    controls: ["Click or tap a tile next to the gap", "Only tiles beside the empty space move", "Restart deals a fresh shuffle"],
    scoreLabel: "Moves",
    bestLabel: "Fewest moves",
    lowerIsBetter: true,
    unit: "",
  },
  {
    id: "hanoi",
    no: "13",
    title: "Towers of Hanoi",
    kind: "Puzzle",
    era: "1883",
    blurb: "Move the whole tower to the last peg without stacking a big disk on a small one.",
    goal: "Move all six disks from the left peg to the right peg. Only one disk moves at a time and a disk can never sit on a smaller one. The perfect run is 63 moves.",
    controls: ["Click a peg to pick up its top disk", "Click another peg to drop it", "Bigger disks cannot cover smaller ones"],
    scoreLabel: "Moves",
    bestLabel: "Fewest moves",
    lowerIsBetter: true,
    unit: "",
  },
  {
    id: "tictactoe",
    no: "14",
    title: "Three In A Row",
    kind: "Strategy",
    era: "1300 BC",
    blurb: "Noughts and crosses against a machine that has played this game a few million times.",
    goal: "You are X and move first. Get three of your marks in a line. The house plays O, usually well but not always perfectly. A draw is a draw.",
    controls: ["Click a square to place your X", "Three in a line wins", "Restart clears the grid"],
    scoreLabel: "Wins",
    bestLabel: "Best streak",
    lowerIsBetter: false,
    unit: "",
  },
  {
    id: "wordle",
    no: "15",
    title: "Five Letters",
    kind: "Word",
    era: "2021",
    blurb: "Six guesses to find a five-letter word. Each guess tells you how close you are.",
    goal: "Type a five-letter word and press enter. Blue means right letter, right place. Yellow means right letter, wrong place. Find the word in six guesses.",
    controls: ["Type on your keyboard or the on-screen keys", "Enter submits, backspace deletes", "Colours after each guess are your clue"],
    scoreLabel: "Guesses",
    bestLabel: "Fewest guesses",
    lowerIsBetter: true,
    unit: "",
  },
  {
    id: "hangman",
    no: "16",
    title: "Hangman",
    kind: "Word",
    era: "1890",
    blurb: "Guess the hidden word one letter at a time. Six mistakes and the drawing is done.",
    goal: "Every correct letter fills in the word. Every wrong letter adds a line to the drawing. Solve the word before the sixth mistake.",
    controls: ["Click a letter to guess it", "Six wrong letters ends the word", "Restart picks a new word"],
    scoreLabel: "Words solved",
    bestLabel: "Best session",
    lowerIsBetter: false,
    unit: "",
  },
  {
    id: "reaction",
    no: "17",
    title: "Quick Draw",
    kind: "Reflex",
    era: "2004",
    blurb: "Wait for green, then click as fast as humanly possible. Five rounds, one average.",
    goal: "The pad turns green after a random wait. Click the moment it does. Clicking early adds a penalty. Your score is the average of five rounds in milliseconds.",
    controls: ["Click the pad when it turns green", "Early clicks cost you time", "Five rounds make one score"],
    scoreLabel: "Last time",
    bestLabel: "Best average",
    lowerIsBetter: true,
    unit: "ms",
  },
  {
    id: "whack",
    no: "18",
    title: "Mole Rush",
    kind: "Reflex",
    era: "1976",
    blurb: "Thirty seconds, nine holes, and a mole with terrible timing.",
    goal: "Moles pop up for a moment at a time. Hit as many as you can in thirty seconds. A hit is a point; a miss costs you nothing but pride.",
    controls: ["Click or tap a mole to score", "Moles stay up for a moment only", "Thirty seconds on the clock"],
    scoreLabel: "Hits",
    bestLabel: "Best score",
    lowerIsBetter: false,
    unit: "",
  },
  {
    id: "blackjack",
    no: "19",
    title: "Twenty-One",
    kind: "Card",
    era: "1700",
    blurb: "Beat the dealer to twenty-one without going over. No chips, no house edge, no excuses.",
    goal: "Get closer to 21 than the dealer without busting. Face cards count ten, aces count one or eleven. Dealer draws to 17. Your score is your longest win streak.",
    controls: ["Hit takes another card", "Stand ends your turn", "Next round deals again"],
    scoreLabel: "Win streak",
    bestLabel: "Best streak",
    lowerIsBetter: false,
    unit: "",
  },
  {
    id: "simon",
    no: "20",
    title: "Follow the Lights",
    kind: "Reflex",
    era: "1978",
    blurb: "Four pads, one growing pattern. Watch, repeat, and hope your memory holds.",
    goal: "The machine lights the pads in order. Repeat the pattern exactly. Every round adds one more light and speeds the sequence up. One wrong pad ends the run.",
    controls: ["Watch the pads light up in order", "Click or tap them back in the same order", "Patterns get longer every round"],
    scoreLabel: "Rounds cleared",
    bestLabel: "Best run",
    lowerIsBetter: false,
    unit: "",
  },
  {
    id: "mastermind",
    no: "21",
    title: "Crack the Code",
    kind: "Puzzle",
    era: "1970",
    blurb: "Six colours, four slots, ten guesses. Work out the hidden code from the clues.",
    goal: "Place four colours, then lock the guess. A filled mark means right colour in the right slot. A hollow mark means right colour, wrong slot. Break the code in as few guesses as possible.",
    controls: ["Click a colour to fill the next slot", "Click a slot to clear it", "Lock the guess to score the clue"],
    scoreLabel: "Guesses",
    bestLabel: "Fewest guesses",
    lowerIsBetter: true,
    unit: "",
  },
  {
    id: "connect4",
    no: "22",
    title: "Four In A Row",
    kind: "Strategy",
    era: "1974",
    blurb: "Drop discs and line up four before the house does. The house blocks, usually.",
    goal: "Click a column to drop your disc. First to four in a line — across, down or diagonal — wins. The house takes any winning move and blocks yours.",
    controls: ["Click a column to drop a disc", "Four in any line wins", "Restart clears the board"],
    scoreLabel: "Wins",
    bestLabel: "Best streak",
    lowerIsBetter: false,
    unit: "",
  },
  {
    id: "typing",
    no: "23",
    title: "Typing Sprint",
    kind: "Word",
    era: "1874",
    blurb: "Sixty seconds of ordinary words. Your score is words per minute.",
    goal: "Type each word shown and press space to move on. Accuracy matters as much as speed: a missed word costs time. Score is words per minute.",
    controls: ["Start typing to begin the clock", "Space accepts a correct word", "Sixty seconds makes one score"],
    scoreLabel: "Words per minute",
    bestLabel: "Best WPM",
    lowerIsBetter: false,
    unit: "",
  },
  {
    id: "lander",
    no: "24",
    title: "Moon Lander",
    kind: "Arcade",
    era: "1969",
    blurb: "Limited fuel, heavy gravity, and a pad the size of a postage stamp.",
    goal: "Tilt the lander with left and right, fire the engine with up. Set down on the lit pad slowly and upright. Touch down wrong and the dust gets a new crater.",
    controls: ["Left and right arrows tilt the lander", "Up arrow fires the engine, burning fuel", "Land slow, upright and on the pad"],
    scoreLabel: "Landings",
    bestLabel: "Best run",
    lowerIsBetter: false,
    unit: "",
  },
  {
    id: "asteroids",
    no: "25",
    title: "Rock Field",
    kind: "Arcade",
    era: "1979",
    blurb: "Turn, thrust, shoot. Big rocks split into smaller, faster ones.",
    goal: "Clear every rock from the field. Big rocks split into two smaller ones, and smaller rocks score more. Three ships, endless waves.",
    controls: ["Left and right arrows turn the ship", "Up arrow thrusts, space fires", "Big rocks split when hit"],
    scoreLabel: "Score",
    bestLabel: "Best score",
    lowerIsBetter: false,
    unit: "",
  },
];

const CATEGORIES = ["All", "Arcade", "Puzzle", "Word", "Reflex", "Strategy", "Card"];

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
const filtersEl = document.querySelector("#filters");
const countEl = document.querySelector("#catalogueCount");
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
let activeFilter = "All";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function bestText(game, best) {
  return best === null ? "No best yet" : `${game.bestLabel}: ${best}${game.unit}`;
}

function renderCatalogue() {
  grid.innerHTML = "";
  const list = GAMES.filter((game) => activeFilter === "All" || game.kind === activeFilter);
  for (const game of list) {
    const best = store.get(bestKey(game.id), null);
    const card = document.createElement("a");
    card.className = "card";
    card.href = `#play=${game.id}`;
    card.dataset.game = game.id;
    card.innerHTML = `
      <div class="card__top">
        <span class="card__no">${game.no}</span>
        <span class="card__year">${game.era}</span>
      </div>
      <h3 class="card__title">${game.title}</h3>
      <p class="card__blurb">${game.blurb}</p>
      <div class="card__foot">
        <span class="card__kind">${game.kind}</span>
        <span class="card__best">${bestText(game, best)}</span>
      </div>`;
    grid.append(card);
  }
  countEl.textContent = `${String(list.length).padStart(2, "0")} open`;
}

function renderFilters() {
  for (const category of CATEGORIES) {
    const count = category === "All" ? GAMES.length : GAMES.filter((game) => game.kind === category).length;
    if (!count) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "filter";
    button.dataset.category = category;
    button.setAttribute("aria-pressed", String(category === activeFilter));
    button.innerHTML = `${category}<span>${count}</span>`;
    button.addEventListener("click", () => {
      activeFilter = category;
      for (const chip of filtersEl.querySelectorAll(".filter")) {
        chip.setAttribute("aria-pressed", String(chip.dataset.category === category));
      }
      renderCatalogue();
    });
    filtersEl.append(button);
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
  const pool = activeFilter === "All" ? GAMES : GAMES.filter((game) => game.kind === activeFilter);
  const others = pool.filter((game) => game !== activeGame);
  const pick = (others.length ? others : pool)[Math.floor(Math.random() * (others.length || pool.length))];
  if (pick) location.hash = `#play=${pick.id}`;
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

renderFilters();
renderCatalogue();
routeFromHash();
