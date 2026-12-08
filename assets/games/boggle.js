import { makeOverlay } from "./shared.js";

const WORDS = `ace act add age aid aim air ale all and ant any arc are arm art ash ask ate awe bad bag ban bar bat bay bed bee beg bet bid big bin bit boa bog bow box boy bud bug bun bus but buy cab cad can cap car cat cob cod cog con cop cot cow coy cry cub cue cup cut dam day den dew did die dig dim din dip doe dog dot dry dub dud due dug duo ear eat eel egg ego elf elk elm end era eve eye fad fan far fat fed fee few fib fig fin fir fit fix fly fog for fox fry fun fur gag gap gas gel gem get gig gin got gum gut guy gym had ham has hat hen her hey hid him hip his hit hog hop hot how hub hue hug hum hut ice icy ill ink inn ion irk its ivy jab jam jar jaw jay jet jig job jog jot joy jug jut keg key kid kin kit lab lad lag lap law lay led leg let lid lie lip lit log lot low lug mad man map mar mat may men met mid mix mob mop mud mug nab nag nap net new nib nil nip nod nor not now oak oar oat odd ode off oil old one opt orb ore our out owe owl own pad pal pan par pat paw pay pea peg pen pep per pet pie pig pin pit ply pod pop pot pro pry pub pug pun pup put rag ram ran rap rat raw ray red ref rev rib rid rig rim rip rob rod roe row rub rug rum run rut sad sag sap sat saw say sea see set sew she shy sin sip sir sit six ski sky sly sob sod son sow soy spa spy sub sue sum sun sup tab tag tan tap tar tax tea tee ten the thy tic tie tin tip toe ton too top tot tow toy try tub tug two urn use van vat vet vex via vie vow wad wag war was wax way web wed wet who why wig win wit wok won woo wow wry yak yam yap yaw yen yes yet yew you zag zap zip zoo`.split(/\s+/).filter((word) => word.length >= 3 && word.length <= 6);

const SIZE = 4;
const SECONDS = 90;
const LETTERS = "aaaaaaaaabbccddddeeeeeeeeeffgghhiiiiijkllllmmnnnnnnooooppqrrrrssssssttttttuuuuvvwwxyyz";

function points(word) {
  if (word.length >= 6) return 5;
  if (word.length === 5) return 3;
  if (word.length === 4) return 2;
  return 1;
}

function neighbours(index) {
  const row = Math.floor(index / SIZE);
  const col = index % SIZE;
  const list = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (!dr && !dc) continue;
      const r = row + dr;
      const c = col + dc;
      if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) continue;
      list.push(r * SIZE + c);
    }
  }
  return list;
}

