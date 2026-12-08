/* Small helpers shared by the cabinets */

export const COLORS = {
  ink: "#14110e",
  screen: "#0c0a09",
  cream: "#fffcf0",
  blue: "#2036de",
  paper: "#efc144",
  red: "#d93a2b",
  dim: "rgba(255,252,240,0.35)",
};

/* Every cabinet thinks in its own logical pixels, but the backing store is
   drawn at the screen's real density so lines and type stay crisp. */
const DPR = () => Math.min(2, Math.max(1, window.devicePixelRatio || 1));

export function makeOverlay(root) {
  const el = document.createElement("div");
  el.className = "overlay";
  el.hidden = true;
  el.innerHTML =
    '<p class="overlay__title"></p><p class="overlay__copy"></p><button type="button" class="btn btn--primary"></button>';
  root.append(el);

  const title = el.querySelector(".overlay__title");
  const copy = el.querySelector(".overlay__copy");
  const button = el.querySelector("button");

  return {
    el,
    show({ titleText, copyText, action, onAction }) {
      title.textContent = titleText;
      copy.textContent = copyText;
      if (action) {
        button.hidden = false;
        button.textContent = action;
        button.onclick = onAction || null;
      } else {
        button.hidden = true;
        button.onclick = null;
      }
      el.hidden = false;
    },
    hide() {
      el.hidden = true;
      button.onclick = null;
    },
  };
}

export function makeCanvas(root, width, height, label) {
  const canvas = document.createElement("canvas");
  const ratio = DPR();
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.className = "game-canvas";
  canvas.dataset.baseWidth = String(width);
  canvas.dataset.baseHeight = String(height);
  canvas.style.setProperty("--gw", `${width}px`);
  canvas.style.setProperty("--gh", `${height}px`);
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", label);
  root.append(canvas);

  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  /* A few cabinets measure the board with canvas.width/height. They want the
     design size, not the doubled backing store, so report that on the node. */
  Object.defineProperty(canvas, "width", { configurable: true, get: () => width });
  Object.defineProperty(canvas, "height", { configurable: true, get: () => height });
  return canvas;
}

/* On-screen d-pad for cabinets that would otherwise need a keyboard.
   Hidden on pointer devices by CSS; the buttons hold while pressed. */
export function makeTouchPad(root, { onDirection, onAction, action = "Fire", label = "On-screen controls" } = {}) {
  const pad = document.createElement("div");
  pad.className = "touchpad";
  pad.setAttribute("role", "group");
  pad.setAttribute("aria-label", label);

  const held = new Set();
  const stopDir = (dir) => {
    if (!held.has(dir)) return;
    held.delete(dir);
    onDirection?.(dir, false);
  };

  const directions = [
    ["up", "\u2191"],
    ["left", "\u2190"],
    ["down", "\u2193"],
    ["right", "\u2192"],
  ];

  for (const [dir, glyph] of directions) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `touchpad__key touchpad__key--${dir}`;
    button.textContent = glyph;
    button.setAttribute("aria-label", dir);
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      button.setPointerCapture?.(event.pointerId);
      button.classList.add("is-pressed");
      held.add(dir);
      onDirection?.(dir, true);
    });
    const release = (event) => {
      event.preventDefault();
      button.classList.remove("is-pressed");
      stopDir(dir);
    };
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("pointerleave", release);
    button.addEventListener("contextmenu", (event) => event.preventDefault());
    pad.append(button);
  }

  if (onAction) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "touchpad__key touchpad__key--action";
    button.textContent = action;
    button.addEventListener("click", (event) => {
      event.preventDefault();
      onAction();
    });
    pad.append(button);
  }

  root.append(pad);

  return {
    el: pad,
    releaseAll() {
      for (const dir of [...held]) stopDir(dir);
      pad.querySelectorAll(".is-pressed").forEach((el) => el.classList.remove("is-pressed"));
    },
  };
}

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export const rand = (min, max) => min + Math.random() * (max - min);

export function roundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
