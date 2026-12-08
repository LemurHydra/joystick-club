/* Idle Arcade — click for tokens, buy machines, watch the counter run. */
import { COLORS, makeCanvas, makeOverlay } from "./shared.js";

const W = 480;
const H = 360;
const GENERATORS = [
  { name: "Claw Machine", base: 0.6, cost: 15 },
  { name: "Cabinet Row", base: 2.4, cost: 70 },
  { name: "Prize Counter", base: 9, cost: 320 },
  { name: "Neon Sign", base: 34, cost: 1400 },
];
const MILESTONE = 5000;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Idle Arcade: a big coin to tap and rows of machines to buy");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let state = "ready";
  let raf = 0;
  let last = 0;
  let tokens = 0;
  let total = 0;
  let clickPower = 1;
  let owned = [0, 0, 0, 0];
  let costMul = 1;
  let milestones = 0;
  let saveTimer = 0;
  let pop = 0;
  let toast = "";
  let toastAge = 0;

  const incomeMul = () => Math.pow(1.25, milestones);

  function costOf(index) {
    return Math.ceil(GENERATORS[index].cost * Math.pow(1.32, owned[index]));
  }

  function rate() {
    let sum = 0;
    for (let i = 0; i < GENERATORS.length; i += 1) sum += GENERATORS[i].base * owned[i];
    return sum * incomeMul();
  }

  function fmt(value) {
    if (value >= 1e9) return `${(value / 1e9).toFixed(2)}B`;
    if (value >= 1e6) return `${(value / 1e6).toFixed(2)}M`;
    if (value >= 1e3) return `${(value / 1e3).toFixed(2)}K`;
    return value < 10 ? value.toFixed(1) : String(Math.floor(value));
  }

  function reset() {
    tokens = 0;
    total = 0;
    clickPower = 1;
    owned = [0, 0, 0, 0];
    costMul = 1;
    milestones = 0;
    saveTimer = 0;
    pop = 0;
    toast = "";
    toastAge = 0;
    state = "run";
    api.setScore(0);
    api.submit(0);
    overlay.hide();
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  function tap() {
    const earn = clickPower * costMul * incomeMul();
    tokens += earn;
    total += earn;
    pop = 0.14;
  }

  function buy(index) {
    const price = costOf(index);
    if (tokens < price) return;
    tokens -= price;
    owned[index] += 1;
    pop = 0.1;
  }

  function buyMultiplier() {
    const price = 150 * Math.pow(4, Math.log2(costMul));
    if (tokens < price) return;
    tokens -= price;
    costMul *= 2;
    pop = 0.16;
  }

  function checkMilestones() {
    while (total >= (milestones + 1) * MILESTONE) {
      milestones += 1;
      toast = `Milestone ${milestones} — all income +25%`;
      toastAge = 2.6;
      pop = 0.2;
    }
  }

  function step(dt) {
    const gain = rate() * dt;
    tokens += gain;
    total += gain;
    checkMilestones();
    pop = Math.max(0, pop - dt);
    toastAge = Math.max(0, toastAge - dt);
    saveTimer -= dt;
    if (saveTimer <= 0) {
      saveTimer = 1;
      api.setScore(Math.floor(total));
      api.submit(Math.floor(total));
    }
  }

  function draw() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#1b1730");
    sky.addColorStop(1, "#0d0b14");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255,252,240,0.85)";
    ctx.font = "11px monospace";
    ctx.fillText("TOKENS", 12, 18);
    ctx.fillStyle = COLORS.paper;
    ctx.font = "bold 20px monospace";
    ctx.fillText(fmt(tokens), 12, 42);
    ctx.fillStyle = "rgba(255,252,240,0.5)";
    ctx.font = "10px monospace";
    ctx.fillText(`${fmt(rate())}/sec · ${fmt(total)} all time · ×${incomeMul().toFixed(2)}`, 12, 60);

    const target = (milestones + 1) * MILESTONE;
    const progress = Math.min(1, total / target);
    ctx.fillStyle = "rgba(255,252,240,0.12)";
    ctx.fillRect(12, 68, W - 24, 4);
    ctx.fillStyle = COLORS.paper;
    ctx.fillRect(12, 68, (W - 24) * progress, 4);

    const cx = W / 2;
    const cy = 143;
    const r = 50 + pop * 20;
    ctx.fillStyle = "#2b2418";
    ctx.beginPath();
    ctx.arc(cx, cy, r + 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.paper;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.ink;
    ctx.font = "bold 13px monospace";
    ctx.textAlign = "center";
    ctx.fillText("TAP", cx, cy - 2);
    ctx.font = "bold 18px monospace";
    ctx.fillText(`+${fmt(clickPower * costMul * incomeMul())}`, cx, cy + 22);
    ctx.textAlign = "left";

    for (let i = 0; i < GENERATORS.length; i += 1) {
      const gen = GENERATORS[i];
      const y = 206 + i * 36;
      const price = costOf(i);
      const affordable = tokens >= price;
      ctx.fillStyle = "#1a1622";
      ctx.fillRect(14, y, W - 28, 30);
      ctx.strokeStyle = "rgba(255,252,240,0.12)";
      ctx.lineWidth = 1;
      ctx.strokeRect(14, y, W - 28, 30);

      ctx.fillStyle = COLORS.cream;
      ctx.font = "10px monospace";
      ctx.fillText(gen.name, 24, y + 13);
      ctx.fillStyle = "rgba(255,252,240,0.45)";
      ctx.fillText(`${fmt(gen.base * incomeMul())}/s each · owned ${owned[i]}`, 24, y + 25);

      ctx.fillStyle = affordable ? COLORS.paper : "#3b3529";
      ctx.fillRect(W - 156, y + 4, 132, 22);
      ctx.fillStyle = affordable ? COLORS.ink : "rgba(255,252,240,0.4)";
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.fillText(`BUY ${fmt(price)}`, W - 90, y + 19);
      ctx.textAlign = "left";
    }

    const price = 150 * Math.pow(4, Math.log2(costMul));
    ctx.fillStyle = "rgba(255,252,240,0.5)";
    ctx.font = "10px monospace";
    ctx.fillText(`DOUBLE CLICKS  ${fmt(price)}   (x${costMul})`, 24, H - 6);

    if (toastAge > 0) {
      ctx.fillStyle = `rgba(239,193,68,${Math.min(1, toastAge)})`;
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.fillText(toast, W / 2, 100);
      ctx.textAlign = "left";
    }
  }

  function loop(now) {
    const dt = Math.min((now - (last || now)) / 1000, 0.05);
    last = now;
    if (state === "run") step(dt);
    draw();
    if (state === "run") raf = requestAnimationFrame(loop);
  }

  function onPointer(event) {
    if (state !== "run") return;
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * W;
    const y = ((event.clientY - rect.top) / rect.height) * H;

    if (Math.hypot(x - W / 2, y - 143) < 64) {
      tap();
      return;
    }
    if (y > H - 26 && y < H - 2) {
      buyMultiplier();
      return;
    }
    for (let i = 0; i < GENERATORS.length; i += 1) {
      const top = 206 + i * 36;
      if (y >= top && y <= top + 30 && x >= W - 156) buy(i);
    }
  }

  canvas.addEventListener("pointerdown", onPointer);

  draw();
  overlay.show({
    titleText: "Idle Arcade",
    copyText:
      "Tap the token to earn, then buy machines that earn while you sit there. Every machine gets dearer, every so often double your click, and every 5,000 tokens earned in a run is a milestone that lifts all income by 25% for the rest of it.",
    action: "Open the arcade",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      state = "over";
      api.submit(Math.floor(total));
      cancelAnimationFrame(raf);
      root.innerHTML = "";
    },
  };
}
