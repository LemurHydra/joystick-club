import { makeOverlay } from "./shared.js";

const WORDS = `about above actor admit adopt adult after again agent agree ahead alarm album
alert alike alive allow alone along alter among anger angle angry ankle apart apple apply arena
argue arise armor aroma array arrow aside asset atlas audio audit avoid awake award aware badge
baker basic basil batch beach beard beast began begin being below bench berrybirth black blade
blame blank blast blaze bleed blend bless blind block blood bloom board boast bonus boost booth
bound brain brand brave bread break breed brick bride brief bring broad broke brown brush build
built burst cabin cable camel candy canoe cargo carry carve catch cause cease chain chair chalk
charm chart chase cheap check cheek cheer chess chest chief child chill china choir chose civil
claim clash class clean clear clerk click cliff climb clock close cloth cloud clown coach coast
cobra cocoa colon color comet comic coral corny couch cough could count court cover crack craft
crane crash crate crazy cream creek crest crime crisp cross crowd crown crude crumb crush crust
curve cycle daily dairy dance dated dealt death debut decay delay delta dense depth derby desk
devil diary digit diner dirty ditch dizzy dodge doing donor doubt dozen draft drain drama drank
dream dress dried drift drill drink drive drone drove drown drum dry dull dusty dwarf eager
eagle early earth Easter eaten ebony edged eight elbow elder elect elite email empty ended enemy
enjoy enter entry equal erase error essay ether event every exact exams exist extra fable faint
fairy faith false fancy fatal fault favor feast fence ferry fetch fever field fiery fifth fifty
fight final find first flame flash fleet flesh flint float flock flood floor flour flute focus
foggy force forge forth forty forum found frame fraud fresh fried frost froze fruit fully funny
gauge ghost giant given giver glad glass gleam globe glory glove glued goose grace grade grain
grand grant grape graph grasp grass grave gravy great greed green greet grief grill grind groan
groom group grove grown guard guess guest guide guild guilt habit hairy handy happy harsh haste
hatch haunt haven heart heavy hedge hello hence herbs hobby honey honor horse hotel house hover
human humid humor hurry ideal image imply index inner input irony issue ivory jelly jewel joint
jolly judge juice jumbo karma kayak kneel knife knock known koala label labor lance large laser
later laugh layer learn lease least leave ledge legal lemon level lever light lilac limit linen
liner links lions liver lobby local lodge logic loose lorry lover lower loyal lucid lucky lunar
lunch lyric magic magma major maker mango manic maple march marsh match maybe mayor meant medal
media melon mercy merge merit merry metal meter midst might mimic miner minor minus mirth mixed
model moist money month moral mossy motor motto mound mount mourn mouse mouth movie mucus muddy
mummy mural music nasal nasty naval needy nerve never newly night noble noise north notch noted
novel nudge nurse oasis occur ocean offer often olive onion onset opera orbit order organ other
otter ought ounce outer owner oxide ozone paddy paint panel panic paper party pasta paste patch
patio pause peace peach pearl pedal penny perch petal phase phone photo piano piece piety pilot
pinch pitch pivot pixel pizza place plain plane plank plant plate plaza plead pleat pluck plumb
point polar polka porch pound power press price pride prime print prior prize probe proof proud
prove prune pulse punch pupil puppy purse quack quail quake queen query quest quick quiet quilt
quirk quota quote radar radio raise rally ranch range rapid ratio razor reach react ready realm
rebel refer reign relax relay renew repay reply rerun reset resin retro rhyme rider ridge rifle
right rigid rinse ripen risen risky rival river roast robin robot rocky rogue roman rooms roost
roots ropes rough round route royal rugby ruler rumor rural rusty saber sadly salad salon salsa
salty sandy satin sauce sauna saved savor scale scalp scarf scare scene scent scoop scope score
scorn scout scrap scrub seals seam seat sedan seize sense serum serve seven sever shade shaft
shake shall shame shape share shark sharp shave sheep sheet shelf shell shift shine shiny shirt
shock shone shore short shout shove shown shrub shrug sight silky silly since siren sixth sixty
skate skill skirt skull slate slave sleek sleep sleet slice slide slime slope small smart smash
smell smile smoke snack snail snake sneak snout snowy sober solar solid solve sonic sorry sound
south space spade spare spark speak spear speed spell spend spent spice spike spill spine spiny
spiral spoke spoon sport spray sprig squad squat stack staff stage stain stair stake stale stalk
stall stamp stand stare start state steak steal steam steel steep steer stem stern stick stiff
still sting stock stole stone stood stool store storm story stout stove strap straw stray strip
stuck study stuff stump stunt style sugar suite sunny super surge sushi swamp swarm swear sweat
sweep sweet swell swept swift swing sword syrup table taken tally tango tapir taste tasty teach
tease teeth tempo tenant tend tenor tense tenth thank theft their theme there these thick thief
thigh thing think third thorn those three threw throw thumb thump tibia tidal tiger tight timer
timid title toast today token tonal tonic tooth topic torch total touch tough towel tower toxic
trace track trade trail train trait tramp trash tread treat trend trial tribe trick tried tries
truck truly trunk trust truth tulip tumor tunic turbo tutor twice twist tying udder ultra uncle
under union unite unity until upper upset urban usage usher usual utter vague valid value valve
vapor vault vegan venue verse video vigor villa vinyl viola viper viral virus visit vista vital
vivid vocal vodka vogue voice voter vowel wagon waist waltz wander waste watch water weary weave
wedge weigh weird whale wheat wheel where which while whirl whisk white whole whose widen width
wince winds windy wiper wired wiser witch woman women world worry worse worst worth would wound
woven wrist write wrong wrote yacht yeast yield young yours youth zebra zesty
zonal`.split(/\s+/).filter((word) => word.length >= 5 && word.length <= 8 &&
/^[a-z]+$/.test(word));

