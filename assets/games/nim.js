import { makeOverlay } from "./shared.js";

const START = [13, 8];
const TAKE = [1, 2, 3];

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "nim";
  root.append(wrap);

  const status = document.createElement("p");
  status.className = "nim-status";
  wrap.append(status);

  const heapsEl = document.createElement("div");
  heapsEl.className = "nim-heaps";
  wrap.append(heapsEl);

  const heaps = START.map((count, index) => {
    const heap = document.createElement("div");
    heap.className = "nim-heap";
    const stones = document.createElement("div");
    stones.className = "nim-stones";
    const label = document.createElement("span");
    label.className = "nim-count";
    const buttons = document.createElement("div");
    buttons.className = "nim-takes";
    TAKE.forEach((amount) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "nim-take";
      button.dataset.heap = String(index);
      button.dataset.amount = String(amount);
      button.textContent = `−${amount}`;
      button.setAttribute("aria-label", `Take ${amount} from heap ${index + 1}`);
      buttons.append(button);
    });
    heap.append(stones, label, buttons);
    heapsEl.append(heap);
    return { heap, stones, label, buttons, count };
  });

  const overlay = makeOverlay(root);

  let counts = START.slice();
  let myTurn = true;
  let playing = false;
  let wins = 0;
  let streak = 0;
  let timer = 0;

  const memo = new Map();

  function losing(a, b) {
    if (a === 0 && b === 0) return true;
    const key = a * 100 + b;
    if (memo.has(key)) return memo.get(key);
    const moves = [];
    for (let amount = 1; amount <= 3; amount += 1) {
      if (a - amount >= 0) moves.push([a - amount, b]);
      if (b - amount >= 0) moves.push([a, b - amount]);
    }
    if (!moves.length) {
      memo.set(key, true);
      return true;
    }
    const result = moves.every(([x, y]) => (x === 0 && y === 0 ? false : !losing(x, y)));
    memo.set(key, result);
    return result;
  }

  function winningMove() {
    for (let amount = 1; amount <= 3; amount += 1) {
      if (counts[0] - amount >= 0 && counts[0] - amount + counts[1] > 0) {
        if (!losing(counts[0] - amount, counts[1])) return { heap: 0, amount };
      }
      if (counts[1] - amount >= 0 && counts[0] + counts[1] - amount > 0) {
        if (!losing(counts[0], counts[1] - amount)) return { heap: 1, amount };
      }
    }
    const options = [];
    for (let amount = 1; amount <= 3; amount += 1) {
      if (counts[0] - amount >= 0 && counts[0] + counts[1] - amount > 0) options.push({ heap: 0, amount });
      if (counts[1] - amount >= 0 && counts[0] + counts[1] - amount > 0) options.push({ heap: 1, amount });
    }
    return options.length ? options[Math.floor(Math.random() * options.length)] : { heap: 0, amount: 1 };
  }

  function paint() {
    heaps.forEach((entry, index) => {
      entry.stones.innerHTML = "";
      for (let i = 0; i < counts[index]; i += 1) {
        const stone = document.createElement("span");
        stone.className = "nim-stone";
        entry.stones.append(stone);
      }
      entry.label.textContent = `${counts[index]} left`;
      for (const button of entry.buttons.querySelectorAll(".nim-take")) {
        const amount = Number(button.dataset.amount);
        button.disabled = !playing || !myTurn || counts[index] < amount;
      }
    });
    status.textContent = playing ? (myTurn ? "Your turn — take 1, 2 or 3 from one heap" : "House thinking…") : "Press start";
    api.setScore(wins);
  }

  function end(loser) {
    playing = false;
    paint();
    if (loser === "house") {
      wins += 1;
      streak += 1;
      api.setScore(wins);
      api.submit(streak);
      overlay.show({
        titleText: "House took the last stone",
        copyText: `That is ${streak} in a row. The last stone is a loss, remember.`,
        action: "Play again",
        onAction: reset,
      });
    } else {
      streak = 0;
      overlay.show({
        titleText: "You took the last stone",
        copyText: "The last stone loses. The house had that planned.",
        action: "Try again",
        onAction: reset,
      });
    }
  }

  function take(heap, amount) {
    if (!playing || !myTurn) return;
    if (counts[heap] < amount) return;
    counts[heap] -= amount;
    if (counts[0] === 0 && counts[1] === 0) {
      end("you");
      return;
    }
    myTurn = false;
    paint();
    timer = setTimeout(() => {
      const move = winningMove();
      counts[move.heap] = Math.max(0, counts[move.heap] - move.amount);
      if (counts[0] === 0 && counts[1] === 0) {
        end("house");
        return;
      }
      myTurn = true;
      paint();
    }, 480);
  }

  function reset() {
    clearTimeout(timer);
    counts = START.slice();
    myTurn = true;
    playing = true;
    overlay.hide();
    paint();
  }

  wrap.addEventListener("click", (event) => {
    const button = event.target.closest(".nim-take");
    if (!button) return;
    take(Number(button.dataset.heap), Number(button.dataset.amount));
  });

  paint();
  overlay.show({
    titleText: "Last Stone",
    copyText: "Two heaps, thirteen and eight. Take one to three stones from a single heap. Whoever takes the very last stone loses.",
    action: "Start taking",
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
