import { makeOverlay } from "./shared.js";

const SIZE = 9;
const MINES = 10;
const TOTAL = SIZE * SIZE;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "mines-wrap";
  wrap.innerHTML = `
    <div class="mines-toolbar">
      <button type="button" class="btn" id="flagMode" aria-pressed="false">Flag mode: off</button>
      <span class="mines-toolbar__hint">10 mines · 9 × 9</span>
    </div>
    <div class="mines" role="grid" aria-label="Minesweeper board"></div>`;
  root.append(wrap);

  const overlay = makeOverlay(root);
  const boardEl = wrap.querySelector(".mines");
  const flagBtn = wrap.querySelector("#flagMode");

  let mines = new Set();
  let open = new Set();
  let flags = new Set();
  let buttons = [];
  let started = false;
  let over = false;
  let flagMode = false;
  let time = 0;
  let timer = 0;

  function neighbors(index) {
    const x = index % SIZE;
    const y = Math.floor(index / SIZE);
    const list = [];
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (!dx && !dy) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < SIZE && ny >= 0 && ny < SIZE) list.push(ny * SIZE + nx);
      }
    }
    return list;
  }

  function mineCount(index) {
    return neighbors(index).filter((n) => mines.has(n)).length;
  }

  function paint(index) {
    const button = buttons[index];
    button.className = "mine-cell";
    button.textContent = "";
    if (open.has(index)) {
      button.classList.add("is-open");
      button.disabled = true;
      if (mines.has(index)) {
        button.textContent = "✸";
      } else {
        const count = mineCount(index);
        if (count) {
          button.textContent = String(count);
          button.dataset.n = String(count);
        }
      }
      button.setAttribute("aria-label", mines.has(index) ? "Mine" : `${mineCount(index)} neighbouring mines`);
      return;
    }
    button.disabled = false;
    button.removeAttribute("data-n");
    if (flags.has(index)) {
      button.classList.add("is-flag");
      button.textContent = "⚑";
      button.setAttribute("aria-label", "Flagged square");
    } else {
      button.setAttribute("aria-label", "Covered square");
    }
  }

  function build() {
    boardEl.innerHTML = "";
    buttons = [];
    for (let i = 0; i < TOTAL; i += 1) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "mine-cell";
      button.dataset.index = String(i);
      button.setAttribute("aria-label", "Covered square");
      boardEl.append(button);
      buttons.push(button);
    }
  }

  function reset() {
    clearInterval(timer);
    mines = new Set();
    open = new Set();
    flags = new Set();
    started = false;
    over = false;
    time = 0;
    flagMode = false;
    flagBtn.textContent = "Flag mode: off";
    flagBtn.setAttribute("aria-pressed", "false");
    api.setScore(0);
    overlay.hide();
    build();
  }

  function placeMines(safe) {
    const blocked = new Set([safe, ...neighbors(safe)]);
    const pool = [];
    for (let i = 0; i < TOTAL; i += 1) if (!blocked.has(i)) pool.push(i);
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    mines = new Set(pool.slice(0, MINES));
  }

  function startTimer() {
    started = true;
    timer = setInterval(() => {
      time += 1;
      api.setScore(time);
    }, 1000);
  }

  function finish(won) {
    over = true;
    clearInterval(timer);
    if (won) {
      api.submit(time);
      overlay.show({
        titleText: "Field cleared",
        copyText: `All ${TOTAL - MINES} safe squares opened in ${time} second${time === 1 ? "" : "s"}.`,
        action: "Play again",
        onAction: reset,
      });
      return;
    }
    mines.forEach((index) => {
      open.add(index);
      paint(index);
    });
    overlay.show({
      titleText: "Mine tripped",
      copyText: `${time} second${time === 1 ? "" : "s"} in, the board won. The flags stay where you left them — try a new field.`,
      action: "Try again",
      onAction: reset,
    });
  }

  function reveal(start) {
    const stack = [start];
    while (stack.length) {
      const index = stack.pop();
      if (open.has(index) || flags.has(index) || mines.has(index)) continue;
      open.add(index);
      paint(index);
      if (mineCount(index) === 0) {
        for (const next of neighbors(index)) {
          if (!open.has(next) && !flags.has(next) && !mines.has(next)) stack.push(next);
        }
      }
    }
  }

  function handleOpen(index) {
    if (over || open.has(index)) return;
    if (!started) {
      placeMines(index);
      startTimer();
    }
    if (mines.has(index)) {
      finish(false);
      return;
    }
    reveal(index);
    if (open.size === TOTAL - MINES) finish(true);
  }

  function toggleFlag(index) {
    if (over || open.has(index)) return;
    if (flags.has(index)) flags.delete(index);
    else flags.add(index);
    paint(index);
  }

  function onClick(event) {
    const button = event.target.closest(".mine-cell");
    if (!button) return;
    const index = Number(button.dataset.index);
    if (flagMode) toggleFlag(index);
    else handleOpen(index);
  }

  function onContextMenu(event) {
    const button = event.target.closest(".mine-cell");
    if (!button) return;
    event.preventDefault();
    toggleFlag(Number(button.dataset.index));
  }

  function onFlagToggle() {
    flagMode = !flagMode;
    flagBtn.textContent = `Flag mode: ${flagMode ? "on" : "off"}`;
    flagBtn.setAttribute("aria-pressed", String(flagMode));
  }

  boardEl.addEventListener("click", onClick);
  boardEl.addEventListener("contextmenu", onContextMenu);
  flagBtn.addEventListener("click", onFlagToggle);

  reset();

  return {
    restart() {
      reset();
    },
    destroy() {
      clearInterval(timer);
      boardEl.removeEventListener("click", onClick);
      boardEl.removeEventListener("contextmenu", onContextMenu);
      flagBtn.removeEventListener("click", onFlagToggle);
      root.innerHTML = "";
    },
  };
}
