/* Cloud Bounce — keep bouncing upward on an endless tower of platforms. */
import { makeCanvas, makeOverlay, COLORS, rand } from "./shared.js";

const W = 380;
const H = 460;
const GRAVITY = 0.52;
const BOUNCE = -12.6;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Cloud Bounce: a bouncing dot climbing platforms");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  const player = { x: W / 2, y: 360, vx: 0, vy: 0 };
  let platforms = [];
  let camera = 0;
  let highest = 0;
  let best = 0;
  let state = "ready";
  let raf = 0;
  let last = 0;
  const keys = new Set();

  function addPlatform(y) {
    const w = rand(62, 88);
    platforms.push({ x: rand(6, W - w - 6), y, w });
  }

  function reset() {
    platforms = [];
    camera = 0;
    player.x = W / 2;
    player.y = 360;
    player.vx = 0;
    player.vy = -6.4;
    addPlatform(400);
    highest = 400;
    while (highest > -260) {
      highest -= rand(64, 94);
      addPlatform(highest);
    }
    best = 0;
    state = "play";
    api.setScore(0);
    overlay.hide();
  }

  function end() {
    state = "done";
    api.submit(best);
    overlay.show({
      titleText: "Fell out",
      copyText: `You climbed ${best} metres before the clouds ran out.`,
      action: "Bounce again",
      onAction: reset,
    });
  }

  function update(dt) {
    const k = Math.min(dt, 40) / 16.7;

    if (state === "play") {
      const steer = (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0);
      player.vx += steer * 0.9 * k;
      player.vx *= 0.9;
      player.vx = Math.max(-5.6, Math.min(5.6, player.vx));

      const prevFeet = player.y + 11;
      player.vy += GRAVITY * k;
      player.y += player.vy * k;
      player.x += player.vx * k;

      if (player.x < 12) {
        player.x = 12;
        player.vx = Math.abs(player.vx) * 0.6;
      }
      if (player.x > W - 12) {
        player.x = W - 12;
        player.vx = -Math.abs(player.vx) * 0.6;
      }

      if (player.vy > 0) {
        const feet = player.y + 11;
        for (const platform of platforms) {
          if (feet >= platform.y && prevFeet <= platform.y + 8) {
            if (player.x > platform.x - 8 && player.x < platform.x + platform.w + 8) {
              player.y = platform.y - 11;
              player.vy = BOUNCE;
              break;
            }
          }
        }
      }

      if (player.y < camera + 200) camera = player.y - 200;

      const climbed = Math.max(0, Math.round((400 - player.y) / 10));
      if (climbed > best) {
        best = climbed;
        api.setScore(best);
      }

      while (highest > camera - 240) {
        highest -= rand(62, 92);
        addPlatform(highest);
      }
      platforms = platforms.filter((platform) => platform.y < camera + H + 120);

      if (player.y - camera > H + 60) end();
    }
  }

  function draw() {
    ctx.fillStyle = "#0b0908";
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(0, -camera);

    for (const platform of platforms) {
      ctx.fillStyle = "#2a241e";
      ctx.fillRect(platform.x, platform.y, platform.w, 10);
      ctx.fillStyle = COLORS.paper;
      ctx.fillRect(platform.x, platform.y, platform.w, 3);
    }

    ctx.fillStyle = COLORS.cream;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0b0908";
    ctx.beginPath();
    ctx.arc(player.x - 3.5, player.y - 3, 2, 0, Math.PI * 2);
    ctx.arc(player.x + 3.5, player.y - 3, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    ctx.fillStyle = "rgba(255,252,240,0.75)";
    ctx.font = "12px monospace";
    ctx.fillText(`${best} m`, 10, 20);
  }

  function step(now) {
    const dt = Math.min(now - (last || now), 48);
    last = now;
    update(dt);
    draw();
    raf = requestAnimationFrame(step);
  }

  const keyMap = { ArrowLeft: "left", ArrowRight: "right", KeyA: "left", KeyD: "right" };

  function onKeyDown(event) {
    const action = keyMap[event.key] || keyMap[event.code];
    if (action) {
      if (state === "play") event.preventDefault();
      keys.add(action);
    }
  }
  const onKeyUp = (event) => {
    const action = keyMap[event.key] || keyMap[event.code];
    if (action) keys.delete(action);
  };

  canvas.addEventListener("pointermove", (event) => {
    if (state !== "play") return;
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * W;
    keys.delete("left");
    keys.delete("right");
    keys.add(x < player.x - 10 ? "left" : x > player.x + 10 ? "right" : "none");
  });
  canvas.addEventListener("pointerleave", () => {
    keys.delete("left");
    keys.delete("right");
    keys.delete("none");
  });

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  reset();
  state = "ready";
  raf = requestAnimationFrame(step);

  overlay.show({
    titleText: "Cloud Bounce",
    copyText: "The dot bounces by itself. Steer with left and right, land on the platforms, and keep climbing. Fall past the bottom and the run is over.",
    action: "Start climbing",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      keys.clear();
      root.innerHTML = "";
    },
  };
}
