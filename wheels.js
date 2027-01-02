// Draws the prize wheel, the roulette wheel and the slot machines. Where they stop comes from the game;
// everything here only depends on the time, so every screen shows the same spin.
const wheels = (() => {
  const TURN = Math.PI * 2;
  const { RULES, TIMES, RED, SYMBOLS } = JavlaGame;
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
  const SHOWOFF = 2600; // how long a winning machine flashes
  const SLOT = { wide: 290, tall: 240 }; // the machine and the player beside it
  const LEVER = { x: 86, up: -52, down: 44 }; // where the ball travels, in the same units as the drawing
  const box = (g, x, y, w, h, r, fill, line, width = 2) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (line) { g.lineWidth = width; g.strokeStyle = line; g.stroke(); }
  };
  const fade = (g, x0, y0, x1, y1, ...stops) => {
    const paint = g.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([at, colour]) => paint.addColorStop(at, colour));
    return paint;
  };
  const say = (g, text, x, y, size, fill, most) => {
    g.font = `${size}px Anton, Impact, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = fill;
    g.fillText(text, x, y, most);
  };
  // How far down the lever is after a pull: a quick haul, then the spring takes it back.
  const leverAt = (ran) => (ran < 0 || ran > 900 ? 0 : ran < 240 ? Math.sin((ran / 240) * Math.PI / 2) : 1 - easeOut((ran - 240) / 660));

  function lever(g, pull) {
    const y = LEVER.up + (LEVER.down - LEVER.up) * pull;
    const near = 1 + Math.sin(pull * Math.PI) * 0.25; // it swings towards you
    box(g, 70, -16, 9, 32, 3, fade(g, 70, 0, 79, 0, [0, "#8d7f99"], [0.5, "#f4ecf7"], [1, "#6b5c78"]));
    g.lineCap = "round";
    for (const [width, colour] of [[7, "#4b3d58"], [4.5, "#cfc3d8"], [1.5, "#ffffff"]]) {
      g.beginPath();
      g.moveTo(79, 0);
      g.lineTo(LEVER.x, y);
      g.lineWidth = width;
      g.strokeStyle = colour;
      g.stroke();
    }
    g.beginPath();
    g.arc(79, 0, 6.5, 0, TURN);
    g.fillStyle = "#cfc3d8";
    g.fill();
    const ball = g.createRadialGradient(LEVER.x - 3, y - 4, 1, LEVER.x, y, 10.5 * near);
    [[0, "#ffd0d6"], [0.25, "#ff4060"], [1, "#8d0f2c"]].forEach(([at, colour]) => ball.addColorStop(at, colour));
    g.beginPath();
    g.arc(LEVER.x, y, 10 * near, 0, TURN);
    g.fillStyle = ball;
    g.fill();
  }

  // One slot machine. It answers whether it is still moving, so nobody redraws it for nothing.
  // m: reels, last (what the reels showed before), spin, won, screen (the text on its
  // display), who (the player), mood (idle, away), hand (how far down your hand has the lever, or null), aloud (makes sound)
  function slots(canvas, m, now, across) {
    const { spin } = m;
    const ran = spin ? now - spin.at : Infinity;
    const moving = ran < STOPS[2];
    const party = m.won > 0 && !!spin?.landed && ran < TIMES.slotsSpin + SHOWOFF;
    const step = Math.floor(now / (party ? 90 : 130));
    const g = fit(canvas, SLOT.tall / SLOT.wide, SLOT.wide, across);
    g.translate(-45, 0);

    // Cabinet: sides, foot and front
    box(g, -92, 104, 166, 14, 4, "#12061d");
    box(g, -90, -84, 162, 196, 10, fade(g, -90, 0, 72, 0, [0, "#5d0c35"], [0.08, "#d92a72"], [0.5, "#f0478c"], [0.92, "#c21d63"], [1, "#4b092b"]), "#ffcb72", 2.5);

    // The lit sign on top
    box(g, -84, -117, 150, 40, 16, fade(g, 0, -117, 0, -77, [0, "#3b1658"], [1, "#1d0b2e"]), "#ffcb72", 2.5);
    say(g, "J\u00c4VLA", -9, -95, 21, party && step % 2 ? "#ffffff" : fade(g, -45, 0, 27, 0, [0, "#ff4f93"], [0.5, "#ff9d5c"], [1, "#ffcb72"]));
    for (let i = 0; i < 26; i++) {
      const top = i < 13;
      g.beginPath();
      g.arc(-69 + (i % 13) * 10, top ? -112 : -82, 1.9, 0, TURN);
      g.fillStyle = (i + (moving || party ? step : 0)) % (party ? 2 : 3) ? "#8f5a3c" : "#fff3c4";
      g.fill();
    }

    // Chrome frame and reels
    box(g, -82, -70, 146, 92, 7, fade(g, 0, -70, 0, 22, [0, "#fbf7ff"], [0.35, "#8d7f99"], [0.55, "#e9e0ef"], [1, "#6b5c78"]));
    box(g, -77, -65, 136, 82, 4, "#12061d");
    for (let r = 0; r < 3; r++) {
      g.save();
      box(g, -74.5 + r * 44.5, -62, 42, 76, 3, "#fff0dc");
      g.clip();
      g.translate(-53.5 + r * 44.5, -24);
      const old = ran < 200; // the lever is still on its way down
      const left = old ? 0 : Math.max(0, STOPS[r] - ran) / 1000;
      const travel = spin ? left * 11 + Math.max(0, left - 0.4) * 5 : 0; // symbols still to pass
      const near = Math.round(travel);
      for (let k = near - 2; k <= near + 2; k++) {
        g.save();
        g.translate(0, (travel - k) * 41);
        g.scale(0.78, 0.78);
        symbol(g, k === 0 ? (old ? m.last : m.reels)[r] : STRIP[(((k + r * 3) % 8) + 8) % 8]);
        g.restore();
      }
      g.fillStyle = fade(g, 0, -38, 0, 38, [0, "rgba(29, 11, 46, .85)"], [0.32, "rgba(29, 11, 46, 0)"], [0.68, "rgba(29, 11, 46, 0)"], [1, "rgba(29, 11, 46, .85)"]);
      g.fillRect(-21, -38, 42, 76);
      g.restore();
    }
    g.fillStyle = "#ff4060"; // the pay line
    g.fillRect(-77, -24.6, 136, 1.2);
    for (const [x, way] of [[-78, 1], [60, -1]]) {
      g.beginPath();
      g.moveTo(x, -30);
      g.lineTo(x + 7 * way, -24);
      g.lineTo(x, -18);
      g.fill();
    }

    // Display
    box(g, -77, 27, 136, 19, 3, "#12061d", "#ffcb72", 1);
    say(g, m.screen, -9, 37.2, 12.5, party ? (step % 2 ? "#ffffff" : "#7dffb0") : m.won < 0 && spin?.landed ? "#ff8fa3" : "#ffb35c", 128);

    // Button deck, sticking out towards you
    g.beginPath();
    g.moveTo(-88, 52); g.lineTo(70, 52); g.lineTo(76, 68); g.lineTo(-94, 68);
    g.closePath();
    g.fillStyle = fade(g, 0, 52, 0, 68, [0, "#3b1658"], [1, "#7a2bb0"]);
    g.fill();
    box(g, -94, 68, 170, 5, 2, "#ffcb72");
    ["#ffcb72", "#fff0dc", "#ff4f93", "#fff0dc", "#ffcb72"].forEach((colour, i) => {
      g.beginPath();
      g.ellipse(-61 + i * 26, 60, 8, 4, 0, 0, TURN);
      g.fillStyle = colour;
      g.fill();
    });

    // Tray, which fills up after a win
    box(g, -62, 79, 106, 24, 10, "#12061d", "#cfc3d8", 2.5);
    if (m.won > 0 && spin?.landed) {
      g.save();
      box(g, -60, 81, 102, 20, 8);
      g.clip();
      for (let i = 0; i < 22; i++) {
        const row = i < 12 ? 0 : 1;
        g.beginPath();
        g.ellipse(-56 + (row ? i - 11.5 : i) * 8.6, 98 - row * 5, 6, 3.4, 0, 0, TURN);
        g.fillStyle = PRIZE_COLOURS[(i * 3) % 4];
        g.fill();
        g.lineWidth = 0.8;
        g.strokeStyle = "#fff0dc";
        g.stroke();
      }
      g.restore();
    }
    const pull = m.hand ?? leverAt(ran);
    lever(g, pull);

    const { intro } = m; // while the machines are coming in: the lights, then whoever plays it walks up
    if (intro && intro.lit < 1) {
      g.globalCompositeOperation = "source-atop";
      g.fillStyle = `rgba(13, 4, 22, ${intro.lit > 0 && Math.sin(intro.lit * 34) > 0 ? 0.1 : 0.72})`;
      g.fillRect(-200, -200, 400, 400);
      g.globalCompositeOperation = "source-over";
    }
    if (!m.who) return false;
    if (intro && intro.walk < 1) {
      const x = 235 - 105 * intro.walk;
      g.globalAlpha = Math.min(1, intro.walk * 5);
      if (intro.walk > 0) cast.draw(g, x, 114, 160, m.who, { step: Math.sin(now / 75) * 0.12, bob: Math.abs(Math.sin(now / 75)) * 0.02 }, now / 1000);
      g.globalAlpha = 1;
      return true;
    }

    // Whoever is playing stands beside it with a hand on the lever, until the reels are rolling
    const tall = 160, px = 130, pose = {};
    const over = !!spin?.landed;
    if (m.hand !== null || (!spin && m.mood === "in") || ran < 950) pose.l = [(LEVER.x - px) / tall, 0.97 + (LEVER.up + (LEVER.down - LEVER.up) * pull - 114) / tall];
    else if (!spin) Object.assign(pose, { l: [0.09, 0.42], r: [-0.09, 0.42] }); // sitting it out, arms crossed
    else if (!over) Object.assign(pose, { l: [-0.05, 0.38], r: [0.05, 0.38] });
    else if (m.won > 0) pose.cheer = party ? 0.8 + 0.2 * Math.sin(now / 90) : 1;
    else if (m.won < 0) Object.assign(pose, { sad: true, l: [-0.13, 0.02], r: [0.13, 0.02] });
    pose.lean = -Math.sin(pull * Math.PI / 2) * 0.1;
    cast.draw(g, px, 114, tall, m.who, pose, party ? now / 1000 : 0.6);

    const done = STOPS.filter((at) => ran >= at).length;
    if (m.aloud && spin && done > (m.done ?? 3)) sound.chip();
    m.done = done;
    return ran < STOPS[2] || party;
  }
  return { prize, face, roulette, slots, LEVER, SLOT, symbol, colourOf };
})();
