import { makeOverlay } from "./shared.js";

const HOLES = 9;
const SECONDS = 30;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "whack";
  wrap.setAttribute("role", "group");
  wrap.setAttribute("aria-label", "Mole holes");
  root.append(wrap);
  const overlay = makeOverlay(root);

  const holes = [];
  for (let i = 0; i < HOLES; i += 1) {
    const hole = document.createElement("button");
    hole.type = "button";
    hole.className = "hole";
    hole.dataset.index = String(i);
    hole.textContent = "●";
    hole.setAttribute("aria-label", `Hole ${i + 1}`);
    wrap.append(hole);
    holes.push(hole);
  }

  let score = 0;
  let timeLeft = SECONDS;
  let running = false;
  let spawnTimer = 0;
  let clock = 0;
  const active = new Map();

  function setHole(index, up) {
    holes[index].classList.toggle("is-up", up);
    holes[index].setAttribute("aria-label", up ? `Mole in hole ${index + 1}` : `Hole ${index + 1}`);
  }

  function clearHoles() {
    for (const index of active.keys()) setHole(index, false);
    for (const timeouts of active.values()) timeouts.forEach((id) => clearTimeout(id));
    active.clear();
  }

  function spawn() {
    if (!running) return;
    const free = holes.map((_, index) => index).filter((index) => !active.has(index));
    if (free.length) {
      const index = free[Math.floor(Math.random() * free.length)];
      const stay = 620 + Math.random() * 520;
      setHole(index, true);
      const down = setTimeout(() => {
        setHole(index, false);
        active.delete(index);
      }, stay);
      active.set(index, [down]);
    }
    spawnTimer = setTimeout(spawn, 380 + Math.random() * 420);
  }

  function end() {
    running = false;
    clearTimeout(spawnTimer);
    clearInterval(clock);
    clearHoles();
    api.submit(score);
    overlay.show({
      titleText: "Time up",
      copyText: `You hit ${score} mole${score === 1 ? "" : "s"} in thirty seconds.`,
      action: "Play again",
      onAction: reset,
    });
  }

  function reset() {
    clearTimeout(spawnTimer);
    clearInterval(clock);
    clearHoles();
    score = 0;
    timeLeft = SECONDS;
    running = true;
    api.setScore(0);
    overlay.hide();
    clock = setInterval(() => {
      timeLeft -= 1;
      api.setScore(score);
      if (timeLeft <= 0) end();
    }, 1000);
    spawn();
  }

  wrap.addEventListener("click", (event) => {
    const hole = event.target.closest(".hole");
    if (!hole || !running) return;
    const index = Number(hole.dataset.index);
    if (!active.has(index)) return;
    const timeouts = active.get(index) || [];
    timeouts.forEach((id) => clearTimeout(id));
    active.delete(index);
    setHole(index, false);
    score += 1;
    api.setScore(score);
    hole.classList.add("is-hit");
    setTimeout(() => hole.classList.remove("is-hit"), 160);
  });

  overlay.show({
    titleText: "Mole Rush",
    copyText: "Thirty seconds on the clock. Hit every mole that pops up and ignore the empty holes.",
    action: "Start the clock",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      running = false;
      clearTimeout(spawnTimer);
      clearInterval(clock);
      clearHoles();
      root.innerHTML = "";
    },
  };
}
