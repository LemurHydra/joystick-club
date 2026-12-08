/* Tower Stack — drop sliding blocks, keep the overlap, lose the overhang. */
import { makeCanvas, makeOverlay, COLORS } from "./shared.js";

const W = 380;
const H = 480;
const BLOCK_H = 22;
const START_W = 120;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Tower Stack: blocks sliding over a growing tower");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let stack = [];
  let block = { x: 0, w: START_W, dir: 1, speed: 2.2 };
  let state = "ready";
  let score = 0;
  let raf = 0;
  let last = 0;
  let flash = 0;

  function spawn(width) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    block = {
      x: dir > 0 ? 0 : W - width,
      w: width,
      dir,
      speed: 2.1 + stack.length * 0.09,
    };
  }

  function reset() {
    stack = [{ x: (W - START_W) / 2, w: START_W }];
    spawn(START_W);
    score = 0;
    state = "play";
    flash = 0;
    api.setScore(0);
    overlay.hide();
  }

  function gameOver() {
    state = "done";
    api.submit(score);
    overlay.show({
      titleText: "Tower down",
      copyText: `You stacked ${score} block${score === 1 ? "" : "s"} before missing the tower.`,
      action: "Build again",
      onAction: reset,
    });
  }

  function drop() {
    if (state !== "play") return;
    const top = stack[stack.length - 1];
    const left = Math.max(block.x, top.x);
    const right = Math.min(block.x + block.w, top.x + top.w);
    const overlap = right - left;
    if (overlap <= 0) {
      gameOver();
      return;
    }
    const perfect = Math.abs(block.x - top.x) < 3 && Math.abs(block.w - top.w) < 3;
    const width = perfect ? top.w : overlap;
    const x = perfect ? top.x : left;
    stack.push({ x, w: width });
    score = stack.length - 1;
    api.setScore(score);
    flash = perfect ? 200 : 0;
    spawn(width);
  }

  function cameraOffset() {
    return Math.max(0, (stack.length - 13) * BLOCK_H);
  }

  function update(dt) {
    const k = Math.min(dt, 40) / 16.7;
    if (state !== "play") return;
    if (flash > 0) flash -= dt;
    block.x += block.dir * block.speed * k;
    if (block.x <= 0) {
      block.x = 0;
      block.dir = 1;
    }
    if (block.x + block.w >= W) {
      block.x = W - block.w;
      block.dir = -1;
    }
  }

  function draw() {
    const offset = cameraOffset();
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "#161210");
    grad.addColorStop(1, "#0b0908");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    stack.forEach((item, index) => {
      const y = H - 40 - (index + 1) * BLOCK_H + offset;
      ctx.fillStyle = index % 2 === 0 ? COLORS.cream : COLORS.paper;
      ctx.fillRect(item.x, y, item.w, BLOCK_H - 2);
    });

    const movingY = H - 40 - (stack.length + 1) * BLOCK_H + offset;
    ctx.fillStyle = flash > 0 && Math.floor(flash / 60) % 2 === 0 ? COLORS.paper : COLORS.blue;
    ctx.fillRect(block.x, movingY, block.w, BLOCK_H - 2);
    ctx.fillStyle = "rgba(255,252,240,0.25)";
    ctx.fillRect(block.x, movingY, block.w, 3);

    ctx.fillStyle = "rgba(255,252,240,0.7)";
    ctx.font = "12px monospace";
    ctx.fillText(`${score} blocks`, 10, 20);
  }

  function step(now) {
    const dt = Math.min(now - (last || now), 48);
    last = now;
    update(dt);
    draw();
    raf = requestAnimationFrame(step);
  }

  const onKeyDown = (event) => {
    if (event.key !== " " && event.code !== "Space") return;
    event.preventDefault();
    drop();
  };

  canvas.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    drop();
  });

  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn twr-drop";
  button.textContent = "Drop block";
  button.addEventListener("click", drop);
  root.append(button);

  window.addEventListener("keydown", onKeyDown);

  reset();
  state = "ready";
  raf = requestAnimationFrame(step);

  overlay.show({
    titleText: "Tower Stack",
    copyText: "Blocks slide from side to side. Drop each one on the tower — the overlap stays, the overhang is cut away. Miss the tower and the build ends.",
    action: "Lay the first block",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      root.innerHTML = "";
    },
  };
}
