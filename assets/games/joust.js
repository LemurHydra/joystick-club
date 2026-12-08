/* Sky Joust — flap hard, strike from above, three passes at the rival flier. */
import { makeCanvas, makeOverlay, COLORS, clamp } from "./shared.js";

const W = 480;
const H = 320;
const GROUND = H - 20;
const GRAVITY = 840;
const FLAP = -300;
const GLIDE = 118;
const ROUNDS = 3;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Sky Joust: two fliers duelling above the ground");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let player = { x: 72, y: H * 0.34, vy: 0 };
  let rival = { x: W - 72, y: H * 0.44, vy: 0 };
  let rounds = 1;
  let wins = 0;
  let losses = 0;
  let state = "ready";
  let pause = 0;
  let raf = 0;
  let last = 0;
  let rivalThink = 0;
  let flash = 0;
  let flashColour = COLORS.paper;

  function placeFliers() {
    player = { x: 72, y: H * 0.32 + Math.random() * 40, vy: 0 };
    rival = { x: W - 72, y: H * 0.4 + Math.random() * 40, vy: 0 };
    rivalThink = 260;
    state = "run";
  }

  function paintHud() {
    api.setScore(wins);
  }

  function draw() {
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
    sky.addColorStop(0, "#1a1230");
    sky.addColorStop(1, "#2b1a33");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#20170f";
    ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = "rgba(239,193,68,0.3)";
    ctx.fillRect(0, GROUND, W, 2);

    const bird = (flier, colour, facing) => {
      ctx.save();
      ctx.translate(flier.x, flier.y);
      ctx.scale(facing, 1);
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(-8, 9);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-8, -9);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = COLORS.cream;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(6, -2);
      ctx.lineTo(22, -9);
      ctx.stroke();
      ctx.restore();
    };

    bird(player, COLORS.paper, 1);
    bird(rival, COLORS.red, -1);

    if (flash > 0) {
      ctx.fillStyle = flashColour;
      ctx.globalAlpha = clamp(flash / 260, 0, 0.35);
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = "rgba(255,252,240,0.75)";
    ctx.font = "12px monospace";
    ctx.fillText(`PASS ${Math.min(rounds, ROUNDS)}/${ROUNDS}   WINS ${wins}`, 10, H - 6);
  }

  function endMatch(titleText, copyText) {
    state = "over";
    api.submit(wins);
    overlay.show({ titleText, copyText, action: "Joust again", onAction: reset });
  }

  function scorePass(playerWon) {
    if (playerWon) wins += 1;
    else losses += 1;
    paintHud();
    flash = 260;
    flashColour = playerWon ? COLORS.paper : COLORS.red;
    state = "pause";
    pause = 900;
  }

  function nextPass() {
    if (rounds >= ROUNDS) {
      if (wins > losses) endMatch("Lances up", `${wins} passes to ${losses}. The rival is on the ground.`);
      else if (wins === losses) endMatch("All square", `${wins} passes each. Nobody fell.`);
      else endMatch("Unhorsed", `${wins} passes to ${losses}. The rival keeps the sky.`);
      return;
    }
    rounds += 1;
    placeFliers();
  }

  function step(now) {
    const dt = Math.min(now - (last || now), 40) / 1000;
    last = now;
    if (flash > 0) flash -= dt * 1000;

    if (state === "pause") {
      pause -= dt * 1000;
      if (pause <= 0) nextPass();
    }

    if (state === "run") {
      player.vy += GRAVITY * dt;
      player.y += player.vy * dt;
      rival.vy += GRAVITY * dt;
      rival.y += rival.vy * dt;

      player.x = Math.min(player.x + GLIDE * dt, W / 2 - 6);
      rival.x = Math.max(rival.x - GLIDE * dt, W / 2 + 6);

      rivalThink -= dt * 1000;
      if (rivalThink <= 0) {
        const target = player.y - 14;
        if (rival.y > target) rival.vy = FLAP;
        rivalThink = 240 + Math.random() * 260;
      }

      if (player.y < 14 && player.vy < 0) player.vy = 0;
      if (rival.y < 14 && rival.vy < 0) rival.vy = 0;

      const playerDown = player.y > GROUND - 10;
      const rivalDown = rival.y > GROUND - 10;

      if (playerDown || rivalDown) {
        scorePass(!playerDown && rivalDown);
        if (playerDown) {
          player.y = GROUND - 10;
          player.vy = 0;
        }
        if (rivalDown) {
          rival.y = GROUND - 10;
          rival.vy = 0;
        }
        draw();
        raf = requestAnimationFrame(step);
        return;
      }

      if (Math.abs(player.x - rival.x) < 26) {
        scorePass(player.y + 6 < rival.y);
      }
    }

    draw();
    raf = requestAnimationFrame(step);
  }

  function flap() {
    if (state !== "run") return;
    player.vy = FLAP;
  }

  function onKeyDown(event) {
    if (event.key !== " " && event.code !== "Space" && event.key !== "ArrowUp" && event.code !== "KeyW") return;
    if (state === "run") event.preventDefault();
    flap();
  }

  function onPointer(event) {
    event.preventDefault();
    flap();
  }

  window.addEventListener("keydown", onKeyDown);
  canvas.addEventListener("pointerdown", onPointer);

  function reset() {
    rounds = 1;
    wins = 0;
    losses = 0;
    flash = 0;
    placeFliers();
    paintHud();
    overlay.hide();
    draw();
  }

  paintHud();
  draw();
  raf = requestAnimationFrame(step);

  overlay.show({
    titleText: "Sky Joust",
    copyText: "Tap or press space to flap. Glide at the rival flier and hit it from above to win the pass; meet it low and you lose. Three passes, most wins takes the sky.",
    action: "Mount up",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      state = "over";
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      canvas.removeEventListener("pointerdown", onPointer);
      root.innerHTML = "";
    },
  };
}
