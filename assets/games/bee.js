import { makeOverlay } from "./shared.js";

const WORDS = `able acid aged also area army aunt auto away baby back ball band bank barn base
bath bear beat beer bell belt bend best bike bill bird blow blue boat body bold bomb bond bone
book boot born boss both bowl bulk burn busy cake call calm came camp card care case cash cast
cell chat chip city club coal coat code cold come cook cool cope copy core corn cost crew crop
dark data date dawn dead deal dear debt deed deep deny desk dial diet disc dish dock does done
door dose down draw drew drop drug drum dual duck dull dust duty each earn ease east easy edge
else even ever exam exit face fact fail fair fall farm fast fate fear feed feel feet fell felt
file fill film find fine fire firm fish five flat flow food foot ford form fort four free from
fuel full fund gain game gate gave gear gift girl give glad goal goes gold golf gone good gray
grew grow gulf hair half hall hand hang hard harm hate have head hear heat held hell help here
hero high hill hire hold hole holy home hope host hour huge hung hunt hurt idea inch into iron
item jack jane jean john join jump jury just keen keep kent kept kick kill kind king knee knew
know lack lady laid lake land lane last late lawn lead leaf lean left less life lift like line
link list live load loan lock logo long look loss lost love luck made mail main make male many
mark mass matt meal mean meat meet menu mile milk mill mind mine miss mode mood moon more most
move much must name navy near neck need news next nice nick nine none noon nose note noun okay
once only onto open oral over pace pack page paid pain pair palm park part pass past path peak
pick pink pipe plan play plot plug plus poet pool poor port post pull pure push race rail rain
rank rare rate read real rear rely rent rest rice rich ride ring rise risk road rock role roll
roof room root rope rose rule rush safe said sake sale salt same sand save seat seed seek seem
seen self sell send sent sept sets ship shop shot show shut sick side sign site size skin slip
slow snow soft soil sold sole some song soon sort soul spot star stay step stop such suit sure
take tale talk tall tank tape task team tech tell tend term test text than that them then they
thin this thus tide time tiny told toll tone took tool tops torn tour town tree trim trip true
tune turn twin type unit upon urge used user vary vast very view vote wage wait wake walk wall
want ward warm wash wave ways weak wear week well went were west what when whom wide wife wild
will wind wine wing wire wise wish with wood word wore work yard yeah year your zero zone
planet garden rocket silver goblin puzzle candle winter marble forest pirate castle guitar monkey cactus dragon bridge jungle meadow signal tunnel velvet wizard basket copper fabric galaxy hunter island kitten ladder magnet nectar orange pepper quiver ribbon saddle temple urchin valley walnut yellow anchor bubble camera dinner engine fossil ginger hollow insect jacket kettle muffin needle oyster pickle quartz ranger sprint trophy umpire violin wander zenith
airport blanket captain diamond emperor feather glacier harvest jasmine kingdom lantern machine neutral octopus pilgrim quality rainbow station thunder uniform village weather
adventure billion carriage dolphin elegant fantasy gateway holiday instant journey kitchen number orchard pattern quarter reaction scholar texture upward
absolute birthday calendar daughter elephant festival generate hospital incident junction keyboard language mountain notebook obstacle platform question register sentence treasure umbrella vacation workshop
`.split(/\s+/).filter((word) => word.length >= 4 && word.length <= 8);

const SEEDS = ["cabinet", "picture", "monster", "harmony", "jackets", "vampire", "dolphin", "ketchup", "goblins", "whisper", "triples", "buckets", "granite", "musical", "harvest", "lantern", "blanket", "captain", "diamond", "octopus", "pilgrim", "quality", "rainbow", "station", "thunder", "uniform", "village", "weather", "scholar", "texture"];

const SECONDS = 90;

function counts(text) {
  const map = new Map();
  for (const ch of text) map.set(ch, (map.get(ch) || 0) + 1);
  return map;
}

function canMake(word, letters) {
  const have = counts(letters.join(""));
  const need = counts(word);
  for (const [ch, n] of need) if ((have.get(ch) || 0) < n) return false;
  return true;
}

function pointsFor(word, letters) {
  const base = word.length === 4 ? 1 : word.length === 5 ? 2 : word.length === 6 ? 3 : 5;
  const pangram = [...new Set(letters)].every((ch) => word.includes(ch));
  return base + (pangram ? 7 : 0);
}

