// Draws the prize wheel, the roulette wheel and the slot machine. Where they stop comes from the game;
// everything here only depends on the time, so every screen shows the same spin.
const wheels = (() => {
  const TURN = Math.PI * 2;
  const { RULES, TIMES, RED, SYMBOLS } = JavlaGame;
  const easeOut = (t) => 1 - (1 - t) ** 3.4;
  function fit(canvas) {
    const size = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)) || 300;
    if (canvas.width !== size) canvas.width = canvas.height = size;
    const g = canvas.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, size, size);
    g.translate(size / 2, size / 2);
    g.scale(size / 200, size / 200); // from here on the wheel is 200 units wide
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
      g.fillText(mystery ? "?" : (value > 0 ? "+" : "\u2212") + Math.abs(value), 0, 0);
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
  function roulette(canvas, spin, resting, now) {
    const number = spin ? spin.number : resting;
    let t = 1;
    if (spin) t = Math.min(1, Math.max(0, (now - spin.at) / (TIMES.rouletteSpin - 700)));
    const moving = t < 1;
    const turn = spin ? easeOut(t) * TURN * 1.6 : 0;
    const g = fit(canvas);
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
    return moving;
  }

  // ---------- Slot machine ----------
  const STRIP = [0, 3, 1, 4, 2, 0, 1, 2]; // what flies past on a reel
  function symbol(g, i) { // about 40 units wide, around 0,0
    const { name } = SYMBOLS[i];
    const word = (text, size, fill) => {
      g.font = `${size}px Anton, Impact, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = fill;
      g.fillText(text, 0, 2);
    };
    if (name === "seven") word("7", 44, "#c9233f");
    else if (name === "cash") word("$", 42, "#1f7a52");
    else if (name === "bar") {
      g.fillStyle = "#1d0b2e";
      g.fillRect(-22, -12, 44, 24);
      word("BAR", 19, "#ffcb72");
    } else if (name === "star") {
      g.beginPath();
      for (let k = 0; k < 10; k++) g.lineTo(Math.sin((k * TURN) / 10) * (k % 2 ? 8.5 : 21), -Math.cos((k * TURN) / 10) * (k % 2 ? 8.5 : 21));
      g.closePath();
      g.fillStyle = "#ff9d2e";
      g.fill();
    } else {
      g.lineCap = "round";
      g.strokeStyle = "#7a2bb0";
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(-3, 21);
      g.quadraticCurveTo(-3, 4, 2, -8);
      g.stroke();
      g.lineWidth = 4.5;
      for (const [cx, cy, x, y] of [[-10, -20, -20, -4], [14, -20, 22, -3], [-8, -24, -13, -20], [12, -25, 18, -18], [0, -12, -9, 5], [8, -10, 13, 6]]) {
        g.beginPath();
        g.moveTo(2, -9);
        g.quadraticCurveTo(cx, cy, x, y);
        g.stroke();
      }
    }
  }
  const STOPS = [0.5, 0.72, 0.96].map((share) => share * (TIMES.slotsSpin - 500));
  let stopped = 3;
  function slots(canvas, reels, spin, now) {
    const ran = spin ? now - spin.at : Infinity;
    const g = fit(canvas);
    g.beginPath();
    g.roundRect(-98, -72, 196, 144, 14);
    g.fillStyle = "#c21d63";
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = "#ffcb72";
    g.stroke();
    const moving = ran < STOPS[2];
    for (let i = 0; i < 26; i++) { // lights along the top and bottom
      g.beginPath();
      g.arc(-85 + (i % 13) * 14.2, i < 13 ? -62 : 62, 2.6, 0, TURN);
      g.fillStyle = (i + (moving ? Math.floor(now / 110) : 0)) % 2 ? "#fff0dc" : "#ffcb72";
      g.fill();
    }
    for (let r = 0; r < 3; r++) {
      g.save();
      g.beginPath();
      g.roundRect(-88 + r * 60, -50, 56, 100, 5);
      g.fillStyle = "#fff0dc";
      g.fill();
      g.clip();
      g.translate(-60 + r * 60, 0);
      const left = Math.max(0, STOPS[r] - ran) / 1000;
      const travel = spin ? left * 11 + Math.max(0, left - 0.4) * 5 : 0; // symbols still to pass
      const near = Math.round(travel);
      for (let k = near - 2; k <= near + 2; k++) {
        g.save();
        g.translate(0, (travel - k) * 54);
        symbol(g, k === 0 ? reels[r] : STRIP[(((k + r * 3) % 8) + 8) % 8]);
        g.restore();
      }
      const shade = g.createLinearGradient(0, -50, 0, 50);
      for (const [at, a] of [[0, 0.75], [0.3, 0], [0.7, 0], [1, 0.75]]) shade.addColorStop(at, `rgba(29, 11, 46, ${a})`);
      g.fillStyle = shade;
      g.fillRect(-30, -50, 60, 100);
      g.restore();
    }
    g.lineWidth = 1.5;
    g.strokeStyle = "#ffffffb0";
    g.beginPath();
    for (const y of [-27, 27]) { g.moveTo(-90, y); g.lineTo(90, y); }
    g.stroke();
    const done = STOPS.filter((at) => ran >= at).length;
    if (spin && done > stopped) sound.chip();
    stopped = done;
    return moving;
  }
  return { prize, roulette, slots, symbol, colourOf };
})();
