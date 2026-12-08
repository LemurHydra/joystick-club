import { makeOverlay } from "./shared.js";

const WORDS = `able acid aged also area army aunt auto away baby back ball band bank barn base
bath bear beat beer bell belt bend best bike bill bird blow blue boat body bold bomb bond bone
book boot born boss both bowl bulk burn busy cake call calm came camp card care case cash cast
cell chat chip city club coal coat code cold come cook cool cope copy core corn cost crew crop
dark data date dawn days dead deal dean dear debt deed deep deny desk dial diet disc dish dock
does done door dose down draw drew drop drug drum dual duck dull dust duty each earn ease east
easy edge else even ever exam exit face fact fail fair fall farm fast fate fear feed feel feet
fell felt file fill film find fine fire firm fish five flat flow food foot ford form fort four
free from fuel full fund gain game gate gave gear gift girl give glad goal goes gold golf gone
good gray grew grow gulf hair half hall hand hang hard harm hate have head hear heat held hell
help here hero high hill hire hold hole holy home hope host hour huge hung hunt hurt idea inch
into iron item jack jane jean john join jump jury just keen keep kent kept kick kill kind king
knee knew know lack lady laid lake land lane last late lawn lead leaf lean left less life lift
like line link list live load loan lock logo long look loss lost love luck made mail main make
male many mark mass matt meal mean meat meet menu mile milk mill mind mine miss mode mood moon
more most move much must name navy near neck need news next nice nick nine none noon nose note
noun okay once only onto open oral over pace pack page paid pain pair palm park part pass past
path peak pick pink pipe plan play plot plug plus poet pool poor port post pull pure push race
rail rain rank rare rate read real rear rely rent rest rice rich ride ring rise risk road rock
role roll roof room root rope rose rule rush safe said sake sale salt same sand save seat seed
seek seem seen self sell send sent sept sets ship shop shot show shut sick side sign site size
skin slip slow snow soft soil sold sole some song soon sort soul spot star stay step stop such
suit sure take tale talk tall tank tape task team tech tell tend term test text than that them
then they thin this thus tide time tiny told toll tone took tool tops torn tour town tree trim
trip true tune turn twin type unit upon urge used user vary vast very view vote wage wait wake
walk wall want ward warm wash wave ways weak wear week well went were west what when whom wide
wife wild will wind wine wing wire wise wish with wood word wore work yard yeah year your zero
zone`.split(/\s+/);

const FOUR = WORDS.filter((word) => word.length === 4);
const SET = new Set(FOUR);

function neighbours(word) {
  const out = [];
  for (const other of FOUR) {
    if (other === word) continue;
    let diff = 0;
    for (let i = 0; i < 4; i += 1) {
      if (word[i] !== other[i]) {
        diff += 1;
        if (diff > 1) break;
      }
    }
    if (diff === 1) out.push(other);
  }
  return out;
}

function explore(start) {
  const dist = new Map([[start, 0]]);
  const prev = new Map();
  const queue = [start];
  while (queue.length) {
    const word = queue.shift();
    const d = dist.get(word);
    if (d >= 5) continue;
    for (const next of neighbours(word)) {
      if (dist.has(next)) continue;
      dist.set(next, d + 1);
      prev.set(next, word);
      queue.push(next);
    }
  }
  return { dist, prev };
}

