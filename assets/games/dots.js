import { makeOverlay } from "./shared.js";

const DOTS = 6;
const BOXES = DOTS - 1;

export function create(root, api) {
  const wrap = document.createElement("div");
  wrap.className = "dtb";
  const boardEl = document.createElement("div");
  boardEl.className = "dtb-board";
  boardEl.setAttribute("role", "grid");
  boardEl.setAttribute("aria-label", "Dots and boxes board");
  const status = document.createElement("p");
  status.className = "dtb-status";
  wrap.append(boardEl, status);
  root.append(wrap);

  const overlay = makeOverlay(root);
  const edgeEls = [];

  for (let r = 0; r < DOTS * 2 - 1; r += 1) {
    for (let c = 0; c < DOTS * 2 - 1; c += 1) {
      const evenRow = r % 2 === 0;
      const evenCol = c % 2 === 0;
      if (evenRow && evenCol) {
        const dot = document.createElement("span");
        dot.className = "dtb-dot";
        boardEl.append(dot);
        continue;
      }
      if (evenRow !== evenCol) {
        const edge = document.createElement("button");
        edge.type = "button";
        const kind = evenRow ? "h" : "v";
        const row = evenRow ? r / 2 : (r - 1) / 2;
        const col = evenRow ? (c - 1) / 2 : c / 2;
        edge.className = `dtb-edge dtb-edge--${kind}`;
        edge.dataset.kind = kind;
        edge.dataset.row = String(row);
        edge.dataset.col = String(col);
        edge.setAttribute("aria-label", `${kind === "h" ? "Horizontal" : "Vertical"} edge ${row + 1}, ${col + 1}`);
        boardEl.append(edge);
        edgeEls.push(edge);
        continue;
      }
      const box = document.createElement("span");
      box.className = "dtb-box";
      box.dataset.row = String((r - 1) / 2);
      box.dataset.col = String((c - 1) / 2);
      boardEl.append(box);
    }
  }

  const hEdge = Array.from({ length: DOTS }, () => new Array(BOXES).fill(false));
  const vEdge = Array.from({ length: BOXES }, () => new Array(DOTS).fill(false));
  const owner = Array.from({ length: BOXES }, () => new Array(BOXES).fill(""));

  let turn = "R";
  let lock = false;
  let wins = 0;
  let streak = 0;
  let timer = 0;

  const hasH = (r, c) => r >= 0 && r < DOTS && c >= 0 && c < BOXES && hEdge[r][c];
  const hasV = (r, c) => r >= 0 && r < BOXES && c >= 0 && c < DOTS && vEdge[r][c];

  function sides(r, c) {
    return [
      hasH(r, c),
      hasH(r + 1, c),
      hasV(r, c),
      hasV(r, c + 1),
    ].filter(Boolean).length;
  }

  function boxesFor(kind, row, col) {
    const found = [];
    if (kind === "h") {
      if (row > 0) found.push([row - 1, col]);
      if (row < BOXES) found.push([row, col]);
    } else {
      if (col > 0) found.push([row, col - 1]);
      if (col < BOXES) found.push([row, col]);
    }
    return found.filter(([r, c]) => r >= 0 && r < BOXES && c >= 0 && c < BOXES);
  }

  function countOwn(color) {
    let total = 0;
    for (let r = 0; r < BOXES; r += 1) {
      for (let c = 0; c < BOXES; c += 1) if (owner[r][c] === color) total += 1;
    }
    return total;
  }

  function filledEdges() {
    let total = 0;
    for (let r = 0; r < DOTS; r += 1) for (let c = 0; c < BOXES; c += 1) if (hEdge[r][c]) total += 1;
    for (let r = 0; r < BOXES; r += 1) for (let c = 0; c < DOTS; c += 1) if (vEdge[r][c]) total += 1;
    return total;
  }

  const totalEdges = DOTS * BOXES * 2;

  function paint() {
    edgeEls.forEach((edge) => {
      const { kind, row, col } = edge.dataset;
      const r = Number(row);
      const c = Number(col);
      const on = kind === "h" ? hEdge[r][c] : vEdge[r][c];
      edge.classList.toggle("is-on", on);
      edge.disabled = on || lock || turn !== "R";
    });
    boardEl.querySelectorAll(".dtb-box").forEach((box) => {
      const r = Number(box.dataset.row);
      const c = Number(box.dataset.col);
      box.className = "dtb-box";
      if (owner[r][c] === "R") box.classList.add("is-r");
      if (owner[r][c] === "B") box.classList.add("is-b");
      box.textContent = owner[r][c] === "R" ? "●" : owner[r][c] === "B" ? "○" : "";
    });
    status.textContent =
      turn === "R" && !lock
        ? `Your move · you ${countOwn("R")} boxes · house ${countOwn("B")}`
        : "House thinking…";
    api.setScore(countOwn("R"));
  }

  function finish() {
    lock = true;
    paint();
    const you = countOwn("R");
    const house = countOwn("B");
    if (you > house) {
      wins += 1;
      streak += 1;
      api.submit(streak);
      overlay.show({
        titleText: "You took the grid",
        copyText: `${you} boxes to ${house}. Streak: ${streak}.`,
        action: "Play again",
        onAction: reset,
      });
    } else if (house > you) {
      streak = 0;
      overlay.show({
        titleText: "House wins",
        copyText: `${house} boxes to ${you}. Streak reset.`,
        action: "Try again",
        onAction: reset,
      });
    } else {
      overlay.show({
        titleText: "Split down the middle",
        copyText: `${you} boxes each. The streak holds.`,
        action: "Play again",
        onAction: reset,
      });
    }
  }

  function place(kind, row, col) {
    if (kind === "h") hEdge[row][col] = true;
    else vEdge[row][col] = true;
    let scored = 0;
    for (const [r, c] of boxesFor(kind, row, col)) {
      if (!owner[r][c] && sides(r, c) === 4) {
        owner[r][c] = turn;
        scored += 1;
      }
    }
    return scored;
  }

  function nextTurn(scored) {
    paint();
    if (filledEdges() === totalEdges) {
      finish();
      return;
    }
    if (scored > 0) {
      lock = false;
      paint();
      return;
    }
    turn = turn === "R" ? "B" : "R";
    if (turn === "B") {
      lock = true;
      paint();
      timer = setTimeout(houseTurn, 340);
    } else {
      lock = false;
      paint();
    }
  }

  function housePick() {
    const empty = [];
    for (let r = 0; r < DOTS; r += 1) for (let c = 0; c < BOXES; c += 1) if (!hEdge[r][c]) empty.push(["h", r, c]);
    for (let r = 0; r < BOXES; r += 1) for (let c = 0; c < DOTS; c += 1) if (!vEdge[r][c]) empty.push(["v", r, c]);
    if (!empty.length) return null;
    const gain = (edge) => {
      const [kind, r, c] = edge;
      let total = 0;
      for (const [br, bc] of boxesFor(kind, r, c)) if (!owner[br][bc] && sides(br, bc) === 3) total += 1;
      return total;
    };
    const take = empty.filter((edge) => gain(edge) > 0);
    if (take.length) return take[0];
    const safe = empty.filter((edge) => {
      const [kind, r, c] = edge;
      return boxesFor(kind, r, c).every(([br, bc]) => owner[br][bc] || sides(br, bc) < 2);
    });
    const pool = safe.length ? safe : empty;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function houseTurn() {
    if (turn !== "B" || filledEdges() === totalEdges) return;
    const pick = housePick();
    if (!pick) {
      finish();
      return;
    }
    const scored = place(pick[0], pick[1], pick[2]);
    if (filledEdges() === totalEdges) {
      finish();
      return;
    }
    lock = false;
    if (scored > 0) {
      paint();
      timer = setTimeout(houseTurn, 320);
      return;
    }
    turn = "R";
    lock = false;
    paint();
  }

  function reset() {
    clearTimeout(timer);
    for (const row of hEdge) row.fill(false);
    for (const row of vEdge) row.fill(false);
    for (const row of owner) row.fill("");
    turn = "R";
    lock = false;
    overlay.hide();
    paint();
  }

  boardEl.addEventListener("click", (event) => {
    const edge = event.target.closest(".dtb-edge");
    if (!edge || lock || turn !== "R") return;
    const kind = edge.dataset.kind;
    const row = Number(edge.dataset.row);
    const col = Number(edge.dataset.col);
    if (kind === "h" ? hEdge[row][col] : vEdge[row][col]) return;
    const scored = place(kind, row, col);
    nextTurn(scored);
  });

  reset();
  overlay.show({
    titleText: "Dots and Boxes",
    copyText:
      "Click the lines between dots. Complete the fourth side of a box and it is yours, and you move again. Twenty-five boxes on a six by six dot grid. Most boxes wins.",
    action: "Draw the first line",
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