function buildGrid() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    let cells = "";
    for (let i = 0; i < SIZE * SIZE; i += 1) {
      cells += LETTERS[Math.floor(Math.random() * LETTERS.length)];
    }
    const letters = cells.split("");
    const findable = WORDS.filter((word) => {
      const seen = new Set();
      const walk = (index, at) => {
        if (at === word.length) return true;
        for (const next of neighbours(index)) {
          if (seen.has(next)) continue;
          if (letters[next] !== word[at]) continue;
          seen.add(next);
          if (walk(next, at + 1)) return true;
          seen.delete(next);
        }
        return false;
      };
      return letters.some((letter, index) => {
        if (letter !== word[0]) return false;
        seen.clear();
        seen.add(index);
        return walk(index, 1);
      });
    });
    if (findable.length >= 24) return { letters, findable };
  }
  return { letters: "retgsapeolmnidkar".split(""), findable: WORDS.slice(0, 20) };
}

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "bg";
  wrap.innerHTML = `
    <div class="bg__stats">
      <div class="bg__stat"><span>Time</span><strong data-stat="time">90</strong></div>
      <div class="bg__stat"><span>Points</span><strong data-stat="points">0</strong></div>
      <div class="bg__stat"><span>Words</span><strong data-stat="words">0</strong></div>
    </div>
    <div class="bg-grid" role="grid" aria-label="Letter grid"></div>
    <p class="bg__word" aria-live="polite">—</p>
    <div class="bg__actions">
      <button type="button" class="btn btn--primary" data-action="submit">Use word</button>
      <button type="button" class="btn" data-action="clear">Clear</button>
    </div>
    <ul class="bg__found" aria-label="Words found"></ul>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const gridEl = wrap.querySelector(".bg-grid");
  const wordEl = wrap.querySelector(".bg__word");
  const foundEl = wrap.querySelector(".bg__found");
  const timeEl = wrap.querySelector('[data-stat="time"]');
  const pointsEl = wrap.querySelector('[data-stat="points"]');
  const wordsEl = wrap.querySelector('[data-stat="words"]');

  let letters = [];
  let findable = [];
  let chosen = [];
  let found = [];
  let pointsTotal = 0;
  let left = SECONDS;
  let running = false;
  let clock = 0;

  const cells = [];
  for (let i = 0; i < SIZE * SIZE; i += 1) {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "bg-cell";
    cell.dataset.index = String(i);
    cell.addEventListener("click", () => pick(i));
    gridEl.append(cell);
    cells.push(cell);
  }

  function paint() {
    cells.forEach((cell, index) => {
      cell.textContent = letters[index] ? letters[index].toUpperCase() : "";
      cell.classList.toggle("is-picked", chosen.includes(index));
      cell.classList.toggle("is-used", found.some((entry) => entry.path.includes(index)));
      cell.setAttribute("aria-label", `Row ${Math.floor(index / SIZE) + 1} column ${(index % SIZE) + 1}${letters[index] ? `, ${letters[index].toUpperCase()}` : ""}`);
    });
    wordEl.textContent = chosen.length ? chosen.map((index) => letters[index].toUpperCase()).join("") : "—";
  }

  function tap(index) {
    if (!running) return;
    const at = chosen.indexOf(index);
    if (at >= 0) {
      chosen = chosen.slice(0, at);
      paint();
      return;
    }
    if (!chosen.length) {
      chosen = [index];
      paint();
      return;
    }
    const last = chosen[chosen.length - 1];
    if (!neighbours(last).includes(index)) return;
    chosen = [...chosen, index];
    paint();
  }

  function pick(index) {
    tap(index);
  }

  function submit() {
    if (!running) return;
    const word = chosen.map((index) => letters[index]).join("");
    if (word.length < 3) {
      wordEl.classList.add("is-nope");
      setTimeout(() => wordEl.classList.remove("is-nope"), 240);
      return;
    }
    if (!findable.includes(word) || found.some((entry) => entry.word === word)) {
      wordEl.classList.add("is-nope");
      setTimeout(() => wordEl.classList.remove("is-nope"), 240);
      chosen = [];
      paint();
      return;
    }
    const gained = points(word);
    found = [...found, { word, path: chosen, gained }];
    pointsTotal += gained;
    api.setScore(pointsTotal);
    api.submit(pointsTotal);
    chosen = [];
    paint();
    paintFound();
  }

  function paintFound() {
    foundEl.innerHTML = found
      .map((entry) => `<li class="bg__found-item">${entry.word.toUpperCase()}<span>${entry.gained}</span></li>`)
      .join("");
    pointsEl.textContent = String(pointsTotal);
    wordsEl.textContent = String(found.length);
  }

  function finish() {
    running = false;
    clearInterval(clock);
    chosen = [];
    paint();
    overlay.show({
      titleText: "Time",
      copyText: `${found.length} word${found.length === 1 ? "" : "s"} for ${pointsTotal} points. There were ${findable.length} on this grid.`,
      action: "New grid",
      onAction: start,
    });
  }

  function start() {
    clearInterval(clock);
    const built = buildGrid();
    letters = built.letters;
    findable = built.findable;
    chosen = [];
    found = [];
    pointsTotal = 0;
    left = SECONDS;
    running = true;
    overlay.hide();
    api.setScore(0);
    paint();
    paintFound();
    timeEl.textContent = String(left);
    clock = setInterval(() => {
      left -= 1;
      timeEl.textContent = String(Math.max(left, 0));
      if (left <= 0) finish();
    }, 1000);
  }

  wrap.querySelector('[data-action="submit"]').addEventListener("click", submit);
  wrap.querySelector('[data-action="clear"]').addEventListener("click", () => {
    chosen = [];
    paint();
  });

  const opening = buildGrid();
  letters = opening.letters;
  findable = opening.findable;
  paint();
  paintFound();

  overlay.show({
    titleText: "Letter Grid",
    copyText: "Trace words through touching letters. Three letters and up count; longer words score more. Ninety seconds on the clock.",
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
      root.innerHTML = "";
    },
  };
}
