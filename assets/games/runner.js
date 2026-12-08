import { makeCanvas, makeOverlay, rand } from "./shared.js";

const W = 420;
const H = 280;
const GROUND = H - 46;
const GRAVITY = 2100;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "run";
  root.append(wrap);

  const canvas = makeCanvas(wrap, W, H, "Long Run: jump the rocks and keep going");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let hero = { y: 0, vy: 0, onGround: true };
  let obstacles = [];
  let distance = 0;
  let speed = 190;
  let playing = false;
  let raf = 0;
  let last = 0;
  let spawn = 320;
  let score = 0;
  let dust = 0;

  function reset() {
    hero = { y: 0, vy: 0, onGround: true };
    obstacles = [];
    distance = 0;
    speed = 190;
    spawn = 340;
    score = 0;
    dust = 0;
    api.setScore(0);
  }

  function start() {
    reset();
    playing = true;
    overlay.hide();
  }

  function end() {
    playing = false;
    api.submit(score);
    overlay.show({
      titleText: "Tripped",
      copyText: `${score} metres before the ground got in the way.`,
      action: "Run it again",
      onAction: start,
    });
  }

  function jump() {
    if (!playing || !hero.onGround) return;
    hero.vy = -720;
    hero.onGround = false;
  }

  function draw() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#0d1a33");
    sky.addColorStop(1, "#2036de");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255,252,240,0.14)";
    for (let i = 0; i < 5; i += 1) {
      const x = ((distance * 0.04 + i * 110) % (W + 160)) - 80;
      ctx.beginPath();
      ctx.arc(x, 60 + (i % 3) * 22, 26 + (i % 2) * 8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#14110e";
    ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = "rgba(239,193,68,0.6)";
    for (let i = 0; i < 24; i += 1) {
      const x = (i * 30 - (distance * 1.4) % 30 + W) % W;
      ctx.fillRect(x, GROUND + 8, 14, 2);
    }

    for (const rock of obstacles) {
      ctx.fillStyle = "#3a2f26";
      ctx.fillRect(rock.x, GROUND - rock.h, rock.w, rock.h);
      ctx.fillStyle = "#5b4636";
      ctx.fillRect(rock.x + 3, GROUND - rock.h + 3, rock.w - 6, 5);
    }

    const heroY = GROUND - 34 + hero.y;
    ctx.fillStyle = "#efc144";
    ctx.fillRect(78, heroY + 16, 16, 18);
    ctx.beginPath();
    ctx.arc(88, heroY + 10, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#14110e";
    ctx.fillRect(84, heroY + 6, 3, 3);
    ctx.fillStyle = "#2036de";
    const legSwing = hero.onGround ? Math.sin(distance / 12) * 5 : 4;
    ctx.fillRect(80, heroY + 33, 5, 5 + legSwing);
    ctx.fillRect(89, heroY + 33, 5, 5 - legSwing);

    ctx.fillStyle = "rgba(255,252,240,0.85)";
    ctx.font = "12px monospace";
    ctx.fillText(`${score} m`, 12, 22);
  }

  function step(now) {
    const dt = Math.min(now - (last || now), 48) / 1000;
    last = now;

    if (playing) {
      speed = 190 + distance * 0.22;
      distance += speed * dt;
      const nextScore = Math.floor(distance / 10);
      if (nextScore !== score) {
        score = nextScore;
        api.setScore(score);
      }

      hero.vy += GRAVITY * dt;
      hero.y += hero.vy * dt;
      if (hero.y > 0) {
        hero.y = 0;
        hero.vy = 0;
        hero.onGround = true;
      }

      spawn -= speed * dt;
      if (spawn <= 0) {
        spawn = speed * rand(0.8, 1.15);
        const h = rand(20, 38);
        obstacles.push({ x: W + 10, w: rand(20, 30), h });
      }

      for (const rock of obstacles) rock.x -= speed * dt;
      obstacles = obstacles.filter((rock) => rock.x + rock.w > -20);

      const heroBox = { x: 76, y: GROUND - 34 + hero.y, w: 22, h: 36 };
      for (const rock of obstacles) {
        const rockBox = { x: rock.x, y: GROUND - rock.h, w: rock.w, h: rock.h };
        if (
          heroBox.x < rockBox.x + rockBox.w &&
          heroBox.x + heroBox.w > rockBox.x &&
          heroBox.y < rockBox.y + rockBox.h &&
          heroBox.y + heroBox.h > rockBox.y
        ) {
          end();
          break;
        }
      }
    }

    draw();
    raf = requestAnimationFrame(step);
  }

  const onKeyDown = (event) => {
    if (event.key !== " " && event.code !== "Space") return;
    event.preventDefault();
    jump();
  };
  const onPointer = (event) => {
    event.preventDefault();
    jump();
  };

  window.addEventListener("keydown", onKeyDown);
  canvas.addEventListener("pointerdown", onPointer);

  reset();
  raf = requestAnimationFrame(step);

  overlay.show({
    titleText: "Long Run",
    copyText: "The runner never stops. Press space or tap the track to jump a rock. The pace climbs with every metre, so the gaps get shorter as you go.",
    action: "Start running",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      canvas.removeEventListener("pointerdown", onPointer);
      root.innerHTML = "";
    },
  };
}
