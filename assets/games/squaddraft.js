/* Squad Draft — buy three or five, then let them fight it out. */
import { COLORS, makeCanvas, makeOverlay } from "./shared.js";

const W = 480;
const H = 340;
const POOL = [
  { name: "Blade", atk: 2, hp: 3, cost: 3, colour: "#e07a5f" },
  { name: "Archer", atk: 3, hp: 2, cost: 4, colour: "#e0b25f" },
  { name: "Golem", atk: 1, hp: 7, cost: 4, colour: "#8d9bb5" },
  { name: "Mage", atk: 4, hp: 2, cost: 5, colour: "#a07ad6" },
  { name: "Hunter", atk: 2, hp: 4, cost: 4, colour: "#7fc8f8" },
  { name: "Duelist", atk: 5, hp: 2, cost: 5, colour: "#d93a2b" },
];
const SLOT_X = [76, 158, 240, 322, 404];
const CARD_X = [24, 176, 328];

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Squad Draft: a shop of fighters above your squad and the house squad");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let state = "ready";
  let raf = 0;
  let last = 0;
  let round = 1;
  let lives = 3;
  let streak = 0;
  let wins = 0;
  let gold = 8;
  let shop = [];
  let squad = [];
  let house = [];
  let battle = null;
  let notice = "";
  let betweenTimer = 0;

  function rollShop() {
    shop = [];
    const bag = [...POOL];
    for (let i = 0; i < 3; i += 1) {
      const pick = Math.floor(Math.random() * bag.length);
      shop.push(bag.splice(pick, 1)[0]);
    }
  }

  function startRound() {
    gold = 6 + Math.floor(round / 2) + streak * 2;
    rollShop();
    squad = squad.filter((unit) => unit.hp > 0);
    house = [];
    const count = Math.min(5, 1 + Math.floor(round / 2));
    for (let i = 0; i < count; i += 1) {
      const base = POOL[Math.floor(Math.random() * POOL.length)];
      const bump = Math.floor((round - 1) / 2);
      house.push({
        name: base.name,
        atk: base.atk + bump,
        hp: base.hp + bump,
        maxHp: base.hp + bump,
        colour: base.colour,
      });
    }
    notice = `Round ${round}. Draft a squad, then send them in.`;
    state = "draft";
    draw();
  }

  function reset() {
    round = 1;
    lives = 3;
    streak = 0;
    wins = 0;
    squad = [];
    battle = null;
    betweenTimer = 0;
    api.setScore(0);
    overlay.hide();
    startRound();
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  function finish() {
    state = "over";
    api.submit(wins);
    overlay.show({
      titleText: "Outdrafted",
      copyText: `${wins} round${wins === 1 ? "" : "s"} won before the house found a better squad. Streak ended at ${streak}.`,
      action: "Draft again",
      onAction: reset,
    });
    draw();
  }

  function buy(index) {
    const unit = shop[index];
    if (!unit) return;
    if (squad.length >= 5) {
      notice = "Five is the whole bench. Send them in.";
      return;
    }
    if (gold < unit.cost) {
      notice = `${unit.name} costs ${unit.cost}. You have ${gold}.`;
      return;
    }
    gold -= unit.cost;
    squad.push({ ...unit, maxHp: unit.hp });
    shop[index] = null;
    notice = `${unit.name} joins the line.`;
  }

  function beginBattle() {
    if (!squad.length) {
      notice = "An empty bench loses. Buy someone first.";
      return;
    }
    battle = {
      players: squad.map((unit) => ({ ...unit, maxHp: unit.hp })),
      foes: house.map((unit) => ({ ...unit })),
      tick: 0,
      timer: 0.45,
      log: "The squads close.",
    };
    state = "battle";
    notice = "";
  }

  function resolveTick() {
    const alive = (list) => list.filter((unit) => unit.hp > 0);
    const players = alive(battle.players);
    const foes = alive(battle.foes);
    if (!players.length || !foes.length) return;

    const playerHits = players.map((unit) => ({ unit, target: foes[Math.floor(Math.random() * foes.length)] }));
    const foeHits = foes.map((unit) => ({ unit, target: players[Math.floor(Math.random() * players.length)] }));
    for (const hit of playerHits) hit.target.hp -= hit.unit.atk;
    for (const hit of foeHits) hit.target.hp -= hit.unit.atk;
    battle.tick += 1;
    battle.timer = 0.4;
    battle.log = battle.tick % 2 ? "Blows land." : "The line holds.";
  }

  function endBattle(playerWon) {
    battle = null;
    if (playerWon) {
      wins += 1;
      streak += 1;
      api.setScore(wins);
      gold += 4;
      notice = `Round ${round} won. Streak ${streak}.`;
    } else {
      lives -= 1;
      streak = 0;
      notice = `Round ${round} lost. ${lives} squad life${lives === 1 ? "" : "ves"} left.`;
    }
    betweenTimer = 1.3;
    state = "between";
    squad = squad.map((unit) => ({ ...unit, hp: unit.maxHp }));
    if (lives <= 0) finish();
  }

  function step(dt) {
    if (state === "battle" && battle) {
      battle.timer -= dt;
      if (battle.timer <= 0) {
        if (battle.tick >= 24) {
          const players = battle.players.filter((unit) => unit.hp > 0);
          const foes = battle.foes.filter((unit) => unit.hp > 0);
          const tally = (list) => list.reduce((sum, unit) => sum + Math.max(0, unit.hp), 0);
          endBattle(tally(players) > tally(foes));
        } else {
          resolveTick();
          const players = battle.players.filter((unit) => unit.hp > 0);
          const foes = battle.foes.filter((unit) => unit.hp > 0);
          if (!players.length || !foes.length) endBattle(players.length > 0);
        }
      }
    } else if (state === "between") {
      betweenTimer -= dt;
      if (betweenTimer <= 0 && lives > 0) {
        round += 1;
        startRound();
      }
    }
  }

  function unitDraw(unit, x, y, r) {
    ctx.fillStyle = unit.hp > 0 ? unit.colour : "rgba(255,252,240,0.16)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (unit.hp > 0) {
      ctx.fillStyle = COLORS.ink;
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.fillText(unit.name[0], x, y + 3);
      ctx.textAlign = "left";
    }
  }

  function draw() {
    ctx.fillStyle = "#12100f";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255,252,240,0.7)";
    ctx.font = "10px monospace";
    ctx.fillText(`ROUND ${round}`, 12, 18);
    ctx.fillText(`GOLD ${gold}`, 108, 18);
    ctx.fillText(`WINS ${wins}`, 208, 18);
    ctx.fillText(`STREAK ${streak}`, 300, 18);
    ctx.fillStyle = COLORS.red;
    for (let i = 0; i < lives; i += 1) {
      ctx.fillRect(420 + i * 14, 10, 9, 9);
    }

    ctx.fillStyle = "rgba(255,252,240,0.4)";
    ctx.fillText("THE HOUSE", 12, 44);
    ctx.fillText("YOUR SQUAD", 12, 232);

    const foes = battle ? battle.foes : house;
    for (let i = 0; i < foes.length; i += 1) {
      const unit = foes[i];
      unitDraw(unit, SLOT_X[i], 68, 15);
      ctx.fillStyle = "rgba(255,252,240,0.15)";
      ctx.fillRect(SLOT_X[i] - 15, 88, 30, 4);
      ctx.fillStyle = COLORS.cream;
      ctx.fillRect(SLOT_X[i] - 15, 88, 30 * Math.max(0, unit.hp / unit.maxHp), 4);
    }

    const players = battle ? battle.players : squad;
    for (let i = 0; i < players.length; i += 1) {
      unitDraw(players[i], SLOT_X[i], 256, 15);
      ctx.fillStyle = "rgba(255,252,240,0.15)";
      ctx.fillRect(SLOT_X[i] - 15, 276, 30, 4);
      ctx.fillStyle = COLORS.paper;
      ctx.fillRect(SLOT_X[i] - 15, 276, 30 * Math.max(0, players[i].hp / players[i].maxHp), 4);
    }

    if (state === "draft") {
      for (let i = 0; i < shop.length; i += 1) {
        const unit = shop[i];
        const x = CARD_X[i];
        ctx.fillStyle = "#1d1915";
        ctx.fillRect(x, 112, 128, 72);
        ctx.strokeStyle = unit ? "rgba(239,193,68,0.5)" : "rgba(255,252,240,0.12)";
        ctx.lineWidth = 1;
        ctx.strokeRect(x, 112, 128, 72);
        if (!unit) continue;
        ctx.fillStyle = unit.colour;
        ctx.fillRect(x + 8, 120, 22, 22);
        ctx.fillStyle = COLORS.cream;
        ctx.font = "bold 11px monospace";
        ctx.fillText(unit.name, x + 38, 130);
        ctx.fillStyle = "rgba(255,252,240,0.65)";
        ctx.font = "10px monospace";
        ctx.fillText(`atk ${unit.atk}  hp ${unit.hp}`, x + 38, 145);
        ctx.fillStyle = COLORS.paper;
        ctx.fillText(`${unit.cost} gold`, x + 8, 172);
      }
      ctx.fillStyle = COLORS.paper;
      ctx.fillRect(150, 300, 180, 30);
      ctx.fillStyle = COLORS.ink;
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "center";
      ctx.fillText("SEND THEM IN", 240, 320);
      ctx.textAlign = "left";
    } else if (state === "battle" && battle) {
      ctx.fillStyle = COLORS.cream;
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "center";
      ctx.fillText(battle.log, 240, 192);
      ctx.textAlign = "left";
    }

    ctx.fillStyle = "rgba(255,252,240,0.55)";
    ctx.font = "10px monospace";
    ctx.fillText(notice, 12, 198);
  }

  function loop(now) {
    const dt = Math.min((now - (last || now)) / 1000, 0.05);
    last = now;
    step(dt);
    draw();
    if (state !== "over") raf = requestAnimationFrame(loop);
  }

  function onPointer(event) {
    if (state !== "draft") return;
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * W;
    const y = ((event.clientY - rect.top) / rect.height) * H;

    for (let i = 0; i < shop.length; i += 1) {
      if (x >= CARD_X[i] && x <= CARD_X[i] + 128 && y >= 112 && y <= 184) {
        buy(i);
        return;
      }
    }
    if (x >= 150 && x <= 330 && y >= 300 && y <= 330) beginBattle();
  }

  canvas.addEventListener("pointerdown", onPointer);

  draw();
  overlay.show({
    titleText: "Squad Draft",
    copyText:
      "Each round hands you gold and three fighters. Tap a card to buy it, up to five in the squad, then send them in. Fights resolve on their own — attack meets attack until one bench is empty. Three squad lives, endless rounds, and the house drafts bigger every time.",
    action: "Open the draft",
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