const SECONDS = 60;
const ALPHABET = "abcdefghijklmnopqrstuvwxyz".split("");

function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildRound() {
  const word = WORDS[Math.floor(Math.random() * WORDS.length)];
  const positions = shuffle([...word].map((_, index) => index));
  const blanks = [];
  const used = new Set();
  for (const index of positions) {
    if (blanks.length >= 3) break;
    const ch = word[index];
    if (used.has(ch)) continue;
    if (index === 0 && blanks.length === 0 && Math.random() < 0.6) continue;
    used.add(ch);
    blanks.push(index);
    if (blanks.length >= 2 && Math.random() < 0.5) break;
  }
  for (const index of positions) {
    if (blanks.length >= 2) break;
    if (blanks.includes(index) || used.has(word[index])) continue;
    used.add(word[index]);
    blanks.push(index);
  }
  blanks.sort((a, b) => a - b);
  const missing = blanks.map((index) => word[index]);
  const distractors = [];
  while (distractors.length < 7 - missing.length) {
    const letter = ALPHABET[Math.floor(Math.random() * 26)];
    if (missing.includes(letter) || distractors.includes(letter)) continue;
    distractors.push(letter);
  }
  const bank = shuffle([...missing, ...distractors]);
  return { word, blanks, missing, bank };
}

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "msl";
  wrap.innerHTML = `
    <div class="msl-stats">
      <span class="msl-stat"><span>Time</span><strong data-time>60</strong></span>
      <span class="msl-stat"><span>Fixed</span><strong data-fixed>0</strong></span>
    </div>
    <p class="msl-word" data-word aria-live="polite"></p>
    <div class="msl-bank" data-bank></div>
    <p class="msl-flash" data-flash aria-live="polite"></p>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const wordEl = wrap.querySelector("[data-word]");
  const bankEl = wrap.querySelector("[data-bank]");
  const flashEl = wrap.querySelector("[data-flash]");
  const timeEl = wrap.querySelector("[data-time]");
  const fixedEl = wrap.querySelector("[data-fixed]");

  let round = buildRound();
  let filled = new Map();
  let usedLetters = [];
  let fixed = 0;
  let left = SECONDS;
  let running = false;
  let clock = 0;
  let flashTimer = 0;
  let locked = false;

  function flash(text, good) {
    flashEl.textContent = text;
    flashEl.classList.toggle("is-good", Boolean(good));
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      flashEl.textContent = "";
    }, 1600);
  }

  function paint() {
    timeEl.textContent = String(Math.max(left, 0));
    fixedEl.textContent = String(fixed);
    wordEl.innerHTML = "";
    [...round.word].forEach((ch, index) => {
      const slot = document.createElement("span");
      const isBlank = round.blanks.includes(index);
      if (!isBlank) {
        slot.className = "msl-slot is-given";
        slot.textContent = ch.toUpperCase();
      } else if (filled.has(index)) {
        slot.className = "msl-slot is-filled";
        slot.textContent = filled.get(index).toUpperCase();
      } else {
        slot.className = "msl-slot is-blank";
        slot.textContent = "•";
      }
      wordEl.append(slot);
    });
    bankEl.innerHTML = "";
    for (const letter of round.bank) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "msl-letter";
      button.dataset.letter = letter;
      button.textContent = letter.toUpperCase();
      if (usedLetters.includes(letter)) {
        button.disabled = true;
        button.classList.add("is-used");
      }
      bankEl.append(button);
    }
    api.setScore(fixed);
  }

  function nextRound() {
    round = buildRound();
    filled = new Map();
    usedLetters = [];
    locked = false;
    paint();
  }

  function check() {
    const guess = round.blanks.map((index) => filled.get(index)).join("");
    if (guess === round.missing.join("")) {
      fixed += 1;
      flash("Correct", true);
      paint();
      setTimeout(() => {
        if (running) nextRound();
      }, 700);
    } else {
      flash("Not quite", false);
      locked = true;
      setTimeout(() => {
        if (!running) return;
        filled = new Map();
        usedLetters = [];
        locked = false;
        paint();
      }, 800);
      paint();
    }
  }

  function fill(letter) {
    if (!running || locked) return;
    if (filled.size >= round.blanks.length) return;
    if (usedLetters.includes(letter)) return;
    const index = round.blanks[filled.size];
    filled.set(index, letter);
    usedLetters.push(letter);
    paint();
    if (filled.size === round.blanks.length) check();
  }

  function finish() {
    if (!running) return;
    running = false;
    clearInterval(clock);
    api.submit(fixed);
    overlay.show({
      titleText: "Time",
      copyText: `You fixed ${fixed} word${fixed === 1 ? "" : "s"} in sixty seconds.`,
      action: "Play again",
      onAction: start,
    });
  }

  function start() {
    clearInterval(clock);
    clearTimeout(flashTimer);
    fixed = 0;
    left = SECONDS;
    running = true;
    flashEl.textContent = "";
    nextRound();
    overlay.hide();
    paint();
    clock = setInterval(() => {
      left -= 1;
      paint();
      if (left <= 0) finish();
    }, 1000);
  }

  bankEl.addEventListener("click", (event) => {
    const button = event.target.closest(".msl-letter");
    if (button) fill(button.dataset.letter);
  });

  paint();

  overlay.show({
    titleText: "Missing Letter",
    copyText: "Two or three letters have gone missing from each word. Pick them from the bank in order to fill the gaps.",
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
