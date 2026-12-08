import { makeOverlay } from "./shared.js";

const SECONDS = 10;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "cks";
  wrap.innerHTML = `
    <div class="cks__hud">
      <span class="cks__stat"><span>Time</span><strong data-time>10.0</strong></span>
      <span class="cks__stat"><span>Clicks</span><strong data-clicks>0</strong></span>
      <span class="cks__stat"><span>Per second</span><strong data-cps>0.0</strong></span>
    </div>
    <button type="button" class="cks__pad" data-pad>
      <span class="cks__label" data-label>Click to start</span>
      <span class="cks__hint" data-hint>Ten seconds, as many clicks as you can land</span>
    </button>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const pad = wrap.querySelector("[data-pad]");
  const label = wrap.querySelector("[data-label]");
  const hint = wrap.querySelector("[data-hint]");
  const timeEl = wrap.querySelector("[data-time]");
  const clicksEl = wrap.querySelector("[data-clicks]");
  const cpsEl = wrap.querySelector("[data-cps]");

  let clicks = 0;
  let left = SECONDS;
  let running = false;
  let raf = 0;
  let startedAt = 0;
  let lastPaint = 0;

  function paint() {
    const spent = running ? Math.min(SECONDS, (performance.now() - startedAt) / 1000) : SECONDS - left;
    const remaining = Math.max(0, SECONDS - spent);
    timeEl.textContent = remaining.toFixed(1);
    clicksEl.textContent = String(clicks);
    cpsEl.textContent = spent > 0 ? (clicks / spent).toFixed(1) : "0.0";
    api.setScore(clicks);
  }

  function tick(now) {
    if (!running) return;
    if (now - lastPaint > 60) {
      lastPaint = now;
      paint();
    }
    const leftMs = SECONDS * 1000 - (now - startedAt);
    if (leftMs <= 0) {
      finish();
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  function finish() {
    running = false;
    cancelAnimationFrame(raf);
    api.submit(clicks);
    const cps = clicks / SECONDS;
    pad.classList.remove("is-live");
    label.textContent = `${clicks} clicks`;
    hint.textContent = `${cps.toFixed(1)} per second · tap to run again`;
    timeEl.textContent = "0.0";
    overlay.show({
      titleText: "Ten seconds up",
      copyText: `${clicks} clicks, ${cps.toFixed(1)} per second. ${cps > 8 ? "That is a mouse in trouble." : cps > 5 ? "Quick hands." : "Warm up and go again."}`,
      action: "Run again",
      onAction: start,
    });
  }

  function start() {
    cancelAnimationFrame(raf);
    clicks = 0;
    left = SECONDS;
    running = true;
    startedAt = performance.now();
    lastPaint = 0;
    overlay.hide();
    pad.classList.add("is-live");
    label.textContent = "Click!";
    hint.textContent = "Every click counts, keyboard space works too";
    paint();
    raf = requestAnimationFrame(tick);
  }

  function tap() {
    if (!running) return;
    clicks += 1;
    paint();
  }

  pad.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    if (!running) start();
    else tap();
  });

  pad.addEventListener("keydown", (event) => {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (!running) start();
      else tap();
    }
  });

  function onKey(event) {
    if (!running) return;
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      tap();
    }
  }
  window.addEventListener("keydown", onKey);

  paint();
  overlay.show({
    titleText: "Click Speed",
    copyText:
      "Ten seconds on the clock and one big pad. Click or tap it as many times as you can; the counter also listens for the space bar.",
    action: "Start clicking",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
      root.innerHTML = "";
    },
  };
}
