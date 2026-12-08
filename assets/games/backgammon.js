import { makeOverlay } from "./shared.js";

const START_R = { 24: 2, 13: 5, 8: 3, 6: 5 };
const START_B = { 1: 2, 12: 5, 17: 3, 19: 5 };

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "bkg";

  const top = document.createElement("div");
  top.className = "bkg-row bkg-row--top";
  const bottom = document.createElement("div");
  bottom.className = "bkg-row";
  const board = document.createElement("div");
  board.className = "bkg-board";
  board.append(top, bottom);

  const hud = document.createElement("div");
  hud.className = "bkg-hud";
  const rollBtn = document.createElement("button");
  rollBtn.type = "button";
  rollBtn.className = "btn btn--primary bkg-roll";
  rollBtn.textContent = "Roll dice";
  const doneBtn = document.createElement("button");
  doneBtn.type = "button";
  doneBtn.className = "btn bkg-done";
  doneBtn.textContent = "End turn";
  const diceEl = document.createElement("span");
  diceEl.className = "bkg-dice";
  diceEl.textContent = "–";
  const scoreEl = document.createElement("span");
  scoreEl.className = "bkg-score";
  const offBtn = document.createElement("button");
  offBtn.type = "button";
  offBtn.className = "bkg-off";
  offBtn.textContent = "Bear off";
  hud.append(rollBtn, doneBtn, diceEl, scoreEl, offBtn);

  const barEl = document.createElement("div");
  barEl.className = "bkg-bar";
  const barYou = document.createElement("button");
  barYou.type = "button";
  barYou.className = "bkg-bar-btn";
  barYou.dataset.bar = "R";
  barYou.textContent = "Your bar 0";
  const barHouse = document.createElement("span");
  barHouse.className = "bkg-bar-btn bkg-bar-btn--static";
  barHouse.textContent = "House bar 0";
  barEl.append(barYou, barHouse);

  const status = document.createElement("p");
  status.className = "bkg-status";

  wrap.append(hud, barEl, board, status);
  root.append(wrap);
  const overlay = makeOverlay(root);

  const points = new Map();
  const build = (container, list) => {
    for (const i of list) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = `bkg-pt${i % 2 === 0 ? " is-alt" : ""}`;
      el.dataset.index = String(i);
      const stack = document.createElement("span");
      stack.className = "bkg-stack";
      el.append(stack);
      container.append(el);
      points.set(i, { el, stack });
    }
  };
  build(top, Array.from({ length: 12 }, (_, k) => 13 + k));
  build(bottom, Array.from({ length: 12 }, (_, k) => 12 - k));

  let pts = new Array(25).fill(0);
  let bar = { R: 0, B: 0 };
  let off = { R: 0, B: 0 };
  let dice = [];
  let turn = "R";
  let selected = null;
  let targets = new Map();
  let lock = false;
  let wins = 0;
  let streak = 0;
  let timer = 0;

  const sign = (color) => (color === "R" ? 1 : -1);
  const countAt = (i, color) => Math.max(0, pts[i] * sign(color));

  function canLand(color, j) {
    return color === "R" ? pts[j] >= -1 : pts[j] <= 1;
  }

  function allHome(color) {
    if (bar[color]) return false;
    if (color === "R") {
      for (let i = 7; i <= 24; i += 1) if (pts[i] > 0) return false;
      return true;
    }
    for (let i = 1; i <= 18; i += 1) if (pts[i] < 0) return false;
    return true;
  }

  function movesFor(color, die) {
    const list = [];
    if (bar[color] > 0) {
      const j = color === "R" ? 25 - die : die;
      if (canLand(color, j)) list.push({ from: 0, to: j, die });
      return list;
    }
    for (let i = 1; i <= 24; i += 1) {
      if (countAt(i, color) === 0) continue;
      if (color === "R") {
        const j = i - die;
        if (j >= 1) {
          if (canLand(color, j)) list.push({ from: i, to: j, die });
        } else if (allHome(color)) {
          if (j === 0) list.push({ from: i, to: 0, die });
          else {
            let blocked = false;
            for (let k = i + 1; k <= 6; k += 1) if (pts[k] > 0) blocked = true;
            if (!blocked) list.push({ from: i, to: 0, die });
          }
        }
      } else {
        const j = i + die;
        if (j <= 24) {
          if (canLand(color, j)) list.push({ from: i, to: j, die });
        } else if (allHome(color)) {
          if (j === 25) list.push({ from: i, to: 0, die });
          else {
            let blocked = false;
            for (let k = 19; k < i; k += 1) if (pts[k] < 0) blocked = true;
            if (!blocked) list.push({ from: i, to: 0, die });
          }
        }
      }
    }
    return list;
  }

  function allMoves(color) {
    const list = [];
    for (const die of [...new Set(dice)]) list.push(...movesFor(color, die));
    return list;
  }

  function apply(color, move) {
    if (move.from === 0) bar[color] -= 1;
    else pts[move.from] -= sign(color);
    if (move.to === 0) {
      off[color] += 1;
    } else {
      const enemy = color === "R" ? -1 : 1;
      if (pts[move.to] === enemy) {
        pts[move.to] = 0;
        bar[color === "R" ? "B" : "R"] += 1;
      }
      pts[move.to] += sign(color);
    }
    const at = dice.indexOf(move.die);
    if (at >= 0) dice.splice(at, 1);
    selected = null;
    targets = new Map();
  }

  function stackFor(i, stack) {
    stack.innerHTML = "";
    const yours = Math.max(0, pts[i]);
    const theirs = Math.max(0, -pts[i]);
    const total = yours + theirs;
    if (!total) return;
    const color = yours ? "you" : "house";
    const shown = Math.min(total, 5);
    for (let k = 0; k < shown; k += 1) {
      const dot = document.createElement("span");
      dot.className = `bkg-dot bkg-dot--${color}`;
      stack.append(dot);
    }
    if (total > 5) {
      const more = document.createElement("span");
      more.className = "bkg-more";
      more.textContent = String(total);
      stack.append(more);
    }
  }

  function paint() {
    points.forEach(({ el, stack }, i) => {
      stackFor(i, stack);
      el.className = `bkg-pt${i % 2 === 0 ? " is-alt" : ""}`;
      if (selected && selected.kind === "point" && selected.i === i) el.classList.add("is-selected");
      if (targets.has(i)) el.classList.add("is-target");
      el.disabled = lock || turn !== "R" || (pts[i] <= 0 && !targets.has(i));
      const label = pts[i] > 0 ? `${pts[i]} of yours` : pts[i] < 0 ? `${-pts[i]} of the house` : "empty";
      el.setAttribute("aria-label", `Point ${i}, ${label}`);
    });
    barYou.textContent = `Your bar ${bar.R}`;
    barYou.classList.toggle("is-selected", Boolean(selected && selected.kind === "bar"));
    barYou.classList.toggle("is-target", bar.R > 0 && turn === "R" && !lock);
    offBtn.disabled = !targets.has(0);
    offBtn.classList.toggle("is-target", targets.has(0));
    barHouse.textContent = `House bar ${bar.B}`;
    diceEl.textContent = dice.length ? dice.join(" · ") : turn === "R" ? "not rolled" : "house rolling";
    scoreEl.textContent = `Off: you ${off.R} · house ${off.B}`;
    rollBtn.disabled = lock || turn !== "R" || dice.length > 0;
    doneBtn.disabled = lock || turn !== "R" || dice.length === 0;
    if (lock) status.textContent = "House rolling…";
    else if (turn !== "R") status.textContent = "House turn";
    else if (!dice.length)
      status.textContent = bar.R > 0
        ? "Roll the dice — the checker on your bar must come in first."
        : "Roll the dice. You move from 24 down to 1 and bear off at the end.";
    else if (bar.R > 0) status.textContent = "Enter from the bar first — click your bar checker";
    else if (selected)
      status.textContent = targets.size
        ? "Click a highlighted point or the off tray"
        : "That checker has no legal move — pick another";
    else status.textContent = "Click one of your checkers";
    api.setScore(off.R);
  }

  function finish(winner) {
    lock = true;
    paint();
    if (winner === "R") {
      wins += 1;
      streak += 1;
      api.submit(streak);
      overlay.show({
        titleText: "All fifteen off",
        copyText: `You cleared the board. Streak: ${streak}.`,
        action: "Play again",
        onAction: reset,
      });
      return;
    }
    streak = 0;
    overlay.show({
      titleText: "House wins",
      copyText: `The house bore off all fifteen first. Streak reset. You had ${off.R} off.`,
      action: "Try again",
      onAction: reset,
    });
  }

  function checkWin() {
    if (off.R >= 15) {
      finish("R");
      return true;
    }
    if (off.B >= 15) {
      finish("B");
      return true;
    }
    return false;
  }

  function endTurn() {
    if (checkWin()) return;
    dice = [];
    selected = null;
    targets = new Map();
    turn = "B";
    lock = true;
    paint();
    timer = setTimeout(houseTurn, 520);
  }

  function houseTurn() {
    if (checkWin()) return;
    dice = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
    if (dice[0] === dice[1]) dice = [dice[0], dice[0], dice[0], dice[0]];
    paint();
    timer = setTimeout(() => {
      let guard = 0;
      while (dice.length && guard < 8) {
        guard += 1;
        const options = allMoves("B");
        if (!options.length) break;
        let best = options[0];
        let bestValue = -Infinity;
        for (const move of options) {
          let value = move.die + Math.random();
          if (move.to === 0) value += 60;
          if (move.from === 0) value += 22;
          if (move.to >= 19 && move.to <= 24) value += 8;
          if (move.to !== 0) {
            if (pts[move.to] === 1) value += 30;
            if (pts[move.to] === -1) value += 9;
          }
          if (move.from !== 0 && pts[move.from] === -1) value -= 6;
          if (value > bestValue) {
            bestValue = value;
            best = move;
          }
        }
        apply("B", best);
      }
      if (checkWin()) return;
      dice = [];
      turn = "R";
      lock = false;
      paint();
    }, 480);
  }

  function playerRoll() {
    if (lock || turn !== "R" || dice.length) return;
    dice = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
    if (dice[0] === dice[1]) dice = [dice[0], dice[0], dice[0], dice[0]];
    selected = null;
    targets = new Map();
    paint();
    if (!allMoves("R").length) {
      status.textContent = "No legal moves with that roll — turn passes.";
      timer = setTimeout(endTurn, 700);
      return;
    }
    if (bar.R > 0) select("bar", 0);
  }

  function select(kind, i) {
    selected = { kind, i };
    targets = new Map();
    for (const die of [...new Set(dice)]) {
      const list = movesFor("R", die).filter((move) => (kind === "bar" ? move.from === 0 : move.from === i));
      for (const move of list) if (!targets.has(move.to)) targets.set(move.to, move.die);
    }
    paint();
  }

  function playTarget(to) {
    const die = targets.get(to);
    if (!die) return;
    const from = selected.kind === "bar" ? 0 : selected.i;
    const move = movesFor("R", die).find((entry) => entry.from === from && entry.to === to);
    if (!move) return;
    apply("R", move);
    paint();
    if (checkWin()) return;
    if (!dice.length || !allMoves("R").length) {
      timer = setTimeout(endTurn, 420);
    }
  }

  function reset() {
    clearTimeout(timer);
    pts = new Array(25).fill(0);
    bar = { R: 0, B: 0 };
    off = { R: 0, B: 0 };
    for (const [k, v] of Object.entries(START_R)) pts[Number(k)] = v;
    for (const [k, v] of Object.entries(START_B)) pts[Number(k)] = -v;
    dice = [];
    turn = "R";
    selected = null;
    targets = new Map();
    lock = false;
    overlay.hide();
    paint();
  }

  board.addEventListener("click", (event) => {
    const pt = event.target.closest(".bkg-pt");
    if (!pt || lock || turn !== "R" || !dice.length) return;
    const i = Number(pt.dataset.index);
    if (targets.has(i) && selected) {
      playTarget(i);
      return;
    }
    if (pts[i] > 0) select("point", i);
  });

  barYou.addEventListener("click", () => {
    if (lock || turn !== "R" || !dice.length || !bar.R) return;
    select("bar", 0);
  });

  rollBtn.addEventListener("click", playerRoll);
  offBtn.addEventListener("click", () => {
    if (lock || turn !== "R" || !targets.has(0)) return;
    playTarget(0);
  });
  doneBtn.addEventListener("click", () => {
    if (lock || turn !== "R" || !dice.length) return;
    endTurn();
  });

  reset();
  overlay.show({
    titleText: "Backgammon",
    copyText:
      "You are red, starting at the far end and running down to your home board to bear off. Roll two dice, click a checker, then a highlighted point. Land on a lone house checker to send it to the bar.",
    action: "Roll the opening dice",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      clearTimeout(timer);
      root.innerHTML = "";
    },
  };
}
