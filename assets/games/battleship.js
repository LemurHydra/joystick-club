import { makeOverlay } from "./shared.js";

const N = 8;
const FLEET = [
  { name: "Carrier", size: 4 },
  { name: "Cruiser", size: 3 },
  { name: "Submarine", size: 3 },
  { name: "Patrol", size: 2 },
];

function makeFleet() {
  const ships = [];
  for (const spec of FLEET) {
    let placed = null;
    let guard = 0;
    while (!placed && guard < 400) {
      guard += 1;
      const horizontal = Math.random() < 0.5;
      const maxR = horizontal ? N : N - spec.size;
      const maxC = horizontal ? N - spec.size : N;
      const r = Math.floor(Math.random() * maxR);
      const c = Math.floor(Math.random() * maxC);
      const cells = [];
      for (let k = 0; k < spec.size; k += 1) cells.push(horizontal ? r * N + c + k : (r + k) * N + c);
      const clash = cells.some((cell) => ships.some((ship) => ship.cells.includes(cell)));
      const near = cells.some((cell) => {
        const rr = Math.floor(cell / N);
        const cc = cell % N;
        return ships.some((ship) =>
          ship.cells.some((other) => {
            const or = Math.floor(other / N);
            const oc = other % N;
            return Math.abs(or - rr) <= 1 && Math.abs(oc - cc) <= 1;
          })
        );
      });
      if (!clash && !near) placed = { name: spec.name, size: spec.size, cells, hits: 0 };
    }
    if (!placed) {
      let guard2 = 0;
      while (!placed && guard2 < 200) {
        guard2 += 1;
        const horizontal = Math.random() < 0.5;
        const maxR = horizontal ? N : N - spec.size;
        const maxC = horizontal ? N - spec.size : N;
        const r = Math.floor(Math.random() * maxR);
        const c = Math.floor(Math.random() * maxC);
        const cells = [];
        for (let k = 0; k < spec.size; k += 1) cells.push(horizontal ? r * N + c + k : (r + k) * N + c);
        if (!cells.some((cell) => ships.some((ship) => ship.cells.includes(cell)))) {
          placed = { name: spec.name, size: spec.size, cells, hits: 0 };
        }
      }
    }
    if (placed) ships.push(placed);
  }
  return ships;
}

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "bsh";

  const fleetBar = document.createElement("div");
  fleetBar.className = "bsh-bar";
  const shuffleBtn = document.createElement("button");
  shuffleBtn.type = "button";
  shuffleBtn.className = "btn bsh-shuffle";
  shuffleBtn.textContent = "Shuffle fleet";
  const shipsEl = document.createElement("span");
  shipsEl.className = "bsh-ships";
  fleetBar.append(shuffleBtn, shipsEl);

  const enemyTitle = document.createElement("p");
  enemyTitle.className = "bsh-label";
  enemyTitle.textContent = "House waters — click to fire";
  const enemyGrid = document.createElement("div");
  enemyGrid.className = "bsh-grid bsh-grid--enemy";
  enemyGrid.setAttribute("role", "grid");
  enemyGrid.setAttribute("aria-label", "House waters");

  const ownTitle = document.createElement("p");
  ownTitle.className = "bsh-label";
  ownTitle.textContent = "Your fleet";
  const ownGrid = document.createElement("div");
  ownGrid.className = "bsh-grid bsh-grid--own";
  ownGrid.setAttribute("role", "grid");
  ownGrid.setAttribute("aria-label", "Your waters");

  const status = document.createElement("p");
  status.className = "bsh-status";
  wrap.append(fleetBar, enemyTitle, enemyGrid, ownTitle, ownGrid, status);
  root.append(wrap);
  const overlay = makeOverlay(root);

  const enemyCells = [];
  const ownCells = [];
  const build = (grid, list) => {
    for (let i = 0; i < N * N; i += 1) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "bsh-cell";
      cell.dataset.index = String(i);
      cell.setAttribute("aria-label", `Row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}`);
      grid.append(cell);
      list.push(cell);
    }
  };
  build(enemyGrid, enemyCells);
  build(ownGrid, ownCells);

  let houseShips = [];
  let yourShips = [];
  let shots = new Array(N * N).fill("");
  let incoming = new Array(N * N).fill("");
  let hunt = [];
  let lock = false;
  let wins = 0;
  let streak = 0;
  let timer = 0;

  const shipAt = (ships, i) => ships.find((ship) => ship.cells.includes(i));
  const sunk = (ships) => ships.filter((ship) => ship.hits >= ship.size).length;

  function paint() {
    enemyCells.forEach((cell, i) => {
      const shot = shots[i];
      cell.className = `bsh-cell${shot === "hit" ? " is-hit" : shot === "miss" ? " is-miss" : ""}`;
      cell.disabled = lock || Boolean(shot);
      cell.textContent = shot === "hit" ? "✕" : shot === "miss" ? "·" : "";
      cell.setAttribute(
        "aria-label",
        `House waters row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}${shot ? `, ${shot}` : ", unshot"}`
      );
    });
    ownCells.forEach((cell, i) => {
      const ship = shipAt(yourShips, i);
      const hit = incoming[i];
      cell.className = `bsh-cell bsh-cell--own${ship ? " is-ship" : ""}${
        hit === "hit" ? " is-hit" : hit === "miss" ? " is-miss" : ""
      }`;
      cell.textContent = hit === "hit" ? "✕" : hit === "miss" ? "·" : ship ? "▮" : "";
      cell.disabled = true;
    });
    shipsEl.innerHTML = "";
    for (const ship of houseShips) {
      const chip = document.createElement("span");
      const done = ship.hits >= ship.size;
      chip.className = `bsh-chip${done ? " is-sunk" : ""}`;
      chip.textContent = `${ship.name}${done ? " sunk" : ` ${ship.size - ship.hits}`}`;
      shipsEl.append(chip);
    }
    api.setScore(wins);
  }

  function finish(winner) {
    lock = true;
    paint();
    if (winner === "R") {
      wins += 1;
      streak += 1;
      api.submit(streak);
      overlay.show({
        titleText: "Fleet sunk",
        copyText: `All four house ships down. Streak: ${streak}.`,
        action: "Play again",
        onAction: reset,
      });
      return;
    }
    streak = 0;
    overlay.show({
      titleText: "Your fleet is gone",
      copyText: `The house sank all four of your ships. Streak reset.`,
      action: "Try again",
      onAction: reset,
    });
  }

  function houseTurn() {
    let pick = -1;
    while (hunt.length && pick < 0) {
      const next = hunt.shift();
      if (next >= 0 && next < N * N && !incoming[next]) pick = next;
    }
    if (pick < 0) {
      const pool = [];
      for (let i = 0; i < N * N; i += 1) {
        if (incoming[i]) continue;
        if ((Math.floor(i / N) + (i % N)) % 2 === 0) pool.push(i);
      }
      const anyPool = pool.length ? pool : incoming.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
      pick = anyPool[Math.floor(Math.random() * anyPool.length)];
    }
    if (pick === undefined || pick < 0) return;
    const ship = shipAt(yourShips, pick);
    if (ship) {
      ship.hits += 1;
      incoming[pick] = "hit";
      const r = Math.floor(pick / N);
      const c = pick % N;
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const rr = r + dr;
        const cc = c + dc;
        if (rr >= 0 && rr < N && cc >= 0 && cc < N) hunt.push(rr * N + cc);
      }
      status.textContent = `House hit ${ship.name} at ${String.fromCharCode(65 + (pick % N))}${Math.floor(pick / N) + 1}.`;
    } else {
      incoming[pick] = "miss";
      status.textContent = `House fired at ${String.fromCharCode(65 + (pick % N))}${Math.floor(pick / N) + 1} and missed.`;
    }
    paint();
    if (sunk(yourShips) === yourShips.length) {
      finish("B");
      return;
    }
    lock = false;
    paint();
  }

  function fire(i) {
    if (lock || shots[i]) return;
    const ship = shipAt(houseShips, i);
    if (ship) {
      ship.hits += 1;
      shots[i] = "hit";
      const down = ship.hits >= ship.size;
      status.textContent = down
        ? `Hit — ${ship.name} is sunk.`
        : `Hit on the ${ship.name}. ${ship.size - ship.hits} to go.`;
    } else {
      shots[i] = "miss";
      status.textContent = "Miss.";
    }
    paint();
    if (sunk(houseShips) === houseShips.length) {
      finish("R");
      return;
    }
    lock = true;
    paint();
    timer = setTimeout(houseTurn, 420);
  }

  function reset() {
    clearTimeout(timer);
    houseShips = makeFleet();
    yourShips = makeFleet();
    shots = new Array(N * N).fill("");
    incoming = new Array(N * N).fill("");
    hunt = [];
    lock = false;
    overlay.hide();
    status.textContent = "Click a square in the house waters to fire.";
    paint();
  }

  enemyGrid.addEventListener("click", (event) => {
    const cell = event.target.closest(".bsh-cell");
    if (!cell) return;
    fire(Number(cell.dataset.index));
  });

  shuffleBtn.addEventListener("click", () => {
    if (shots.some(Boolean) || lock) {
      reset();
      return;
    }
    yourShips = makeFleet();
    paint();
  });

  reset();
  overlay.show({
    titleText: "Battleship",
    copyText:
      "Eight squares a side and four ships a fleet. Click the house waters to fire; a hit sends the house hunting around the damage. Sink all four first.",
    action: "Open fire",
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
