/* Lane Defense — build towers along the road, survive the waves. */
import { COLORS, makeCanvas, makeOverlay } from "./shared.js";

const W = 480;
const H = 340;
const PATH = [
  [-20, 56],
  [96, 56],
  [96, 190],
  [232, 190],
  [232, 84],
  [356, 84],
  [356, 236],
  [500, 236],
];
const PADS = [
  { x: 52, y: 122 },
  { x: 168, y: 130 },
  { x: 294, y: 132 },
  { x: 418, y: 172 },
];
const TOWERS = [
  { name: "Dart", cost: 40, dmg: 1, range: 96, rate: 0.45, colour: COLORS.cream },
  { name: "Cannon", cost: 70, dmg: 3, range: 84, rate: 1.15, colour: COLORS.paper },
  { name: "Frost", cost: 55, dmg: 1, range: 108, rate: 0.8, colour: "#7fc8f8" },
];

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Lane Defense: a supply road, four build pads and incoming waves");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  const segments = [];
  let total = 0;
  for (let i = 1; i < PATH.length; i += 1) {
    const [x1, y1] = PATH[i - 1];
    const [x2, y2] = PATH[i];
    const length = Math.hypot(x2 - x1, y2 - y1);
    segments.push({ x1, y1, x2, y2, length, start: total });
    total += length;
  }

  let state = "ready";
  let raf = 0;
  let last = 0;
  let coins = 90;
  let lives = 10;
  let wave = 1;
  let built = [];
  let creeps = [];
  let queue = 0;
  let spawnTimer = 0;
  let rest = 0;
  let chosen = 0;
  let hint = "Pick a tower below, then tap a pad.";

  function reset() {
    coins = 90;
    lives = 10;
    wave = 1;
    built = [];
    creeps = [];
    queue = 6 + wave * 2;
    spawnTimer = 0;
    rest = 1.4;
    chosen = 0;
    hint = "Wave 1 on the road. Pick a tower below.";
    state = "run";
    api.setScore(0);
    overlay.hide();
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  function pointAt(distance) {
    let d = Math.max(0, distance);
    for (const seg of segments) {
      if (d <= seg.length) {
        const t = d / seg.length || 0;
        return { x: seg.x1 + (seg.x2 - seg.x1) * t, y: seg.y1 + (seg.y2 - seg.y1) * t };
      }
      d -= seg.length;
    }
    const end = PATH[PATH.length - 1];
    return { x: end[0], y: end[1] };
  }

  function startWave() {
    queue = 6 + wave * 2;
    spawnTimer = 0;
    hint = `Wave ${wave} on the road.`;
  }

  function finish() {
    state = "over";
    api.submit(wave - 1);
    overlay.show({
      titleText: "Road lost",
      copyText: `The convoy got through on wave ${wave}. ${wave - 1} wave${wave - 1 === 1 ? "" : "s"} held before that.`,
      action: "Rebuild the line",
      onAction: reset,
    });
    draw();
  }

  function addTower(index) {
    const pad = PADS[index];
    const existing = built.find((tower) => tower.pad === index);
    if (existing) {
      if (existing.level >= 3) {
        hint = "That tower is already at its best.";
        return;
      }
      if (coins < 40) {
        hint = "Upgrade costs 40. Not enough coins.";
        return;
      }
      coins -= 40;
      existing.level += 1;
      hint = `${TOWERS[existing.type].name} upgraded to level ${existing.level}.`;
      return;
    }
    const spec = TOWERS[chosen];
    if (coins < spec.cost) {
      hint = `${spec.name} costs ${spec.cost}. Kill a few more first.`;
      return;
    }
    coins -= spec.cost;
    built.push({ pad: index, type: chosen, level: 1, cooldown: 0, flash: 0, x: pad.x, y: pad.y });
    hint = `${spec.name} built.`;
  }

  function step(dt) {
    if (queue > 0) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnTimer = Math.max(0.35, 0.85 - wave * 0.03);
        queue -= 1;
        const hpMax = 3 + wave * 2;
        creeps.push({ d: 0, hp: hpMax, max: hpMax, speed: 38 + wave * 2.4, slow: 0 });
      }
    } else if (creeps.length === 0) {
      rest -= dt;
      if (rest <= 0) {
        wave += 1;
        coins += 24 + wave * 3;
        api.setScore(wave - 1);
        rest = 1.4;
        startWave();
      }
    }

    for (const creep of creeps) {
      creep.slow = Math.max(0, creep.slow - dt);
      creep.d += creep.speed * (creep.slow > 0 ? 0.45 : 1) * dt;
      if (creep.d >= total) {
        creep.gone = true;
        lives -= 1;
      }
    }
    creeps = creeps.filter((creep) => !creep.gone);
    if (lives <= 0) return finish();

    for (const tower of built) {
      const spec = TOWERS[tower.type];
      tower.flash = Math.max(0, tower.flash - dt);
      tower.cooldown -= dt;
      if (tower.cooldown > 0) continue;
      let target = null;
      let best = Infinity;
      for (const creep of creeps) {
        const at = pointAt(creep.d);
        const dist = Math.hypot(at.x - tower.x, at.y - tower.y);
        if (dist < spec.range + tower.level * 6 && dist < best) {
          best = dist;
          target = creep;
        }
      }
      if (target) {
        tower.cooldown = spec.rate * Math.max(0.55, 1 - tower.level * 0.12);
        tower.flash = 0.14;
        tower.tx = pointAt(target.d).x;
        tower.ty = pointAt(target.d).y;
        target.hp -= spec.dmg + tower.level - 1;
        if (tower.type === 2) target.slow = 1.1;
        if (target.hp <= 0) {
          target.gone = true;
          coins += 5 + Math.floor(wave / 2);
        }
      }
    }
    creeps = creeps.filter((creep) => !creep.gone);
  }

  function draw() {
    ctx.fillStyle = "#12100c";
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "#2a231b";
    ctx.lineWidth = 30;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(PATH[0][0], PATH[0][1]);
    for (let i = 1; i < PATH.length; i += 1) ctx.lineTo(PATH[i][0], PATH[i][1]);
    ctx.stroke();

    ctx.strokeStyle = "rgba(239,193,68,0.35)";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.moveTo(PATH[0][0], PATH[0][1]);
    for (let i = 1; i < PATH.length; i += 1) ctx.lineTo(PATH[i][0], PATH[i][1]);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < PADS.length; i += 1) {
      const pad = PADS[i];
      const tower = built.find((entry) => entry.pad === i);
      if (tower) {
        const spec = TOWERS[tower.type];
        ctx.fillStyle = "#241f1a";
        ctx.beginPath();
        ctx.arc(pad.x, pad.y, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = spec.colour;
        ctx.beginPath();
        ctx.arc(pad.x, pad.y, 8 + tower.level, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = COLORS.ink;
        ctx.font = "bold 9px monospace";
        ctx.textAlign = "center";
        ctx.fillText(String(tower.level), pad.x, pad.y + 3);
        ctx.textAlign = "left";
        if (tower.flash > 0 && tower.tx !== undefined) {
          ctx.strokeStyle = "rgba(255,252,240,0.65)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(pad.x, pad.y);
          ctx.lineTo(tower.tx, tower.ty);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = "rgba(255,252,240,0.3)";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(pad.x, pad.y, 15, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    for (const creep of creeps) {
      const at = pointAt(creep.d);
      ctx.fillStyle = creep.slow > 0 ? "#7fc8f8" : COLORS.red;
      ctx.beginPath();
      ctx.arc(at.x, at.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(23,19,16,0.6)";
      ctx.fillRect(at.x - 8, at.y - 13, 16, 3);
      ctx.fillStyle = COLORS.cream;
      ctx.fillRect(at.x - 8, at.y - 13, 16 * (creep.hp / creep.max), 3);
    }

    for (let i = 0; i < TOWERS.length; i += 1) {
      const spec = TOWERS[i];
      const x = 40 + i * 150;
      const active = i === chosen;
      ctx.fillStyle = active ? "#2e2618" : "#1b1712";
      ctx.fillRect(x - 30, 300, 140, 30);
      ctx.strokeStyle = active ? COLORS.paper : "rgba(255,252,240,0.2)";
      ctx.lineWidth = active ? 2 : 1;
      ctx.strokeRect(x - 30, 300, 140, 30);
      ctx.fillStyle = spec.colour;
      ctx.beginPath();
      ctx.arc(x - 14, 315, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.cream;
      ctx.font = "10px monospace";
      ctx.fillText(`${spec.name} ${spec.cost}`, x - 2, 312);
      ctx.fillStyle = "rgba(255,252,240,0.45)";
      ctx.fillText(`dmg ${spec.dmg} · rng ${spec.range}`, x - 2, 323);
    }

    ctx.fillStyle = "rgba(255,252,240,0.85)";
    ctx.font = "11px monospace";
    ctx.fillText(`COINS ${coins}`, 10, 18);
    ctx.fillText(`LIVES ${lives}`, 120, 18);
    ctx.fillText(`WAVE ${wave}`, 214, 18);
    ctx.fillStyle = "rgba(255,252,240,0.5)";
    ctx.font = "10px monospace";
    ctx.fillText(hint, 10, 290);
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

    if (y > 296) {
      for (let i = 0; i < TOWERS.length; i += 1) {
        const left = 10 + i * 150;
        if (x > left && x < left + 140) {
          chosen = i;
          hint = `${TOWERS[i].name} selected — tap a pad to build.`;
        }
      }
      return;
    }

    let nearest = -1;
    let best = 30;
    for (let i = 0; i < PADS.length; i += 1) {
      const dist = Math.hypot(PADS[i].x - x, PADS[i].y - y);
      if (dist < best) {
        best = dist;
        nearest = i;
      }
    }
    if (nearest >= 0) addTower(nearest);
  }

  canvas.addEventListener("pointerdown", onPointer);

  draw();
  overlay.show({
    titleText: "Lane Defense",
    copyText:
      "Creeps follow the road from the left. Pick a tower from the bar, tap a pad to build it, and tap a built tower to upgrade it. Every creep that reaches the far edge costs a life. Ten lives, endless waves.",
    action: "Open the road",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      state = "over";
      cancelAnimationFrame(raf);
      root.innerHTML = "";
    },
  };
}
