import { makeCanvas, makeOverlay, rand } from "./shared.js";

const W = 400;
const H = 460;
const SECONDS = 60;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "bub";
  root.append(wrap);

  const canvas = makeCanvas(wrap, W, H, "Bubble Pop: rising bubbles, quick clicks");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let bubbles = [];
  let pops = [];
  let score = 0;
  let combo = 0;
  let lastPop = 0;
  let left = SECONDS;
  let playing = false;
  let raf = 0;
  let last = 0;
  let spawn = 400;
  let clock = 0;
  let flash = 0;

  function reset() {
    bubbles = [];
    pops = [];
    score = 0;
    combo = 0;
    lastPop = 0;
    left = SECONDS;
    spawn = 380;
    flash = 0;
    api.setScore(0);
  }

  function start() {
    clearInterval(clock);
    reset();
    playing = true;
    overlay.hide();
    clock = setInterval(() => {
      left -= 1;
      if (left <= 0) finish("Time");
    }, 1000);
  }

  function finish(titleText) {
    playing = false;
    clearInterval(clock);
    api.submit(score);
    overlay.show({
      titleText,
      copyText: `${score} points, best chain ${combo}. Bomb bubbles are the ones that bite.`,
      action: "Pop again",
      onAction: start,
    });
  }

  function draw() {
    ctx.fillStyle = "#0a1730";
    ctx.fillRect(0, 0, W, H);
    if (flash > 0) {
      ctx.fillStyle = `rgba(217,58,43,${Math.min(0.4, flash / 600)})`;
      ctx.fillRect(0, 0, W, H);
    }

    for (const bubble of bubbles) {
      const radius = bubble.r;
      ctx.beginPath();
      ctx.arc(bubble.x, bubble.y, radius, 0, Math.PI * 2);
      if (bubble.bomb) {
        ctx.fillStyle = "#4a1a16";
        ctx.fill();
        ctx.strokeStyle = "#d93a2b";
      } else {
        ctx.fillStyle = "rgba(143,198,255,0.16)";
        ctx.fill();
        ctx.strokeStyle = "rgba(180,225,255,0.75)";
      }
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = bubble.bomb ? "#ff8a7a" : "rgba(255,252,240,0.75)";
      ctx.beginPath();
      ctx.arc(bubble.x - radius * 0.32, bubble.y - radius * 0.34, radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
      if (bubble.bomb) {
        ctx.strokeStyle = "#ff8a7a";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(bubble.x - 6, bubble.y - 6);
        ctx.lineTo(bubble.x + 6, bubble.y + 6);
        ctx.moveTo(bubble.x + 6, bubble.y - 6);
        ctx.lineTo(bubble.x - 6, bubble.y + 6);
        ctx.stroke();
      }
    }

    for (const pop of pops) {
      ctx.fillStyle = `rgba(239,193,68,${Math.max(0, 1 - pop.age / 700)})`;
      ctx.font = "bold 14px monospace";
      ctx.fillText(pop.text, pop.x - 12, pop.y - pop.age / 24);
    }

    ctx.fillStyle = "rgba(255,252,240,0.85)";
    ctx.font = "13px monospace";
    ctx.fillText(`${score}`, 12, 24);
    ctx.fillText(`${Math.max(0, left)}s`, W - 48, 24);
    if (combo > 1) {
      ctx.fillStyle = "#efc144";
      ctx.fillText(`x${combo}`, W / 2 - 10, 24);
    }
  }

  function step(now) {
    const dt = Math.min(now - (last || now), 48);
    last = now;

    if (playing) {
      if (flash > 0) flash -= dt;

      spawn -= dt;
      if (spawn <= 0) {
        spawn = Math.max(210, 430 - (SECONDS - left) * 4);
        const bomb = Math.random() < 0.16;
        bubbles.push({
          x: rand(24, W - 24),
          y: H + 26,
          r: bomb ? rand(14, 19) : rand(13, 25),
          vy: rand(34, 68) + (SECONDS - left) * 0.5,
          bomb,
        });
      }

      for (const bubble of bubbles) bubble.y -= (bubble.vy * dt) / 1000;
      bubbles = bubbles.filter((bubble) => bubble.y > -40);

      for (const pop of pops) pop.age += dt;
      pops = pops.filter((pop) => pop.age < 700);
    }

    draw();
    raf = requestAnimationFrame(step);
  }

  function popAt(x, y) {
    if (!playing) return;
    for (let i = bubbles.length - 1; i >= 0; i -= 1) {
      const bubble = bubbles[i];
      if (Math.hypot(bubble.x - x, bubble.y - y) > bubble.r + 4) continue;
      bubbles.splice(i, 1);
      const now = performance.now();
      if (bubble.bomb) {
        score = Math.max(0, score - 25);
        combo = 0;
        flash = 520;
        pops.push({ x, y, text: "-25", age: 0 });
      } else {
        combo = now - lastPop < 950 ? Math.min(combo + 1, 6) : 1;
        lastPop = now;
        const gained = 10 * combo;
        score += gained;
        pops.push({ x, y, text: `+${gained}`, age: 0 });
      }
      api.setScore(score);
      return;
    }
  }

  function pointer(event) {
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    popAt(((event.clientX - rect.left) / rect.width) * W, ((event.clientY - rect.top) / rect.height) * H);
  }

  canvas.addEventListener("pointerdown", pointer);

  reset();
  raf = requestAnimationFrame(step);

  overlay.show({
    titleText: "Bubble Pop",
    copyText: "Bubbles float up for sixty seconds. Click or tap them: pop one after another inside a second and the chain multiplier climbs. The dark ones with a cross cost you points and break the chain.",
    action: "Start popping",
    onAction: start,
  });

  return {
    restart() {
      start();
    },
    destroy() {
      playing = false;
      cancelAnimationFrame(raf);
      clearInterval(clock);
      canvas.removeEventListener("pointerdown", pointer);
      root.innerHTML = "";
    },
  };
}
