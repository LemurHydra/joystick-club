/* Deck Dive — a three-fight deck-builder with a hand you have to spend well. */
import { COLORS, makeCanvas, makeOverlay } from "./shared.js";

const W = 480;
const H = 360;
const CARD_W = 76;
const CARD_H = 92;
const CARD_X = 20;
const CARD_Y = 250;
const FOES = [
  { name: "Coin Slime", hp: 22, colour: "#7fc8f8" },
  { name: "Gate Warden", hp: 34, colour: "#a07ad6" },
  { name: "The Curator", hp: 48, colour: COLORS.red },
];
const LIBRARY = {
  strike: { id: "strike", name: "Strike", cost: 1, dmg: 6, text: "Deal 6" },
  guard: { id: "guard", name: "Guard", cost: 1, block: 5, text: "Block 5" },
  heavy: { id: "heavy", name: "Heavy", cost: 2, dmg: 14, text: "Deal 14" },
  brace: { id: "brace", name: "Brace", cost: 1, block: 9, text: "Block 9" },
};

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Deck Dive: a hand of cards against a monster across three fights");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let state = "ready";
  let raf = 0;
  let last = 0;
  let fight = 0;
  let wins = 0;
  let hp = 30;
  let maxHp = 30;
  let block = 0;
  let energy = 3;
  let deck = [];
  let drawPile = [];
  let discard = [];
  let hand = [];
  let foe = null;
  let intent = 0;
  let turn = 0;
  let rewards = [];
  let waiting = 0;
  let message = "";

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  function drawCards(count) {
    for (let i = 0; i < count; i += 1) {
      if (!drawPile.length) {
        drawPile = shuffle([...discard]);
        discard = [];
      }
      if (!drawPile.length) return;
      hand.push(drawPile.pop());
    }
  }

  function setFoe() {
    const spec = FOES[fight];
    foe = { name: spec.name, hp: spec.hp, max: spec.hp, colour: spec.colour };
    intent = 6 + fight * 4;
    turn = 0;
  }

  function startTurn() {
    hand = [];
    energy = 3;
    block = 0;
    turn += 1;
    drawCards(5);
    intent = 6 + fight * 4 + (turn % 3 === 0 ? 7 : 0);
    message = `Turn ${turn}.`;
    state = "player";
    api.setScore(wins);
  }

  function newRun() {
    fight = 0;
    wins = 0;
    hp = 30;
    maxHp = 30;
    deck = [];
    for (let i = 0; i < 5; i += 1) deck.push(LIBRARY.strike);
    for (let i = 0; i < 4; i += 1) deck.push(LIBRARY.guard);
    drawPile = shuffle([...deck]);
    discard = [];
    rewards = [];
    waiting = 0;
    setFoe();
    startTurn();
    api.setScore(0);
    overlay.hide();
    state = "player";
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  function finish(won) {
    state = "over";
    api.submit(wins);
    overlay.show({
      titleText: won ? "Vault cleared" : "Run ended",
      copyText: won
        ? `Three fights, ${hp} health left and a deck that finally fits together.`
        : `${wins} fight${wins === 1 ? "" : "s"} won before the vault closed.`,
      action: "Dive again",
      onAction: newRun,
    });
    draw();
  }

  function playCard(index) {
    const card = hand[index];
    if (!card || energy < card.cost) {
      message = card ? `Needs ${card.cost} energy.` : "";
      return;
    }
    energy -= card.cost;
    hand.splice(index, 1);
    discard.push(card);
    if (card.dmg) {
      foe.hp -= card.dmg;
      message = `${card.name} for ${card.dmg}.`;
    } else if (card.block) {
      block += card.block;
      message = `${card.name}: ${block} block standing.`;
    }

    if (foe.hp <= 0) {
      wins += 1;
      api.setScore(wins);
      if (wins >= FOES.length) {
        finish(true);
        return;
      }
      rewards = [LIBRARY.heavy, LIBRARY.brace];
      state = "reward";
      message = "Foe down. Take one card.";
      draw();
    }
  }

  function endTurn() {
    if (state !== "player") return;
    const absorbed = Math.min(block, intent);
    block = 0;
    hp -= Math.max(0, intent - absorbed);
    if (hp <= 0) {
      finish(false);
      return;
    }
    discard.push(...hand);
    hand = [];
    state = "enemy";
    waiting = 0.6;
    message = `${foe.name} hits for ${intent}.`;
  }

  function nextFight() {
    deck = [...deck, ...drawPile, ...discard, ...hand];
    hand = [];
    fight += 1;
    hp = Math.min(maxHp, hp + 8);
    drawPile = shuffle([...deck]);
    discard = [];
    rewards = [];
    setFoe();
    startTurn();
  }

  function step(dt) {
    if (state === "enemy") {
      waiting -= dt;
      if (waiting <= 0) startTurn();
    }
  }

  function drawCard(card, x, y, scale, enabled) {
    ctx.fillStyle = enabled ? "#f1e9d2" : "#8c8576";
    ctx.fillRect(x, y, CARD_W * scale, CARD_H * scale);
    ctx.strokeStyle = enabled ? COLORS.ink : "rgba(23,19,16,0.4)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, CARD_W * scale, CARD_H * scale);
    ctx.fillStyle = COLORS.ink;
    ctx.font = `bold ${Math.round(11 * scale)}px monospace`;
    ctx.fillText(card.name, x + 6 * scale, y + 16 * scale);
    ctx.fillStyle = COLORS.blue;
    ctx.font = `${Math.round(10 * scale)}px monospace`;
    ctx.fillText(`${card.cost}`, x + CARD_W * scale - 14 * scale, y + 16 * scale);
    ctx.fillStyle = "#4a4438";
    ctx.fillText(card.text, x + 6 * scale, y + 36 * scale);
  }

  function draw() {
    ctx.fillStyle = "#101216";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255,252,240,0.8)";
    ctx.font = "10px monospace";
    ctx.fillText(`FIGHT ${fight + 1}/${FOES.length}`, 12, 18);
    ctx.textAlign = "right";
    ctx.fillText(`HP ${Math.max(0, hp)}/${maxHp}`, W - 12, 18);
    ctx.textAlign = "left";

    if (foe) {
      ctx.fillStyle = foe.colour;
      ctx.beginPath();
      ctx.arc(W / 2, 92, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.ink;
      ctx.beginPath();
      ctx.arc(W / 2 - 10, 86, 4, 0, Math.PI * 2);
      ctx.arc(W / 2 + 10, 86, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(255,252,240,0.16)";
      ctx.fillRect(120, 132, W - 240, 8);
      ctx.fillStyle = foe.colour;
      ctx.fillRect(120, 132, (W - 240) * Math.max(0, foe.hp / foe.max), 8);
      ctx.fillStyle = COLORS.cream;
      ctx.font = "11px monospace";
      ctx.textAlign = "center";
      ctx.fillText(`${foe.name}  ${Math.max(0, foe.hp)}/${foe.max}`, W / 2, 154);
      ctx.fillStyle = COLORS.red;
      ctx.fillText(`next hit ${intent}`, W / 2, 172);
      ctx.fillStyle = "rgba(255,252,240,0.6)";
      ctx.fillText(message, W / 2, 216);
      ctx.textAlign = "left";
    }

    ctx.fillStyle = "rgba(255,252,240,0.75)";
    ctx.font = "10px monospace";
    ctx.fillText(`ENERGY ${energy}/3`, 12, 234);
    if (block > 0) ctx.fillText(`BLOCK ${block}`, 130, 234);

    if (state === "reward") {
      for (let i = 0; i < rewards.length; i += 1) {
        drawCard(rewards[i], 120 + i * 130, 236, 1.2, true);
      }
      ctx.fillStyle = "rgba(255,252,240,0.6)";
      ctx.fillText("tap a card to add it and move on", 12, 348);
      return;
    }

    for (let i = 0; i < hand.length; i += 1) {
      drawCard(hand[i], CARD_X + i * (CARD_W + 8), CARD_Y, 1, state === "player" && energy >= hand[i].cost);
    }

    ctx.fillStyle = state === "player" ? COLORS.paper : "#3a352c";
    ctx.fillRect(376, 196, 92, 30);
    ctx.fillStyle = COLORS.ink;
    ctx.font = "bold 10px monospace";
    ctx.textAlign = "center";
    ctx.fillText("END TURN", 422, 215);
    ctx.textAlign = "left";
  }

  function loop(now) {
    const dt = Math.min((now - (last || now)) / 1000, 0.05);
    last = now;
    if (state !== "over") step(dt);
    draw();
    if (state !== "over") raf = requestAnimationFrame(loop);
  }

  function onPointer(event) {
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * W;
    const y = ((event.clientY - rect.top) / rect.height) * H;

    if (state === "reward") {
      for (let i = 0; i < rewards.length; i += 1) {
        const left = 120 + i * 130;
        if (x >= left && x <= left + CARD_W * 1.2 && y >= 236 && y <= 236 + CARD_H * 1.2) {
          deck.push(rewards[i]);
          nextFight();
          return;
        }
      }
      return;
    }

    if (state !== "player") return;
    for (let i = 0; i < hand.length; i += 1) {
      const left = CARD_X + i * (CARD_W + 8);
      if (x >= left && x <= left + CARD_W && y >= CARD_Y && y <= CARD_Y + CARD_H) {
        playCard(i);
        return;
      }
    }
    if (x >= 376 && x <= 468 && y >= 196 && y <= 226) endTurn();
  }

  canvas.addEventListener("pointerdown", onPointer);

  draw();
  overlay.show({
    titleText: "Deck Dive",
    copyText:
      "Three fights, a deck of strikes and guards, and three energy a turn. Tap a card to play it against the guardian, then end the turn and take its hit on your block. Clear a fight to add a card and heal eight.",
    action: "Start the dive",
    onAction: newRun,
  });

  return {
    restart() {
      newRun();
    },
    destroy() {
      state = "over";
      cancelAnimationFrame(raf);
      root.innerHTML = "";
    },
  };
}
