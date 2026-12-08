import { makeOverlay } from "./shared.js";

const ROUNDS = 10;
const SPEED = 0.055;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "sb";
  wrap.innerHTML = `
    <div class="sb__hud">
      <span class="sb__stat"><span>Round</span><strong data-round>1</strong></span>
      <span class="sb__stat"><span>Score</span><strong data-score>0</strong></span>
      <span class="sb__stat"><span>Last</span><strong data-last>—</strong></span>
    </div>
    <div class="sb-track" data-track>
      <div class="sb-zone" data-zone></div>
      <div class="sb-marker" data-marker></div>
    </div>
    <p class="sb__prompt" data-prompt>Press space or click the bar to stop the marker</p>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const track = wrap.querySelector("[data-track]");
  const zoneEl = wrap.querySelector("[data-zone]");
  const markerEl = wrap.querySelector("[data-marker]");
  const roundEl = wrap.querySelector("[data-round]");
  const scoreEl = wrap.querySelector("[data-score]");
  const lastEl = wrap.querySelector("[data-last]");
  const promptEl = wrap.querySelector("[data-prompt]");

  let position = 0;
  let direction = 1;
  let speed = SPEED;
  let zoneStart = 35;
  let zoneWidth = 30;
  let round = 1;
  let score = 0;
  let state = "idle";
  let raf = 0;
  let lastTime = 0;
  let settle = 0;

  function paintZone() {
    zoneEl.style.left = `${zoneStart}%`;
    zoneEl.style.width = `${zoneWidth}%`;
  }

  function paintMarker() {
    markerEl.style.left = `${position}%`;
  }

  function paintHud() {
    roundEl.textContent = String(round);
    scoreEl.textContent = String(score);
    api.setScore(score);
  }

  function placeZone() {
    zoneWidth = Math.max(8, 30 - (round - 1) * 2.2);
    zoneStart = 4 + Math.random() * (92 - zoneWidth);
    paintZone();
  }

  function loop(now) {
    const dt = Math.min(now - (lastTime || now), 48);
    lastTime = now;
    if (state === "running" || state === "waiting") {
      position += direction * speed * dt;
      if (position > 100) {
        position = 100;
        direction = -1;
      } else if (position < 0) {
        position = 0;
        direction = 1;
      }
      paintMarker();
    }
    raf = requestAnimationFrame(loop);
  }

  function nextRound() {
    if (round > ROUNDS) {
      end();
      return;
    }
    state = "running";
    position = 0;
    direction = 1;
    speed = SPEED + round * 0.004;
    placeZone();
    paintHud();
    promptEl.textContent = "Press space or click the bar to stop the marker";
    wrap.classList.remove("is-hit", "is-miss");
  }

  function end() {
    state = "over";
    api.submit(score);
    overlay.show({
      titleText: "Ten rounds",
      copyText: `${score} point${score === 1 ? "" : "s"} of ${ROUNDS}. The zone shrinks every round, so precision beats speed.`,
      action: "Run it again",
      onAction: start,
    });
  }

  function judge() {
    if (state !== "running") return;
    state = "waiting";
    const hit = position >= zoneStart && position <= zoneStart + zoneWidth;
    if (hit) {
      score += 1;
      wrap.classList.add("is-hit");
      lastEl.textContent = "Hit";
    } else {
      score = Math.max(0, score - 1);
      wrap.classList.add("is-miss");
      lastEl.textContent = "Miss";
    }
    paintHud();
    promptEl.textContent = hit ? "Inside the zone." : "Outside the zone.";
    round += 1;
    settle = setTimeout(nextRound, 720);
  }

  function start() {
    clearTimeout(settle);
    round = 1;
    score = 0;
    lastEl.textContent = "—";
    overlay.hide();
    nextRound();
  }

  function onKey(event) {
    if (event.key !== " " && event.code !== "Space") return;
    if (state !== "running") return;
    event.preventDefault();
    judge();
  }

  window.addEventListener("keydown", onKey);
  track.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    judge();
  });

  paintHud();
  placeZone();
  paintMarker();
  raf = requestAnimationFrame(loop);

  overlay.show({
    titleText: "Stop the Bar",
    copyText: "The marker sweeps the bar. Stop it inside the green zone. Ten rounds, zone narrower each time, a miss takes a point back.",
    action: "Start the sweep",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      cancelAnimationFrame(raf);
      clearTimeout(settle);
      window.removeEventListener("keydown", onKey);
      root.innerHTML = "";
    },
  };
}
