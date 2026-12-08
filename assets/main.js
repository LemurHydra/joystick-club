/* Joystick Club — game library, cabinet router, shared score handling */

import { GAMES } from "./catalogue.js";
import { sound } from "./audio.js";

const CATEGORIES = ["All", "Arcade", "Puzzle", "Word", "Brain", "Reflex", "Strategy", "Card"];
const SAVED = "Saved";
const KEYS = { played: "jc:played", recent: "jc:recent", favs: "jc:favs", daily: "jc:daily" };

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
const searchInput = document.querySelector("#searchInput");
const recentRow = document.querySelector("#recentRow");
const emptyNote = document.querySelector("#emptyNote");
const stampGrid = document.querySelector("#stampGrid");
const stampCount = document.querySelector("#stampCount");
const dailyTitle = document.querySelector("#dailyTitle");
const dailyBlurb = document.querySelector("#dailyBlurb");
const dailyPlay = document.querySelector("#dailyPlay");
const dailyStreak = document.querySelector("#dailyStreak");
const soundToggle = document.querySelector("#soundToggle");

let activeGame = null;
let activeInstance = null;
let bestFlashTimer = 0;
let activeFilter = "All";
let query = "";
let immersive = false;
let lastScore = 0;

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const todayKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

function readList(key) {
  const value = store.get(key, []);
  return Array.isArray(value) ? value.filter((entry) => typeof entry === "string") : [];
}

function dailyGame() {
  const key = todayKey();
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) % 100003;
  return GAMES[hash % GAMES.length];
}

function isSaved(id) {
  return readList(KEYS.favs).includes(id);
}

function bestText(game, best) {
  return best === null ? "No best yet" : `${game.bestLabel}: ${best}${game.unit}`;
}

function matches(game) {
  if (activeFilter === SAVED) {
    if (!isSaved(game.id)) return false;
  } else if (activeFilter !== "All" && game.kind !== activeFilter) {
    return false;
  }
  if (!query) return true;
  return `${game.title} ${game.blurb} ${game.kind} ${game.era} ${game.id}`.toLowerCase().includes(query);
}

function renderCatalogue() {
  grid.innerHTML = "";
  const list = GAMES.filter(matches);
  for (const game of list) {
    const best = store.get(bestKey(game.id), null);
    const saved = isSaved(game.id);
    const card = document.createElement("article");
    card.className = "card";
    card.dataset.game = game.id;

    const link = document.createElement("a");
    link.className = "card__link";
    link.href = `#play=${game.id}`;
    link.innerHTML = `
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

    const fav = document.createElement("button");
    fav.type = "button";
    fav.className = "card__fav";
    fav.textContent = "\u2605";
    fav.setAttribute("aria-pressed", String(saved));
    fav.setAttribute("aria-label", `${saved ? "Remove" : "Save"} ${game.title}`);
    fav.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      toggleSaved(game.id);
    });

    card.append(link, fav);
    grid.append(card);
  }
  countEl.textContent = `${String(list.length).padStart(2, "0")} open`;
  if (emptyNote) emptyNote.hidden = list.length !== 0;
}

function renderFilters() {
  filtersEl.innerHTML = "";
  const chips = [...CATEGORIES];
  if (readList(KEYS.favs).length) chips.push(SAVED);
  for (const category of chips) {
    const count =
      category === "All"
        ? GAMES.length
        : category === SAVED
          ? readList(KEYS.favs).length
          : GAMES.filter((game) => game.kind === category).length;
    if (!count) continue;
    if (activeFilter === category && !chips.includes(category)) activeFilter = "All";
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
  if (!chips.includes(activeFilter) && activeFilter !== "All") activeFilter = "All";
}

function toggleSaved(id) {
  const favs = readList(KEYS.favs);
  const next = favs.includes(id) ? favs.filter((entry) => entry !== id) : [...favs, id];
  store.set(KEYS.favs, next);
  sound.click();
  if (!next.length && activeFilter === SAVED) activeFilter = "All";
  renderFilters();
  renderCatalogue();
}

function paintStamps() {
  const played = new Set(readList(KEYS.played));
  stampCount.textContent = `${played.size}/${GAMES.length}`;
  if (!stampGrid.childElementCount) {
    for (const game of GAMES) {
      const link = document.createElement("a");
      link.className = "stamp";
      link.dataset.game = game.id;
      link.href = `#play=${game.id}`;
      link.title = `${game.no} · ${game.title}`;
      stampGrid.append(link);
    }
  }
  for (const link of stampGrid.children) {
    const on = played.has(link.dataset.game);
    link.classList.toggle("is-on", on);
    const game = GAMES.find((entry) => entry.id === link.dataset.game);
    link.setAttribute("aria-label", `${game.title} — ${on ? "stamped" : "not played yet"}`);
  }
}

function paintRecent() {
  if (!recentRow) return;
  const recent = readList(KEYS.recent).filter((id) => GAMES.some((game) => game.id === id));
  recentRow.innerHTML = "";
  recentRow.hidden = recent.length === 0;
  if (!recent.length) return;
  const label = document.createElement("span");
  label.className = "recent__label";
  label.textContent = "Recently played";
  recentRow.append(label);
  for (const id of recent) {
    const game = GAMES.find((entry) => entry.id === id);
    const chip = document.createElement("a");
    chip.className = "chip";
    chip.href = `#play=${id}`;
    chip.textContent = game.title;
    recentRow.append(chip);
  }
}

