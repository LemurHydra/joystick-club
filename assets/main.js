/* Joystick Club — game library, cabinet router, shared score handling */

import { GAMES } from "./catalogue.js";

const CATEGORIES = ["All", "Arcade", "Puzzle", "Word", "Brain", "Reflex", "Strategy", "Card"];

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
const cabinetEl = document.querySelector(".cabinet");
const fullBtn = document.querySelector("#stageFull");
const fullExitBtn = document.querySelector("#stageFullExit");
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
let immersive = false;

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
  leaveImmersive();
  destroyActive();
  activeGame = null;
  stage.hidden = true;
  if (updateHash && location.hash) history.pushState(null, "", "#catalogue");
  document.querySelector("#catalogue").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
}

function paintImmersive() {
  if (cabinetEl) cabinetEl.dataset.expanded = immersive ? "true" : "false";
  document.body.classList.toggle("is-immersed", immersive);
  if (fullBtn) {
    fullBtn.textContent = immersive ? "Leave full screen" : "Full screen";
    fullBtn.setAttribute("aria-pressed", String(immersive));
  }
}

function enterImmersive() {
  if (stage.hidden) return;
  immersive = true;
  paintImmersive();
  if (cabinetEl && typeof cabinetEl.requestFullscreen === "function") {
    cabinetEl.requestFullscreen({ navigationUI: "hide" }).catch(() => {
      /* phone browsers that refuse native fullscreen keep the css layar */
    });
  }
}

function leaveImmersive() {
  if (!immersive) return;
  immersive = false;
  paintImmersive();
  if (document.fullscreenElement && typeof document.exitFullscreen === "function") {
    document.exitFullscreen().catch(() => {});
  }
}

function routeFromHash() {
  const match = location.hash.match(/^#play=([a-z0-9]+)/i);
  if (match) {
    openGame(match[1].toLowerCase(), { updateHash: false });
    return;
  }
  if (!stage.hidden) {
    leaveImmersive();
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
fullBtn?.addEventListener("click", () => (immersive ? leaveImmersive() : enterImmersive()));
fullExitBtn?.addEventListener("click", () => leaveImmersive());

document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && immersive) {
    immersive = false;
    paintImmersive();
  }
});

window.addEventListener("hashchange", routeFromHash);

window.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || stage.hidden) return;
  if (immersive) {
    event.preventDefault();
    leaveImmersive();
    return;
  }
  if (document.activeElement && typeof document.activeElement.blur === "function") {
    document.activeElement.blur();
  }
  closeStage();
});

paintImmersive();
renderFilters();
renderCatalogue();
routeFromHash();
