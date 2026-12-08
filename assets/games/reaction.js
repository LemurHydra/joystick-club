import { makeOverlay } from "./shared.js";

const ROUNDS = 5;
const PENALTY = 700;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "reaction";
  wrap.innerHTML = `
    <div class="reaction__pad" data-state="idle" role="button" tabindex="0" aria-label="Reaction pad">
      <span class="reaction__label">Quick Draw</span>
      <span class="reaction__hint">Click to start five rounds</span>
    </div>
    <div class="reaction__times" aria-live="polite"></div>`;
  root.append(wrap);
  const overlay = makeOverlay(root);

  const pad = wrap.querySelector(".reaction__pad");
  const label = wrap.querySelector(".reaction__label");
  const hint = wrap.querySelector(".reaction__hint");
  const timesEl = wrap.querySelector(".reaction__times");

  let state = "idle";
  let times = [];
  let shownAt = 0;
  let timeout = 0;
  let lastTime = null;

  function render() {
    pad.dataset.state = state;
    if (state === "idle") {
      label.textContent = "Quick Draw";
      hint.textContent = "Click to start five rounds";
    } else if (state === "waiting") {
      label.textContent = "Wait…";
      hint.textContent = "Do not click until the pad turns green";
    } else if (state === "ready") {
      label.textContent = "Click!";
      hint.textContent = "Now";
    } else if (state === "result") {
      label.textContent = lastTime === null ? "Too early" : `${Math.round(lastTime)} ms`;
      hint.textContent =
        lastTime === null
          ? "That one counts as a slow round"
          : times.length < ROUNDS
            ? "Click for the next round"
            : "Click to see your average";
    } else if (state === "done") {
      label.textContent = "Finished";
      hint.textContent = "Click to run again";
    }
    timesEl.innerHTML = times
      .map((time, index) => `<span>R${index + 1} ${Math.round(time)}</span>`)
      .join("");
  }

  function startRound() {
    state = "waiting";
    render();
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      state = "ready";
      shownAt = performance.now();
      render();
    }, 900 + Math.random() * 2200);
  }

  function finish() {
    state = "done";
    const average = times.reduce((sum, time) => sum + time, 0) / times.length;
    api.submit(Math.round(average));
    overlay.show({
      titleText: "Average reaction",
      copyText: `${Math.round(average)} ms across five rounds. ${average < 250 ? "That is quick." : average < 350 ? "Solid, human speed." : "Plenty of room to shave off."}`,
      action: "Run again",
      onAction: reset,
    });
    render();
  }

  function clickPad() {
    if (state === "idle") {
      reset();
      return;
    }
    if (state === "waiting") {
      clearTimeout(timeout);
      lastTime = PENALTY;
      times.push(PENALTY);
      api.setScore(Math.round(PENALTY));
      state = "result";
      render();
      if (times.length >= ROUNDS) finish();
      return;
    }
    if (state === "ready") {
      lastTime = performance.now() - shownAt;
      times.push(lastTime);
      api.setScore(Math.round(lastTime));
      state = "result";
      render();
      if (times.length >= ROUNDS) finish();
      return;
    }
    if (state === "result") startRound();
    else if (state === "done") reset();
  }

  function reset() {
    clearTimeout(timeout);
    times = [];
    lastTime = null;
    api.setScore(0);
    overlay.hide();
    startRound();
  }

  pad.addEventListener("click", clickPad);
  pad.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      clickPad();
    }
  });

  render();

  return {
    restart() {
      reset();
    },
    destroy() {
      clearTimeout(timeout);
      root.innerHTML = "";
    },
  };
}