function buildPuzzle() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const seed = SEEDS[Math.floor(Math.random() * SEEDS.length)];
    const letters = seed.split("").sort(() => Math.random() - 0.5);
    const center = letters[Math.floor(Math.random() * letters.length)];
    const findable = WORDS.filter((word) => word.includes(center) && canMake(word, letters));
    if (findable.length >= 5) return { letters, center, findable };
  }
  const letters = "cabinet".split("");
  return { letters, center: "a", findable: WORDS.filter((word) => word.includes("a") && canMake(word, letters)) };
}

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "bee";
  wrap.innerHTML = `
    <div class="bee-stats">
      <span class="bee-stat"><span>Time</span><strong data-time>90</strong></span>
      <span class="bee-stat"><span>Points</span><strong data-points>0</strong></span>
      <span class="bee-stat"><span>Found</span><strong data-found>0</strong></span>
    </div>
    <p class="bee-word" data-word aria-live="polite">—</p>
    <div class="bee-ring" data-ring></div>
    <div class="bee-actions">
      <button type="button" class="btn" data-action="back">Delete</button>
      <button type="button" class="btn btn--primary" data-action="enter">Enter</button>
    </div>
    <p class="bee-flash" data-flash aria-live="polite"></p>
    <ul class="bee-list" data-list aria-label="Words found"></ul>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const ringEl = wrap.querySelector("[data-ring]");
  const wordEl = wrap.querySelector("[data-word]");
  const flashEl = wrap.querySelector("[data-flash]");
  const listEl = wrap.querySelector("[data-list]");
  const timeEl = wrap.querySelector("[data-time]");
  const pointsEl = wrap.querySelector("[data-points]");
  const foundCountEl = wrap.querySelector("[data-found]");

  let puzzle = buildPuzzle();
  let typed = "";
  let points = 0;
  let found = [];
  let left = SECONDS;
  let running = false;
  let clock = 0;
  let flashTimer = 0;

  function flash(text, good) {
    flashEl.textContent = text;
    flashEl.classList.toggle("is-good", Boolean(good));
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      flashEl.textContent = "";
    }, 2200);
  }

  function paintRing() {
    ringEl.innerHTML = "";
    puzzle.letters.forEach((letter) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "bee-letter";
      if (letter === puzzle.center) button.classList.add("is-center");
      button.textContent = letter.toUpperCase();
      ringEl.append(button);
    });
  }

  function paint() {
    wordEl.textContent = typed ? typed.toUpperCase() : "—";
    timeEl.textContent = String(Math.max(left, 0));
    pointsEl.textContent = String(points);
    foundCountEl.textContent = String(found.length);
    api.setScore(points);
    listEl.innerHTML = "";
    for (const word of found) {
      const li = document.createElement("li");
      li.className = "bee-item";
      li.textContent = word.toUpperCase();
      listEl.append(li);
    }
  }

  function finish() {
    if (!running) return;
    running = false;
    clearInterval(clock);
    api.submit(points);
    overlay.show({
      titleText: "Time",
      copyText: `${points} point${points === 1 ? "" : "s"} from ${found.length} word${found.length === 1 ? "" : "s"}. The centre letter ${puzzle.center.toUpperCase()} was required every time.`,
      action: "New hive",
      onAction: start,
    });
  }

  function enter() {
    if (!running) return;
    const word = typed.toLowerCase();
    if (word.length < 4) {
      flash("Four letters minimum");
      return;
    }
    if (!word.includes(puzzle.center)) {
      flash(`Must use ${puzzle.center.toUpperCase()}`);
      return;
    }
    if (!WORDS.includes(word)) {
      flash("Not in the word list");
      return;
    }
    if (!canMake(word, puzzle.letters)) {
      flash("Those letters are not in the hive");
      return;
    }
    if (found.includes(word)) {
      flash("Already found");
      return;
    }
    found.push(word);
    points += pointsFor(word, puzzle.letters);
    typed = "";
    paint();
    const pangram = [...new Set(puzzle.letters)].every((ch) => word.includes(ch));
    flash(pangram ? "Pangram! +7" : "Nice word", true);
  }

  function addLetter(letter) {
    if (!running) return;
    if (typed.length >= 12) return;
    typed += letter;
    paint();
  }

  function start() {
    clearInterval(clock);
    clearTimeout(flashTimer);
    puzzle = buildPuzzle();
    typed = "";
    points = 0;
    found = [];
    left = SECONDS;
    running = true;
    flashEl.textContent = "";
    paintRing();
    paint();
    overlay.hide();
    clock = setInterval(() => {
      left -= 1;
      paint();
      if (left <= 0) finish();
    }, 1000);
  }

  function onKey(event) {
    if (!running) return;
    if (event.key === "Enter") {
      event.preventDefault();
      enter();
      return;
    }
    if (event.key === "Backspace") {
      event.preventDefault();
      typed = typed.slice(0, -1);
      paint();
      return;
    }
    if (/^[a-zA-Z]$/.test(event.key)) {
      addLetter(event.key.toLowerCase());
    }
  }

  ringEl.addEventListener("click", (event) => {
    const letter = event.target.closest(".bee-letter");
    if (letter) addLetter(letter.textContent.toLowerCase());
  });

  wrap.addEventListener("click", (event) => {
    if (event.target.closest('[data-action="enter"]')) enter();
    if (event.target.closest('[data-action="back"]')) {
      typed = typed.slice(0, -1);
      paint();
    }
  });

  window.addEventListener("keydown", onKey);

  paintRing();
  paint();

  overlay.show({
    titleText: "Spelling Bee",
    copyText: "Seven letters, one hive. Every word must use the centre letter and be four letters or longer. Find a word with all seven for a pangram bonus.",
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
      window.removeEventListener("keydown", onKey);
      root.innerHTML = "";
    },
  };
}