function buildPuzzle() {
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const start = FOUR[Math.floor(Math.random() * FOUR.length)];
    const { dist, prev } = explore(start);
    const targets = [...dist.entries()].filter(([word, d]) => d >= 3 && d <= 4 && word !== start);
    if (!targets.length) continue;
    const [target] = targets[Math.floor(Math.random() * targets.length)];
    const solution = [target];
    let cursor = target;
    while (cursor !== start) {
      cursor = prev.get(cursor);
      if (!cursor) break;
      solution.unshift(cursor);
    }
    if (solution[0] !== start) continue;
    return { start, target, solution, optimum: solution.length - 1 };
  }
  return { start: "cold", target: "warm", solution: ["cold", "cord", "card", "ward", "warm"], optimum: 4 };
}

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "wld";
  wrap.innerHTML = `
    <p class="wld-status" data-status>Press start</p>
    <div class="wld-goal">
      <span class="wld-word" data-start>—</span>
      <span class="wld-arrow">→</span>
      <span class="wld-word" data-target>—</span>
    </div>
    <ol class="wld-path" data-path aria-label="Your ladder"></ol>
    <form class="wld-form">
      <input class="wld-input" type="text" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Your next word" placeholder="TYPE" />
      <button type="submit" class="btn btn--primary">Step</button>
      <button type="button" class="btn" data-action="hint">Hint +3</button>
    </form>
    <p class="wld-flash" data-flash aria-live="polite"></p>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const statusEl = wrap.querySelector("[data-status]");
  const startEl = wrap.querySelector("[data-start]");
  const targetEl = wrap.querySelector("[data-target]");
  const pathEl = wrap.querySelector("[data-path]");
  const input = wrap.querySelector(".wld-input");
  const form = wrap.querySelector(".wld-form");
  const flashEl = wrap.querySelector("[data-flash]");

  let puzzle = buildPuzzle();
  let path = [];
  let moves = 0;
  let hints = 0;
  let won = false;
  let flashTimer = 0;

  function flash(text, good) {
    flashEl.textContent = text;
    flashEl.classList.toggle("is-good", Boolean(good));
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      flashEl.textContent = "";
    }, 2200);
  }

  function paint() {
    startEl.textContent = puzzle.start.toUpperCase();
    targetEl.textContent = puzzle.target.toUpperCase();
    pathEl.innerHTML = "";
    for (const word of path) {
      const li = document.createElement("li");
      li.className = "wld-step";
      li.textContent = word.toUpperCase();
      pathEl.append(li);
    }
    statusEl.textContent = won ? "Ladder complete" : `Moves ${moves}`;
    api.setScore(moves);
  }

  function finish() {
    won = true;
    paint();
    api.submit(moves);
    overlay.show({
      titleText: "Ladder complete",
      copyText: `${moves} moves${hints ? ` (${hints} hint${hints === 1 ? "" : "s"})` : ""}. Shortest route is ${puzzle.optimum}. Fewer moves is the score.`,
      action: "New ladder",
      onAction: reset,
    });
  }

  function submitWord(raw) {
    if (won) return;
    const word = raw.trim().toLowerCase();
    if (word.length !== 4) {
      flash("Four letters, please");
      return;
    }
    if (!SET.has(word)) {
      flash("Not in the word list");
      return;
    }
    const last = path[path.length - 1];
    let diff = 0;
    for (let i = 0; i < 4; i += 1) if (word[i] !== last[i]) diff += 1;
    if (diff !== 1) {
      flash("Change exactly one letter");
      return;
    }
    if (path.includes(word)) {
      flash("Already on the ladder");
      return;
    }
    path.push(word);
    moves += 1;
    input.value = "";
    paint();
    if (word === puzzle.target) finish();
    else flash("Good step", true);
  }

  function nextStep(from) {
    const prev = new Map([[from, null]]);
    const queue = [from];
    while (queue.length) {
      const word = queue.shift();
      if (word === puzzle.target) break;
      for (const next of neighbours(word)) {
        if (prev.has(next)) continue;
        prev.set(next, word);
        queue.push(next);
      }
    }
    if (!prev.has(puzzle.target)) return null;
    let cursor = puzzle.target;
    while (prev.get(cursor) && prev.get(cursor) !== from) cursor = prev.get(cursor);
    return prev.get(cursor) === from ? cursor : null;
  }

  function hint() {
    if (won) return;
    const from = path[path.length - 1];
    const next = nextStep(from);
    if (!next) return;
    path.push(next);
    moves += 3;
    hints += 1;
    paint();
    if (next === puzzle.target) finish();
  }

  function reset() {
    puzzle = buildPuzzle();
    path = [puzzle.start];
    moves = 0;
    hints = 0;
    won = false;
    input.value = "";
    flashEl.textContent = "";
    overlay.hide();
    paint();
    input.focus();
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    submitWord(input.value);
  });

  wrap.addEventListener("click", (event) => {
    const hintBtn = event.target.closest('[data-action="hint"]');
    if (hintBtn) hint();
  });

  overlay.show({
    titleText: "Word Ladder",
    copyText: "Walk from the first word to the last, changing one letter at a time. Every rung must be a real four-letter word.",
    action: "Start climbing",
    onAction: reset,
  });

  path = [puzzle.start];
  paint();

  return {
    restart() {
      reset();
    },
    destroy() {
      clearTimeout(flashTimer);
      root.innerHTML = "";
    },
  };
}
