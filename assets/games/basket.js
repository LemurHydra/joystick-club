/* Fruit Catch — catch the fruit, leave the bombs, keep three lives. */
import { makeOverlay } from "./shared.js";

const LIVES = 3;
const FRUIT = ["🍎", "🍐", "🍒", "🍇", "🍊", "🥝"];

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "bas";
  wrap.innerHTML = `
    <div class="bas__hud">
      <span class="bas__stat"><span>Fruit</span><strong data-score>0</strong></span>
      <span class="bas__stat"><span>Lives</span><strong data-lives>3</strong></span>
    </div>
    <div class="bas__field" data-field>
      <div class="bas__basket" data-basket></div>
    </div>
    <p class="bas__hint">Drag across the field, or use the left and right arrows.</p>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const field = wrap.querySelector("[data-field]");
  const basketEl = wrap.querySelector("[data-basket]");
  const scoreEl = wrap.querySelector("[data-score]");
  const livesEl = wrap.querySelector("[data-lives]");

  let basket = 50;
  let items = [];
  let caught = 0;
  let lives = LIVES;
  let elapsed = 0;
  let spawnIn = 700;
  let playing = false;
  let raf = 0;
  let last = 0;
  const keys = new Set();
  const timers = new Set();

  function later(fn, ms) {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
    return id;
  }

  function paintHud() {
    scoreEl.textContent = String(caught);
    livesEl.textContent = String(Math.max(lives, 0));
    api.setScore(caught);
  }

  function moveBasket(percent) {
    basket = Math.max(7, Math.min(93, percent));
    basketEl.style.left = `${basket}%`;
  }

  function spawn() {
    const h = field.clientHeight || 300;
    const bomb = caught >= 4 && Math.random() < 0.26;
    const el = document.createElement("span");
    el.className = bomb ? "bas__item is-bomb" : "bas__item";
    el.textContent = bomb ? "💣" : FRUIT[Math.floor(Math.random() * FRUIT.length)];
    el.style.left = `${8 + Math.random() * 84}%`;
    el.style.top = "-30px";
    field.append(el);
    items.push({ el, x: parseFloat(el.style.left), y: -30, vy: 130 + Math.min(260, elapsed * 9) });
    return h;
  }

  function drop(item) {
    item.el.remove();
    items = items.filter((entry) => entry !== item);
  }

  function reset() {
    for (const id of timers) clearTimeout(id);
    timers.clear();
    for (const item of items) item.el.remove();
    items = [];
    caught = 0;
    lives = LIVES;
    elapsed = 0;
    spawnIn = 650;
    playing = true;
    moveBasket(50);
    paintHud();
    overlay.hide();
  }

  function end() {
    playing = false;
    api.submit(caught);
    overlay.show({
      titleText: "Basket empty",
      copyText: `${caught} fruit caught before the bombs won.`,
      action: "Another go",
      onAction: reset,
    });
  }

  function hitBomb(item) {
    lives -= 1;
    paintHud();
    drop(item);
    if (lives <= 0) end();
  }

  function step(now) {
    const dt = Math.min(now - (last || now), 40) / 1000;
    last = now;

    if (playing) {
      elapsed += dt;
      if (keys.has("left")) moveBasket(basket - 78 * dt);
      if (keys.has("right")) moveBasket(basket + 78 * dt);

      spawnIn -= dt * 1000;
      if (spawnIn <= 0) {
        spawn();
        spawnIn = 760 - Math.min(380, elapsed * 14) + Math.random() * 180;
      }

      const h = field.clientHeight || 300;
      const floor = h - 54;
      for (const item of items.slice()) {
        item.y += item.vy * dt;
        item.el.style.top = `${item.y}px`;
        if (item.y >= floor && item.y <= floor + 42 && Math.abs(item.x - basket) < 8) {
          if (item.el.classList.contains("is-bomb")) {
            hitBomb(item);
          } else {
            caught += 1;
            paintHud();
            drop(item);
          }
          continue;
        }
        if (item.y > h + 24) drop(item);
      }
    }

    raf = requestAnimationFrame(step);
  }

  const keyMap = { ArrowLeft: "left", ArrowRight: "right", KeyA: "left", KeyD: "right" };

  function onKeyDown(event) {
    const action = keyMap[event.key] || keyMap[event.code];
    if (!action) return;
    if (playing) event.preventDefault();
    keys.add(action);
  }

  function onKeyUp(event) {
    const action = keyMap[event.key] || keyMap[event.code];
    if (action) keys.delete(action);
  }

  function onPointer(event) {
    const rect = field.getBoundingClientRect();
    if (!rect.width) return;
    moveBasket(((event.clientX - rect.left) / rect.width) * 100);
  }

  function onPointerDown(event) {
    event.preventDefault();
    onPointer(event);
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  field.addEventListener("pointerdown", onPointerDown);
  field.addEventListener("pointermove", onPointer);

  paintHud();
  raf = requestAnimationFrame(step);

  overlay.show({
    titleText: "Fruit Catch",
    copyText: "Slide the basket under the falling fruit. Bombs cost a life, and you have three. The fruit falls faster the longer you last.",
    action: "Start catching",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      playing = false;
      cancelAnimationFrame(raf);
      for (const id of timers) clearTimeout(id);
      timers.clear();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      field.removeEventListener("pointerdown", onPointerDown);
      field.removeEventListener("pointermove", onPointer);
      root.innerHTML = "";
    },
  };
}
