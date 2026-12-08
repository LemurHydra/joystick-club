import { makeOverlay } from "./shared.js";

const DISKS = 6;

export function create(root, api) {
  const boardEl = document.createElement("div");
  boardEl.className = "hanoi";
  root.append(boardEl);
  const overlay = makeOverlay(root);

  const pegs = [];
  const pegEls = [];
  for (let i = 0; i < 3; i += 1) {
    const peg = document.createElement("button");
    peg.type = "button";
    peg.className = "peg";
    peg.setAttribute("aria-label", `Peg ${i + 1}`);
    boardEl.append(peg);
    pegEls.push(peg);
    pegs.push([]);
  }

  let selected = null;
  let moves = 0;
  let state = "play";

  function render() {
    pegEls.forEach((peg, index) => {
      peg.classList.toggle("is-selected", selected === index);
      peg.innerHTML = "";
      for (const disk of pegs[index]) {
        const shape = document.createElement("span");
        shape.className = "disk";
        shape.style.width = `${30 + disk * 16}px`;
        shape.style.background = disk % 2 === 0 ? "#efc144" : "#fffcf0";
        peg.append(shape);
      }
    });
  }

  function reset() {
    pegs[0] = Array.from({ length: DISKS }, (_, index) => DISKS - index);
    pegs[1] = [];
    pegs[2] = [];
    selected = null;
    moves = 0;
    state = "play";
    api.setScore(0);
    overlay.hide();
    render();
  }

  function press(index) {
    if (state !== "play") return;
    if (selected === null) {
      if (pegs[index].length) {
        selected = index;
        render();
      }
      return;
    }
    if (selected === index) {
      selected = null;
      render();
      return;
    }
    const from = pegs[selected];
    const to = pegs[index];
    const disk = from[from.length - 1];
    if (!disk) {
      selected = null;
      render();
      return;
    }
    if (to.length && to[to.length - 1] < disk) {
      selected = index;
      render();
      return;
    }
    from.pop();
    to.push(disk);
    moves += 1;
    selected = null;
    api.setScore(moves);
    render();
    if (pegs[2].length === DISKS) {
      state = "won";
      api.submit(moves);
      overlay.show({
        titleText: "Tower moved",
        copyText: `${DISKS} disks moved in ${moves} moves. The perfect run is ${2 ** DISKS - 1}.`,
        action: "Build it again",
        onAction: reset,
      });
    }
  }

  boardEl.addEventListener("click", (event) => {
    const peg = event.target.closest(".peg");
    if (!peg) return;
    press(pegEls.indexOf(peg));
  });

  boardEl.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const peg = event.target.closest(".peg");
    if (!peg) return;
    event.preventDefault();
    press(pegEls.indexOf(peg));
  });

  reset();

  return {
    restart() {
      reset();
    },
    destroy() {
      root.innerHTML = "";
    },
  };
}
