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
airport blanket captain diamond dwarves emperor feather glacier harvest jasmine kingdom lantern machine neutral octopus pilgrim quality rainbow station thunder uniform village weather zephyr
adventure billion carriage dolphin elegant fantasy gateway holiday instant journey kitchen lantern meadow number orchard pattern quarter reaction scholar texture upward villages
absolute birthday calendar daughter elephant festival generate hospital incident junction keyboard language mountain notebook obstacle platform question register sentence treasure umbrella vacation workshop
`.split(/\s+/).filter((word) => word.length >= 4 && word.length <= 9);

const POOL = "eeeeaaaaiiiiooouunnnnrrrsssstttllllcccddggbbmmppffhhvvwwyykkjjxqz";

const SECONDS = 60;

function counts(text) {
  const map = new Map();
  for (const ch of text) map.set(ch, (map.get(ch) || 0) + 1);
  return map;
}

function canMake(word, tiles) {
  const have = counts(tiles.join(""));
  const need = counts(word);
  for (const [ch, n] of need) if ((have.get(ch) || 0) < n) return false;
  return true;
}

function buildRound() {
  for (let attempt = 0; attempt < 160; attempt += 1) {
    const letters = [];
    for (let i = 0; i < 9; i += 1) letters.push(POOL[Math.floor(Math.random() * POOL.length)]);
    const vowels = letters.filter((ch) => "aeiou".includes(ch)).length;
    if (vowels < 3 || vowels > 5) continue;
    const findable = WORDS.filter((word) => canMake(word, letters));
    if (findable.length >= 12) return { letters, findable };
  }
  const letters = "traeslino".split("");
  return { letters, findable: WORDS.filter((word) => canMake(word, letters)) };
}

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "ltr";
  wrap.innerHTML = `
    <div class="ltr-stats">
      <span class="ltr-stat"><span>Time</span><strong data-time>60</strong></span>
      <span class="ltr-stat"><span>Longest</span><strong data-best>0</strong></span>
      <span class="ltr-stat"><span>Words</span><strong data-words>0</strong></span>
    </div>
    <div class="ltr-tiles" data-tiles></div>
    <form class="ltr-form">
      <input class="ltr-input" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Your word" placeholder="BUILD A WORD" />
      <div class="ltr-actions">
        <button type="submit" class="btn btn--primary">Use word</button>
        <button type="button" class="btn" data-action="clear">Clear</button>
      </div>
    </form>
    <ul class="ltr-found" data-found aria-label="Words you found"></ul>
    <p class="ltr-flash" data-flash aria-live="polite"></p>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const tilesEl = wrap.querySelector("[data-tiles]");
  const input = wrap.querySelector(".ltr-input");
  const form = wrap.querySelector(".ltr-form");
  const foundEl = wrap.querySelector("[data-found]");
  const flashEl = wrap.querySelector("[data-flash]");
  const timeEl = wrap.querySelector("[data-time]");
  const bestEl = wrap.querySelector("[data-best]");
  const wordsEl = wrap.querySelector("[data-words]");

  let round = buildRound();
  let best = 0;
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

  function paintTiles() {
    tilesEl.innerHTML = "";
    round.letters.forEach((letter, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "ltr-tile";
      button.dataset.index = String(index);
      button.textContent = letter.toUpperCase();
      tilesEl.append(button);
    });
  }

  function paint() {
    timeEl.textContent = String(Math.max(left, 0));
    bestEl.textContent = String(best);
    wordsEl.textContent = String(found.length);
    api.setScore(best);
    foundEl.innerHTML = "";
    for (const word of found) {
      const li = document.createElement("li");
      li.className = "ltr-word";
      li.textContent = `${word.toUpperCase()} (${word.length})`;
      foundEl.append(li);
    }
  }

  function finish() {
    if (!running) return;
    running = false;
    clearInterval(clock);
    api.submit(best);
    overlay.show({
      titleText: "Time",
      copyText: best
        ? `Longest word: ${best} letters. ${found.length} word${found.length === 1 ? "" : "s"} found.`
        : "No words this round. Try a longer one next time.",
      action: "New letters",
      onAction: start,
    });
  }

  function use(raw) {
    if (!running) return;
    const word = raw.trim().toLowerCase();
    if (word.length < 4) {
      flash("Four letters or more");
      return;
    }
    if (!WORDS.includes(word)) {
      flash("Not in the word list");
      return;
    }
    if (!canMake(word, round.letters)) {
      flash("Those letters are not on the table");
      return;
    }
    if (found.includes(word)) {
      flash("Already found");
      return;
    }
    found.push(word);
    if (word.length > best) best = word.length;
    input.value = "";
    paint();
    flash(word.length >= 6 ? "Long one!" : "Good word", true);
  }

  function start() {
    clearInterval(clock);
    clearTimeout(flashTimer);
    round = buildRound();
    best = 0;
    found = [];
    left = SECONDS;
    running = true;
    input.value = "";
    flashEl.textContent = "";
    paintTiles();
    paint();
    overlay.hide();
    clock = setInterval(() => {
      left -= 1;
      paint();
      if (left <= 0) finish();
    }, 1000);
    input.focus();
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    use(input.value);
  });

  wrap.addEventListener("click", (event) => {
    const tile = event.target.closest(".ltr-tile");
    if (tile) {
      input.value += tile.textContent.toLowerCase();
      input.focus();
      return;
    }
    if (event.target.closest('[data-action="clear"]')) {
      input.value = "";
      input.focus();
    }
  });

  paintTiles();
  paint();

  overlay.show({
    titleText: "Letter Round",
    copyText: "Nine letters, sixty seconds. Type the longest single word you can build from them. Four letters minimum.",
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
