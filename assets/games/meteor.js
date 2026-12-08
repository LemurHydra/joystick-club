import { makeCanvas, makeOverlay, clamp, rand } from "./shared.js";

const W = 360;
const H = 460;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "met";
  root.append(wrap);

  const canvas = makeCanvas(wrap, W, H, "Meteor Dodge: one ship under a shower of rocks");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  const stars = Array.from({ length: 46 }, () => ({ x: rand(0, W), y: rand(0, H), r: rand(0.6, 1.6) }));

  let ship = { x: W / 2 };
  let rocks = [];
  let playing = false;
  let elapsed = 0;
  let spawn = 300;
  let score = 0;
  let raf = 0;
  let last = 0;
  const keys = new Set();

  function reset() {
    ship = { x: W / 2 };
    rocks = [];
    elapsed = 0;
    spawn = 300;
    score = 0;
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
      titleText: "Hull breach",
      copyText: `${score} second${score === 1 ? "" : "s"} in the field. The rocks always win eventually.`,
      action: "Fly again",
      onAction: start,
    });
  }

  function draw() {
    ctx.fillStyle = "#08070b";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,252,240,0.35)";
    for (const star of stars) {
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const rock of rocks) {
      ctx.fillStyle = "#5b4636";
      ctx.beginPath();
      ctx.arc(rock.x, rock.y, rock.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#7d6149";
      ctx.beginPath();
      ctx.arc(rock.x - rock.r * 0.28, rock.y - rock.r * 0.3, rock.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(20,17,14,0.5)";
      ctx.beginPath();
      ctx.arc(rock.x + rock.r * 0.3, rock.y + rock.r * 0.25, rock.r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }

    const y = H - 34;
    ctx.fillStyle = "#efc144";
    ctx.beginPath();
    ctx.moveTo(ship.x, y - 16);
    ctx.lineTo(ship.x + 13, y + 12);
    ctx.lineTo(ship.x, y + 7);
    ctx.lineTo(ship.x - 13, y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#2036de";
    ctx.fillRect(ship.x - 4, y + 6, 8, 8 + Math.abs(Math.sin(elapsed / 90)) * 8);

    ctx.fillStyle = "rgba(255,252,240,0.7)";
    ctx.font = "12px monospace";
    ctx.fillText(`${Math.floor(elapsed / 1000)}s`, 10, 20);
  }

  function step(now) {
    const dt = Math.min(now - (last || now), 48);
    last = now;

    if (playing) {
      elapsed += dt;
      const speed = 2.4 + elapsed / 9000;
      if (keys.has("left")) ship.x -= speed;
      if (keys.has("right")) ship.x += speed;
      ship.x = clamp(ship.x, 16, W - 16);

      spawn -= dt;
      if (spawn <= 0) {
        spawn = Math.max(140, 520 - elapsed / 12);
        rocks.push({
          x: rand(14, W - 14),
          y: -18,
          r: rand(9, 17),
          vy: 90 + elapsed / 30 + rand(0, 50),
        });
      }

      for (const rock of rocks) rock.y += (rock.vy * dt) / 1000;
      rocks = rocks.filter((rock) => rock.y < H + 30);

      const next = Math.floor(elapsed / 1000);
      if (next !== score) {
        score = next;
        api.setScore(score);
      }

      for (const rock of rocks) {
        if (Math.hypot(rock.x - ship.x, rock.y - (H - 30)) < rock.r + 11) {
          end();
          break;
        }
      }
    }

    draw();
    raf = requestAnimationFrame(step);
  }

  function move(event) {
    if (!playing) return;
    const rect = canvas.getBoundingClientRect();
    ship.x = clamp(((event.clientX - rect.left) / rect.width) * W, 16, W - 16);
  }

  const keyMap = { ArrowLeft: "left", ArrowRight: "right", KeyA: "left", KeyD: "right" };
  const onKeyDown = (event) => {
    const dir = keyMap[event.key] || keyMap[event.code];
    if (!dir) return;
    if (playing) event.preventDefault();
    keys.add(dir);
  };
  const onKeyUp = (event) => {
    const dir = keyMap[event.key] || keyMap[event.code];
    if (dir) keys.delete(dir);
  };

  canvas.addEventListener("pointermove", move);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  reset();
  raf = requestAnimationFrame(step);

  overlay.show({
    titleText: "Meteor Dodge",
    copyText: "Rocks fall faster the longer you last. Slide the ship along the bottom with the arrow keys or by moving the pointer. One touch and the flight is over.",
    action: "Launch",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointermove", move);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      keys.clear();
      root.innerHTML = "";
    },
  };
}
