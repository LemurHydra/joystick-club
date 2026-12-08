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
  canvas.width = width;
  canvas.height = height;
  canvas.className = "game-canvas";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", label);
  root.append(canvas);
  return canvas;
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
