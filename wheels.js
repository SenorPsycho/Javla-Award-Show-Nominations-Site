// Draws the prize wheel and the roulette wheel. Where they stop comes from the game;
// everything here only depends on the time, so every screen shows the same spin.
const wheels = (() => {
  const TURN = Math.PI * 2;
  const { RULES, TIMES, RED } = JavlaGame;
  const easeOut = (t) => 1 - (1 - t) ** 3.4;
  function fit(canvas, tall = 1, wide = 200, across) { // wide: how many units fit across; across: its size, if it isn't on the page
    const size = Math.round(across || canvas.clientWidth * Math.min(devicePixelRatio, 2)) || 300;
    const height = Math.round(size * tall);
    if (canvas.width !== size || canvas.height !== height) Object.assign(canvas, { width: size, height });
    const g = canvas.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, size, height);
    g.translate(size / 2, height / 2);
    g.scale(size / wide, size / wide); // the wheels are 200 units wide
    return g;
  }
  const ring = (g, r, colour, width) => {
    g.beginPath();
    g.arc(0, 0, r, 0, TURN);
    if (width) { g.lineWidth = width; g.strokeStyle = colour; g.stroke(); } else { g.fillStyle = colour; g.fill(); }
  };
  const wedge = (g, from, to, inner, outer, colour) => {
    g.beginPath();
    g.arc(0, 0, outer, from, to);
    g.arc(0, 0, inner, to, from, true);
    g.closePath();
    g.fillStyle = colour;
    g.fill();
  };

  // ---------- Prize wheel ----------
  const SLICE = TURN / RULES.wheel.length;
  const PRIZE_COLOURS = ["#ff4f93", "#3b1658", "#ffb35c", "#7a2bb0"];
  // The turn that puts a point inside a slice under the pointer at the top
  const restAngle = (slice, offset = 0.5) => -TURN / 4 - (slice + 0.15 + offset * 0.7) * SLICE;
  function slices(g, angle) {
    g.save();
    g.rotate(angle);
    RULES.wheel.forEach((value, i) => {
      const mystery = value === "?";
      wedge(g, i * SLICE, (i + 1) * SLICE, 0, 90, mystery ? "#fff0dc" : PRIZE_COLOURS[i % 4]);
      g.save();
      g.rotate((i + 0.5) * SLICE);
      g.translate(65, 0);
      g.rotate(Math.PI / 2);
      g.fillStyle = mystery || i % 4 === 2 ? "#1d0b2e" : "#fff0dc";
      g.font = `${mystery ? 30 : 17}px Anton, Impact, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(mystery ? "?" : (value > 0 ? "+" : "\u2212") + (Math.abs(value) < 1000 ? Math.abs(value) : `${Math.abs(value) / 1000}K`), 0, 0);
      g.restore();
    });
    g.strokeStyle = "#1d0b2e";
    g.lineWidth = 1.2;
    for (let i = 0; i < RULES.wheel.length; i++) {
      g.rotate(SLICE);
      g.beginPath();
      g.moveTo(20, 0);
      g.lineTo(90, 0);
      g.stroke();
    }
    g.restore();
  }
  // Only the part that turns, as a picture
  function face(size) {
    const canvas = document.createElement("canvas");
    const g = fit(canvas, 1, 188, size);
    ring(g, 93, "#ffcb72");
    slices(g, 0);
    ring(g, 19, "#1d0b2e");
    ring(g, 16, "#ffcb72", 2);
    return canvas;
  }
  let lastTick = null;
  // held: how far someone's hand has already turned it
  function prize(canvas, wheel, now, held = 0) {
    const from = restAngle(wheel.rest, wheel.restOffset);
    let angle = from + held, moving = false;
    if (wheel.spin) {
      const t = Math.min(1, Math.max(0, (now - wheel.spin.at) / (TIMES.wheelSpin - 300)));
      moving = t < 1;
      let to = restAngle(wheel.spin.slice, wheel.spin.offset);
      const way = wheel.spin.way || 1;
      while ((to - from) * way < 0) to += TURN * way;
      while ((to - from) * way > TURN) to -= TURN * way;
      angle = from + (to + TURN * 6 * way - from) * easeOut(t) + held * (1 - easeOut(t));
    }
    const at = Math.floor(angle / SLICE);
    if ((moving || held) && lastTick !== null && at !== lastTick) sound.tick();
    lastTick = moving || held ? at : null;

    const g = fit(canvas);
    ring(g, 98, "#1d0b2e");
    ring(g, 93, "#ffcb72", 3);
    slices(g, angle);
    for (let i = 0; i < 24; i++) { // rim lights
      g.beginPath();
      g.arc(Math.cos((i / 24) * TURN) * 94.5, Math.sin((i / 24) * TURN) * 94.5, 1.7, 0, TURN);
      g.fillStyle = (i + (moving ? Math.floor(now / 110) : 0)) % 2 ? "#fff0dc" : "#ff4f93";
      g.fill();
    }
    ring(g, 19, "#1d0b2e");
    ring(g, 16, "#ffcb72", 2);
    g.beginPath(); // pointer
    g.moveTo(-8, -99);
    g.lineTo(8, -99);
    g.lineTo(0, -80);
    g.closePath();
    g.fillStyle = "#fff";
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = "#1d0b2e";
    g.stroke();
    return moving;
  }

  // ---------- Roulette ----------
  const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  const POCKET = TURN / 37;
  const colourOf = (n) => (n === 0 ? "green" : RED.has(n) ? "red" : "black");
  const FILL = { green: "#1f8a5b", red: "#c9233f", black: "#1a0c24" };
  let lastPocket = null;
  function roulette(canvas, spin, resting, now, across) {
    const number = spin ? spin.number : resting;
    let t = 1;
    if (spin) t = Math.min(1, Math.max(0, (now - spin.at) / (TIMES.rouletteSpin - 700)));
    const moving = t < 1;
    const turn = number === null ? 0 : easeOut(t) * TURN * 1.6; // it stays where the last spin left it
    const g = fit(canvas, 1, 200, across);
    ring(g, 99, "#5a2f22");
    ring(g, 96, "#ffcb72", 1.5);
    ring(g, 88, "#2a1218");
    g.save();
    g.rotate(turn);
    ORDER.forEach((n, i) => {
      const mid = i * POCKET - TURN / 4;
      wedge(g, mid - POCKET / 2, mid + POCKET / 2, 48, 82, FILL[colourOf(n)]);
      g.save();
      g.rotate(mid);
      g.translate(75, 0);
      g.rotate(Math.PI / 2);
      g.fillStyle = "#fff0dc";
      g.font = '700 9px "Barlow Condensed", sans-serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(n, 0, 0);
      g.restore();
      g.beginPath();
      g.moveTo(Math.cos(mid + POCKET / 2) * 48, Math.sin(mid + POCKET / 2) * 48);
      g.lineTo(Math.cos(mid + POCKET / 2) * 82, Math.sin(mid + POCKET / 2) * 82);
      g.lineWidth = 0.7;
      g.strokeStyle = "#ffcb72";
      g.stroke();
    });
    ring(g, 82, "#ffcb72", 1.2);
    ring(g, 66.5, "#ffcb7290", 0.7);
    ring(g, 48, "#ffcb72", 1.2);
    ring(g, 47, "#4a2320");
    for (let i = 0; i < 4; i++) {
      g.rotate(TURN / 4);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(30, 0);
      g.lineWidth = 5;
      g.lineCap = "round";
      g.strokeStyle = "#ffcb72";
      g.stroke();
    }
    ring(g, 11, "#ffcb72");
    ring(g, 5, "#5a2f22");
    if (number !== null && number !== undefined) {
      const home = ORDER.indexOf(number) * POCKET - TURN / 4;
      const angle = home - (1 - easeOut(t)) * TURN * 9;
      const fall = Math.min(1, Math.max(0, (t - 0.45) / 0.4)); // drops off the rim and bounces
      const bounce = fall > 0 && fall < 1 ? Math.abs(Math.sin(fall * 13)) * 7 * (1 - fall) : 0;
      const r = 85 - 27.5 * fall * fall + bounce;
      const pocket = Math.floor(angle / POCKET / 3);
      if (moving && lastPocket !== null && pocket !== lastPocket) sound.tick();
      lastPocket = moving ? pocket : null;
      g.beginPath();
      g.arc(Math.cos(angle) * r, Math.sin(angle) * r, 3.6, 0, TURN);
      g.fillStyle = "#fff";
      g.fill();
      g.lineWidth = 0.8;
      g.strokeStyle = "#1a0c24";
      g.stroke();
    }
    g.restore();
    if (!moving && number !== null) { // the winning number, upright in the middle
      ring(g, 31, FILL[colourOf(number)]);
      ring(g, 31, "#ffcb72", 2.5);
      say(g, number, 0, 2, 34, "#fff0dc");
    }
    return moving;
  }

  const say = (g, text, x, y, size, fill, most) => {
    g.font = `${size}px Anton, Impact, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = fill;
    g.fillText(text, x, y, most);
  };
  return { prize, face, roulette, colourOf };
})();
