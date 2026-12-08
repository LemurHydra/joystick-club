import { makeOverlay } from "./shared.js";

const PADS = [
  { tone: "blue", label: "Blue pad" },
  { tone: "paper", label: "Yellow pad" },
  { tone: "red", label: "Red pad" },
  { tone: "cream", label: "Cream pad" },
];

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "simon";
  wrap.setAttribute("role", "group");
  wrap.setAttribute("aria-label", "Follow the lights pads");
  root.append(wrap);
  const overlay = makeOverlay(root);

  const pads = PADS.map(({ tone, label }, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `sn-pad sn-pad--${tone}`;
    button.dataset.pad = String(index);
    button.setAttribute("aria-label", label);
    wrap.append(button);
    return button;
  });

  const readout = document.createElement("p");
  readout.className = "simon__readout";
  readout.textContent = "Round 1";
  root.insertBefore(readout, overlay.el);

  let sequence = [];
  let step = 0;
  let round = 1;
  let state = "idle";
  let timers = [];

  function later(fn, delay) {
    timers.push(setTimeout(fn, delay));
  }

  function clearTimers() {
    timers.forEach((id) => clearTimeout(id));
    timers = [];
  }

  function light(index, on) {
    pads[index].classList.toggle("is-lit", on);
  }

  function playSequence() {
    state = "show";
    step = 0;
    readout.textContent = `Round ${round} · watch`;
    const speed = Math.max(240, 620 - round * 30);
    sequence.forEach((pad, i) => {
      later(() => light(pad, true), i * speed);
      later(() => light(pad, false), i * speed + speed * 0.62);
    });
    later(() => {
      state = "input";
      readout.textContent = `Round ${round} · your turn`;
    }, sequence.length * speed + 120);
  }

  function nextRound() {
    clearTimers();
    sequence.push(Math.floor(Math.random() * 4));
    playSequence();
  }

  function begin() {
    clearTimers();
    sequence = [];
    round = 1;
    step = 0;
    api.setScore(0);
    overlay.hide();
    nextRound();
  }

  function fail() {
    state = "over";
    clearTimers();
    pads.forEach((_, i) => light(i, false));
    api.submit(round - 1);
    overlay.show({
      titleText: "Wrong light",
      copyText: `You held the pattern for ${round - 1} round${round - 1 === 1 ? "" : "s"}. The machine is patient.`,
      action: "Start again",
      onAction: begin,
    });
  }

  function press(index) {
    if (state !== "input") return;
    light(index, true);
    later(() => light(index, false), 180);
    if (sequence[step] !== index) {
      later(fail, 260);
      return;
    }
    step += 1;
    if (step === sequence.length) {
      state = "wait";
      step = 0;
      api.setScore(round);
      round += 1;
      readout.textContent = `Round ${round}`;
      later(nextRound, 620);
    }
  }

  wrap.addEventListener("pointerdown", (event) => {
    const pad = event.target.closest(".sn-pad");
    if (!pad) return;
    event.preventDefault();
    press(Number(pad.dataset.pad));
  });

  overlay.show({
    titleText: "Follow the Lights",
    copyText: "Four pads, one growing pattern. Watch the lights, then repeat them in order. One wrong pad and the machine wins.",
    action: "Start watching",
    onAction: begin,
  });

  return {
    restart() {
      begin();
    },
    destroy() {
      clearTimers();
      root.innerHTML = "";
    },
  };
}
