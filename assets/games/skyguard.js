import { makeOverlay } from "./shared.js";

const SECONDS = 45;
const CITIES = 5;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "sky";
  wrap.innerHTML = `
    <div class="sky__hud">
      <span class="sky__stat"><span>Time</span><strong data-time>45</strong></span>
      <span class="sky__stat"><span>Stopped</span><strong data-score>0</strong></span>
      <span class="sky__stat"><span>City</span><strong data-city>5</strong></span>
    </div>
    <div class="sky__field" data-field role="application" aria-label="Sky full of falling missiles">
      <div class="sky__cities">${"<span class=\"sky__city\"></span>".repeat(CITIES)}</div>
      <p class="sky__note" data-note>Click a missile before it lands</p>
    </div>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const field = wrap.querySelector("[data-field]");
  const timeEl = wrap.querySelector("[data-time]");
  const scoreEl = wrap.querySelector("[data-score]");
  const cityEl = wrap.querySelector("[data-city]");
  const noteEl = wrap.querySelector("[data-note]");
  const cities = [...wrap.querySelectorAll(".sky__city")];

  let missiles = [];
  let integrity = CITIES;
  let stopped = 0;
  let left = SECONDS;
  let playing = false;
  let raf = 0;
  let last = 0;
  let clock = 0;
  let spawn = 700;
  let flash = 0;

  function paint() {
    timeEl.textContent = String(Math.max(0, Math.ceil(left)));
    scoreEl.textContent = String(stopped);
    cityEl.textContent = String(Math.max(0, integrity));
    cities.forEach((city, index) => city.classList.toggle("is-hit", index >= integrity));
    api.setScore(stopped);
  }

  function drop() {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "sky-missile";
    el.setAttribute("aria-label", "Missile, click to stop it");
    const x = 6 + Math.random() * 84;
    el.style.left = `${x}%`;
    el.style.top = "0%";
    field.append(el);
    missiles.push({ el, x, y: 0, vy: 16 + Math.random() * 8 + (SECONDS - left) * 0.35 });
  }

  function hitCity() {
    integrity -= 1;
    flash = 260;
    field.classList.add("is-hit");
    noteEl.textContent = integrity > 0 ? "The city took a hit" : "The city is gone";
    paint();
    if (integrity <= 0) finish("City lost");
  }

  function finish(titleText) {
    playing = false;
    clearInterval(clock);
    cancelAnimationFrame(raf);
    for (const missile of missiles) missile.el.remove();
    missiles = [];
    api.submit(stopped);
    overlay.show({
      titleText,
      copyText: `${stopped} missile${stopped === 1 ? "" : "s"} stopped, ${Math.max(0, integrity)} of ${CITIES} of the city standing.`,
      action: "Defend again",
      onAction: start,
    });
  }

  function step(now) {
    const dt = Math.min(now - (last || now), 48);
    last = now;

    if (playing) {
      if (flash > 0) {
        flash -= dt;
        if (flash <= 0) field.classList.remove("is-hit");
      }
      spawn -= dt;
      if (spawn <= 0) {
        spawn = Math.max(320, 760 - (SECONDS - left) * 9);
        drop();
      }
      for (const missile of missiles) {
        missile.y += (missile.vy * dt) / 100;
        missile.el.style.top = `${missile.y}%`;
      }
      const landed = missiles.filter((missile) => missile.y >= 84);
      if (landed.length) {
        for (const missile of landed) missile.el.remove();
        missiles = missiles.filter((missile) => missile.y < 84);
        hitCity();
      }
    }

    if (playing) raf = requestAnimationFrame(step);
  }

  function start() {
    clearInterval(clock);
    cancelAnimationFrame(raf);
    for (const missile of missiles) missile.el.remove();
    missiles = [];
    integrity = CITIES;
    stopped = 0;
    left = SECONDS;
    spawn = 600;
    flash = 0;
    playing = true;
    field.classList.remove("is-hit");
    noteEl.textContent = "Click a missile before it lands";
    overlay.hide();
    paint();
    last = 0;
    raf = requestAnimationFrame(step);
    clock = setInterval(() => {
      left -= 1;
      paint();
      if (left <= 0) finish("Time");
    }, 1000);
  }

  field.addEventListener("pointerdown", (event) => {
    if (!playing) return;
    const el = event.target.closest(".sky-missile");
    if (!el) return;
    event.preventDefault();
    el.classList.add("is-stopped");
    const target = missiles.find((missile) => missile.el === el);
    missiles = missiles.filter((missile) => missile.el !== el);
    stopped += 1;
    paint();
    if (target) setTimeout(() => target.el.remove(), 220);
  });

  paint();
  overlay.show({
    titleText: "Sky Guard",
    copyText: "Missiles rain down on a five-block city. Click or tap each one to knock it out. Every missile that lands costs the city a block; save it for forty-five seconds.",
    action: "Man the guns",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      playing = false;
      cancelAnimationFrame(raf);
      clearInterval(clock);
      root.innerHTML = "";
    },
  };
}
