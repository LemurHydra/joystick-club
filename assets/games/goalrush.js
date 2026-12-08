/* Goal Rush — five shots, one keeper, and the top corners paying double. */
import { clamp, makeCanvas, makeOverlay, rand, roundedRect } from "./shared.js";
import { sound } from "../audio.js";

const W = 480;
const H = 340;
const GOAL = { x: 96, y: 58, w: 288, h: 112 };
const BALL = { x: 240, y: 290 };
const SHOTS = 5;

export function create(root, api) {
  const canvas = makeCanvas(root, W, H, "Goal Rush: a football penalty aimed at a guarded goal");
  const ctx = canvas.getContext("2d");
  const overlay = makeOverlay(root);

  let target = { x: 240, y: 104 };
  let phase = "ready";
  let points = 0;
  let shotsLeft = SHOTS;
  let shotsTaken = 0;
  let keeper = { x: 240, dir: 1, guess: 240 };
  let defenders = [];
  let flight = null;
  let resultText = "";
  let resultTimer = 0;
  let aiming = false;
  let raf = 0;
  let last = 0;
  let time = 0;

  function resetDefenders() {
    defenders = [
      { x: 168, y: 232, r: 16, low: 128, high: 238, dir: 1, speed: 48, colour: "#D93A2B" },
      { x: 312, y: 214, r: 16, low: 252, high: 362, dir: -1, speed: 42, colour: "#2036DE" },
    ];
  }

  function reset() {
    target = { x: 240, y: 104 };
    phase = "run";
    points = 0;
    shotsLeft = SHOTS;
    shotsTaken = 0;
    keeper = { x: 240, dir: 1, guess: 240 };
    resetDefenders();
    flight = null;
    resultText = "";
    resultTimer = 0;
    aiming = false;
    time = 0;
    api.setScore(0);
    overlay.hide();
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(loop);
  }

  function finish() {
    if (phase === "over") return;
    phase = "over";
    api.submit(points);
    overlay.show({
      titleText: "Full time",
      copyText: `${points} point${points === 1 ? "" : "s"} from five kicks. ${points >= 8 ? "The keeper is filing a complaint." : "The top corners pay double — and the keeper knows it."}`,
      action: "Five more",
      onAction: reset,
    });
  }

  function shoot() {
    if (phase !== "run") return;
    const tx = clamp(target.x, GOAL.x - 16, GOAL.x + GOAL.w + 16);
    const ty = clamp(target.y, GOAL.y - 10, GOAL.y + GOAL.h - 2);
    keeper.guess = clamp(tx + rand(-56, 56), 130, 350);
    flight = {
      from: { x: BALL.x, y: BALL.y },
      to: { x: tx, y: ty },
      t: 0,
      duration: 0.5,
      blocked: false,
      blockX: 0,
      blockY: 0,
    };
    phase = "flight";
    shotsTaken += 1;
    sound.click();
  }

  function evaluate() {
    const shot = flight;
    flight = null;
    shotsLeft -= 1;

    let saved = false;
    let blocked = false;
    let wide = false;
    const tx = shot.to.x;
    const ty = shot.to.y;

    if (tx < GOAL.x + 10 || tx > GOAL.x + GOAL.w - 10) wide = true;
    if (ty < GOAL.y || ty > GOAL.y + GOAL.h) wide = true;

    for (const defender of defenders) {
      const totalY = shot.from.y - shot.to.y;
      if (totalY <= 0) continue;
      const cross = (shot.from.y - (defender.y)) / totalY;
      if (cross <= 0 || cross >= 1) continue;
      const xAt = shot.from.x + (shot.to.x - shot.from.x) * cross;
      if (Math.abs(xAt - defender.x) < defender.r + 8) {
        blocked = true;
        shot.blockX = xAt;
        shot.blockY = defender.y;
        break;
      }
    }

    if (!blocked && Math.abs(keeper.x - tx) < 36) saved = true;

    if (blocked) {
      resultText = "Blocked";
      sound.fail();
    } else if (wide) {
      resultText = "Wide";
      sound.fail();
    } else if (saved) {
      resultText = "Saved";
      sound.fail();
    } else {
      const corner = Math.abs(tx - 240) > 88 && ty < GOAL.y + 42;
      points += corner ? 2 : 1;
      api.setScore(points);
      resultText = corner ? "Top corner — two points" : "Goal";
      sound.click();
    }

    phase = "result";
    resultTimer = 1.35;
  }

  function nextShot() {
    if (shotsLeft <= 0) {
      finish();
      return;
    }
    flight = null;
    target = { x: 240, y: 104 };
    phase = "run";
    resultText = "";
  }

  function step(dt) {
    time += dt;

    if (phase === "run" || phase === "ready") {
      keeper.x += keeper.dir * 66 * dt;
      if (keeper.x < 132) {
        keeper.x = 132;
        keeper.dir = 1;
      } else if (keeper.x > 348) {
        keeper.x = 348;
        keeper.dir = -1;
      }
    }

    if (phase === "run" || phase === "ready") {
      for (const defender of defenders) {
        defender.x += defender.dir * defender.speed * dt;
        if (defender.x < defender.low) {
          defender.x = defender.low;
          defender.dir = 1;
        } else if (defender.x > defender.high) {
          defender.x = defender.high;
          defender.dir = -1;
        }
      }
    }

    if (phase === "flight" && flight) {
      flight.t += dt;
      const raw = Math.min(1, flight.t / flight.duration);
      const progress = 1 - Math.pow(1 - raw, 2.2);
      flight.progress = progress;
      keeper.x += clamp(keeper.guess - keeper.x, -240 * dt, 240 * dt);
      if (raw >= 1) evaluate();
    }

    if (phase === "result") {
      resultTimer -= dt;
      if (resultTimer <= 0) nextShot();
    }
  }

  function drawStadium() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#101a2b");
    sky.addColorStop(1, "#0a1016");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#141a24";
    ctx.fillRect(0, 0, W, 54);
    for (let i = 0; i < 70; i += 1) {
      const x = (i * 41) % W;
      const y = 12 + ((i * 17) % 30);
      ctx.fillStyle = i % 3 === 0 ? "rgba(239,193,68,0.35)" : "rgba(255,252,240,0.18)";
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,252,240,0.06)";
    ctx.fillRect(0, 52, W, 2);
  }

  function drawPitch() {
    const pitch = ctx.createLinearGradient(0, 54, 0, H);
    pitch.addColorStop(0, "#2f7a4c");
    pitch.addColorStop(1, "#1d5535");
    ctx.fillStyle = pitch;
    ctx.fillRect(24, 54, W - 48, H - 54);

    ctx.fillStyle = "rgba(255,252,240,0.035)";
    for (let y = 54; y < H; y += 34) ctx.fillRect(24, y, W - 48, 17);

    ctx.strokeStyle = "rgba(255,252,240,0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, 170);
    ctx.lineTo(W - 24, 170);
    ctx.stroke();
    ctx.strokeRect(96, 54, 288, 112);
    ctx.beginPath();
    ctx.arc(240, 170, 44, 0, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(240, 170, 3, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,252,240,0.5)";
    ctx.fill();
  }

  function drawGoal() {
    const net = ctx.createLinearGradient(0, GOAL.y, 0, GOAL.y + GOAL.h);
    net.addColorStop(0, "rgba(8,10,14,0.55)");
    net.addColorStop(1, "rgba(8,10,14,0.3)");
    ctx.fillStyle = net;
    ctx.fillRect(GOAL.x, GOAL.y, GOAL.w, GOAL.h);

    ctx.strokeStyle = "rgba(255,252,240,0.16)";
    ctx.lineWidth = 1;
    for (let x = GOAL.x; x <= GOAL.x + GOAL.w; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, GOAL.y);
      ctx.lineTo(x, GOAL.y + GOAL.h);
      ctx.stroke();
    }
    for (let y = GOAL.y; y <= GOAL.y + GOAL.h; y += 14) {
      ctx.beginPath();
      ctx.moveTo(GOAL.x, y);
      ctx.lineTo(GOAL.x + GOAL.w, y);
      ctx.stroke();
    }

    ctx.strokeStyle = "#FFFCF0";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(GOAL.x, GOAL.y + GOAL.h);
    ctx.lineTo(GOAL.x, GOAL.y);
    ctx.lineTo(GOAL.x + GOAL.w, GOAL.y);
    ctx.lineTo(GOAL.x + GOAL.w, GOAL.y + GOAL.h);
    ctx.stroke();
  }

  function drawKeeper() {
    ctx.save();
    ctx.translate(keeper.x, 158);
    ctx.fillStyle = "#EFC144";
    roundedRect(ctx, -11, -18, 22, 34, 6);
    ctx.fill();
    ctx.fillStyle = "#14110e";
    ctx.beginPath();
    ctx.arc(0, -23, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#EFC144";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-10, -12);
    ctx.lineTo(-20, -2);
    ctx.moveTo(10, -12);
    ctx.lineTo(20, -2);
    ctx.stroke();
    ctx.fillStyle = "#2036DE";
    ctx.fillRect(-11, 6, 22, 4);
    ctx.restore();
  }

  function drawDefenders() {
    for (const defender of defenders) {
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.beginPath();
      ctx.ellipse(defender.x + 2, defender.y + 20, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = defender.colour;
      roundedRect(ctx, defender.x - 11, defender.y - 10, 22, 28, 7);
      ctx.fill();
      ctx.fillStyle = "rgba(20,17,14,0.75)";
      ctx.beginPath();
      ctx.arc(defender.x, defender.y - 15, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = defender.colour;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(defender.x - 10, defender.y - 4);
      ctx.lineTo(defender.x - 17, defender.y + 8);
      ctx.moveTo(defender.x + 10, defender.y - 4);
      ctx.lineTo(defender.x + 17, defender.y + 8);
      ctx.stroke();
    }
  }

  function ballPosition() {
    if (!flight) return { x: BALL.x, y: BALL.y, scale: 1 };
    const p = flight.progress || 0;
    return {
      x: flight.from.x + (flight.to.x - flight.from.x) * p,
      y: flight.from.y + (flight.to.y - flight.from.y) * p,
      scale: 1 - p * 0.32,
    };
  }

  function drawBall() {
    const pos = ballPosition();
    const r = 9 * pos.scale;
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath();
    ctx.ellipse(pos.x + 2, pos.y + 5, r * 0.9, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    const sheen = ctx.createRadialGradient(pos.x - 3, pos.y - 4, 1, pos.x, pos.y, r);
    sheen.addColorStop(0, "#ffffff");
    sheen.addColorStop(1, "#d9ccb2");
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#14110e";
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(pos.x + Math.cos(a) * r * 0.66, pos.y + Math.sin(a) * r * 0.66, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawAim() {
    if (phase !== "run" || flight) return;
    ctx.setLineDash([5, 7]);
    ctx.strokeStyle = "rgba(255,252,240,0.55)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(BALL.x, BALL.y - 8);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = "#EFC144";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(target.x, target.y, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(target.x - 16, target.y);
    ctx.lineTo(target.x - 7, target.y);
    ctx.moveTo(target.x + 7, target.y);
    ctx.lineTo(target.x + 16, target.y);
    ctx.moveTo(target.x, target.y - 16);
    ctx.lineTo(target.x, target.y - 7);
    ctx.moveTo(target.x, target.y + 7);
    ctx.lineTo(target.x, target.y + 16);
    ctx.stroke();
  }

  function draw() {
    drawStadium();
    drawPitch();
    drawGoal();
    drawDefenders();
    drawKeeper();
    drawAim();
    drawBall();

    ctx.fillStyle = "rgba(255,252,240,0.82)";
    ctx.font = "bold 12px monospace";
    ctx.fillText(`KICK ${Math.min(shotsTaken + (phase === "run" ? 1 : 0), SHOTS)}/${SHOTS}`, 16, 24);
    ctx.textAlign = "right";
    ctx.fillStyle = "#EFC144";
    ctx.font = "bold 16px monospace";
    ctx.fillText(`${points} pts`, W - 16, 24);
    ctx.textAlign = "left";

    for (let i = 0; i < SHOTS; i += 1) {
      ctx.fillStyle = i < shotsLeft ? "rgba(239,193,68,0.85)" : "rgba(255,252,240,0.15)";
      ctx.beginPath();
      ctx.arc(W - 20 - i * 14, 38, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    if (phase === "result" && resultText) {
      const alpha = Math.min(1, 1.35 - resultTimer) * 0.9;
      ctx.textAlign = "center";
      ctx.fillStyle = `rgba(255,252,240,${alpha})`;
      ctx.font = "bold 22px monospace";
      ctx.fillText(resultText.toUpperCase(), W / 2, 118);
      ctx.textAlign = "left";
    }

    if (time < 3 && phase === "run") {
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(255,252,240,0.5)";
      ctx.font = "11px monospace";
      ctx.fillText("DRAG TO AIM · RELEASE TO SHOOT · TOP CORNERS PAY DOUBLE", W / 2, H - 12);
      ctx.textAlign = "left";
    }
  }

  function loop(now) {
    const dt = Math.min((now - (last || now)) / 1000, 0.033);
    last = now;
    if (phase !== "over") step(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * H,
    };
  }

  function setTarget(x, y) {
    target.x = clamp(x, GOAL.x - 14, GOAL.x + GOAL.w + 14);
    target.y = clamp(y, GOAL.y - 8, GOAL.y + GOAL.h - 2);
  }

  function onDown(event) {
    if (phase !== "run") return;
    event.preventDefault();
    aiming = true;
    canvas.setPointerCapture?.(event.pointerId);
    const p = point(event);
    setTarget(p.x, p.y);
  }

  function onMove(event) {
    if (!aiming) return;
    const p = point(event);
    setTarget(p.x, p.y);
  }

  function onUp(event) {
    if (!aiming) return;
    event.preventDefault();
    aiming = false;
    shoot();
  }

  function onCancel() {
    aiming = false;
  }

  function onKeyDown(event) {
    if (phase !== "run") return;
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      shoot();
      return;
    }
    const stepSize = event.shiftKey ? 14 : 7;
    if (event.key === "ArrowLeft" || event.key === "a") {
      event.preventDefault();
      setTarget(target.x - stepSize, target.y);
    } else if (event.key === "ArrowRight" || event.key === "d") {
      event.preventDefault();
      setTarget(target.x + stepSize, target.y);
    } else if (event.key === "ArrowUp" || event.key === "w") {
      event.preventDefault();
      setTarget(target.x, target.y - stepSize);
    } else if (event.key === "ArrowDown" || event.key === "s") {
      event.preventDefault();
      setTarget(target.x, target.y + stepSize);
    }
  }

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onCancel);
  window.addEventListener("keydown", onKeyDown);

  draw();
  overlay.show({
    titleText: "Goal Rush",
    copyText:
      "Five kicks, one keeper and two defenders who will not stand still. Drag from anywhere to place the shot, then release. The keeper guesses, the defenders block lanes, and the top corners are worth two points instead of one.",
    action: "Place the ball",
    onAction: reset,
  });

  return {
    restart() {
      reset();
    },
    destroy() {
      phase = "over";
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKeyDown);
      root.innerHTML = "";
    },
  };
}