function paintDaily() {
  if (!dailyTitle) return;
  const game = dailyGame();
  const state = store.get(KEYS.daily, { last: "", count: 0, done: "" });
  const today = todayKey();
  const days = state.count || 0;
  dailyTitle.textContent = game.title;
  dailyBlurb.textContent = game.blurb;
  dailyPlay.dataset.game = game.id;
  dailyPlay.textContent = state.done === today ? "Play it again" : "Play today's cabinet";
  if (state.done === today) {
    dailyStreak.textContent = `Today's cabinet is stamped. Streak: ${days} day${days === 1 ? "" : "s"}.`;
  } else if (days > 0) {
    dailyStreak.textContent = `Streak: ${days} day${days === 1 ? "" : "s"}. Play today's cabinet to keep it alive.`;
  } else {
    dailyStreak.textContent = "No streak yet — today's cabinet starts one.";
  }
}

function markDaily(game) {
  if (game.id !== dailyGame().id) return;
  const today = todayKey();
  const state = store.get(KEYS.daily, { last: "", count: 0, done: "" });
  if (state.done === today) return;
  const yesterday = todayKey(new Date(Date.now() - 86400000));
  const count = state.last === yesterday ? (state.count || 0) + 1 : 1;
  store.set(KEYS.daily, { last: today, count, done: today });
  paintDaily();
}

function stampGame(id) {
  const played = readList(KEYS.played);
  if (!played.includes(id)) {
    played.push(id);
    store.set(KEYS.played, played);
    paintStamps();
  }
  const recent = [id, ...readList(KEYS.recent).filter((entry) => entry !== id)].slice(0, 8);
  store.set(KEYS.recent, recent);
  paintRecent();
}

function makeApi(game) {
  return {
    setScore(value) {
      hudScore.textContent = String(value);
      if (Number.isFinite(value)) {
        if (value > lastScore) sound.tick();
        lastScore = value;
      }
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
      sound.best();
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
  lastScore = 0;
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
  sound.start();
  stampGame(game.id);
  markDaily(game);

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
  sound.click();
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
      /* phones that refuse native fullscreen keep the css layer */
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
  paintRecent();
}

function paintSound() {
  if (!soundToggle) return;
  const muted = sound.isMuted();
  soundToggle.setAttribute("aria-pressed", String(muted));
  soundToggle.textContent = muted ? "Sound off" : "Sound on";
  soundToggle.setAttribute("aria-label", muted ? "Sound is off. Turn sound on" : "Sound is on. Turn sound off");
}

randomBtn.addEventListener("click", () => {
  const pool = activeFilter === "All" || activeFilter === SAVED ? GAMES.filter(matches) : GAMES.filter(matches);
  const others = pool.filter((game) => game !== activeGame);
  const pick = (others.length ? others : pool)[Math.floor(Math.random() * (others.length || pool.length))];
  if (pick) location.hash = `#play=${pick.id}`;
});

closeBtn.addEventListener("click", () => closeStage());
fullBtn?.addEventListener("click", () => (immersive ? leaveImmersive() : enterImmersive()));
fullExitBtn?.addEventListener("click", () => leaveImmersive());
soundToggle?.addEventListener("click", () => {
  sound.toggle();
  paintSound();
});

dailyPlay?.addEventListener("click", () => {
  const id = dailyPlay.dataset.game;
  if (!id) return;
  if (location.hash === `#play=${id}`) openGame(id);
  else location.hash = `#play=${id}`;
});

searchInput?.addEventListener("input", () => {
  query = searchInput.value.trim().toLowerCase();
  renderCatalogue();
});

grid.addEventListener("keydown", (event) => {
  if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(event.key)) return;
  const links = Array.from(grid.querySelectorAll(".card__link"));
  const index = links.indexOf(document.activeElement);
  if (index < 0) return;
  const columns = getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length || 1;
  const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : event.key === "ArrowDown" ? columns : -columns;
  const next = links[index + step];
  if (next) {
    event.preventDefault();
    next.focus();
  }
});

const unlock = () => {
  sound.unlock();
  window.removeEventListener("pointerdown", unlock);
  window.removeEventListener("keydown", unlock);
};
window.addEventListener("pointerdown", unlock);
window.addEventListener("keydown", unlock);

document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && immersive) {
    immersive = false;
    paintImmersive();
  }
});

window.addEventListener("hashchange", routeFromHash);

window.addEventListener("keydown", (event) => {
  const target = event.target;
  const tag = target && target.tagName ? target.tagName.toLowerCase() : "";
  const typing = tag === "input" || tag === "textarea" || (target && target.isContentEditable);

  if (event.key === "/" && !typing) {
    event.preventDefault();
    searchInput?.focus();
    return;
  }
  if (event.key === "Escape" && target === searchInput && query) {
    event.preventDefault();
    query = "";
    searchInput.value = "";
    renderCatalogue();
    return;
  }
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
paintSound();
paintDaily();
paintStamps();
paintRecent();
renderFilters();
renderCatalogue();
routeFromHash();
