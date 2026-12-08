import { makeOverlay } from "./shared.js";

const SECONDS = 30;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "aim";
  wrap.innerHTML = `
    <div class="aim__hud">
      <span class="aim__stat"><span>Time</span><strong data-time>30</strong></span>
      <span class="aim__stat"><span>Hits</span><strong data-hits>0</strong></span>
      <span class="aim__stat"><span>Misses</span><strong data-miss>0</strong></span>
      <span class="aim__stat"><span>Accuracy</span><strong data-acc>—</strong></span>
    </div>
    <div class="aim__field" data-field role="application" aria-label="Target field"></div>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const field = wrap.querySelector("[data-field]");
  const timeEl = wrap.querySelector("[data-time]");
  const hitsEl = wrap.querySelector("[data-hits]");
  const missEl = wrap.querySelector("[data-miss]");
  const accEl = wrap.querySelector("[data-acc]");

  let hits = 0;
  let misses = 0;
  let left = SECONDS;
  let running = false;
  let clock = 0;
  let spawner = 0;
  let lifetime = 0;
  let target = null;

  function accuracy() {
    const total = hits + misses;
    return total ? `${Math.round((hits / total) * 100)}%` : "—";
  }

  function paint() {
    timeEl.textContent = String(Math.max(left, 0));
    hitsEl.textContent = String(hits);
    missEl.textContent = String(misses);
    accEl.textContent = accuracy();
    api.setScore(hits);
  }

  function clearTarget() {
    if (target) {
      target.remove();
      target = null;
    }
    clearTimeout(lifetime);
  }

  function spawn() {
    if (!running) return;
    clearTarget();
    const el = document.createElement("button");
    el.type = "button";
    el.className = "aim-target";
    el.setAttribute("aria-label", "Target");
    const size = 34 + Math.random() * 34;
    el.style.width = `${size}px`;
    el.style.height = `${size}px`;
    el.style.left = `${Math.random() * (field.clientWidth - size)}px`;
    el.style.top = `${Math.random() * (field.clientHeight - size)}px`;
    field.append(el);
    target = el;
    const stay = Math.max(520, 1150 - (SECONDS - left) * 18);
    lifetime = setTimeout(() => {
      if (!running) return;
      misses += 1;
      clearTarget();
      paint();
      spawn();
    }, stay);
    spawner = setTimeout(spawn, stay + 220 + Math.random() * 220);
  }

  function finish() {
    running = false;
    clearTimeout(spawner);
    clearTimeout(lifetime);
    clearInterval(clock);
    clearTarget();
    api.submit(hits);
    overlay.show({
      titleText: "Time",
      copyText: `${hits} hit${hits === 1 ? "" : "s"}, ${misses} miss${misses === 1 ? "" : "es"}, ${accuracy()} accuracy.`,
      action: "Shoot again",
      onAction: start,
    });
  }

  function start() {
    clearTimeout(spawner);
    clearTimeout(lifetime);
    clearInterval(clock);
    clearTarget();
    hits = 0;
    misses = 0;
    left = SECONDS;
    running = true;
    overlay.hide();
    paint();
    clock = setInterval(() => {
      left -= 1;
      paint();
      if (left <= 0) finish();
    }, 1000);
    spawn();
  }

  field.addEventListener("click", (event) => {
    if (!running) return;
    const hit = event.target.closest(".aim-target");
    if (hit) {
      hits += 1;
      hit.classList.add("is-hit");
      hit.disabled = true;
      clearTimeout(lifetime);
      target = null;
      setTimeout(() => hit.remove(), 200);
      paint();
      clearTimeout(spawner);
      spawn();
      return;
    }
    misses += 1;
    paint();
  });

  paint();
  overlay.show({
    titleText: "Target Practice",
    copyText: "Targets pop up and vanish fast. Click them for a point, click empty ground and it counts against your accuracy.",
    action: "Start the clock",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      running = false;
      clearTimeout(spawner);
      clearTimeout(lifetime);
      clearInterval(clock);
      root.innerHTML = "";
    },
  };
}
