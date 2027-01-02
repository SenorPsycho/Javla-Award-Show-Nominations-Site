// The cast: everyone's own character, in the colour and hat they picked. Every scene draws
// people with this. One unit is a character's height: the head is at the top, the feet are at 0.97.
const cast = (() => {
  const TURN = Math.PI * 2;
  const COLOURS = [
    ["Red", "#e5383b"], ["Orange", "#ff8a3d"], ["Gold", "#ffcb72"], ["Lime", "#c8e04f"], ["Green", "#43a866"],
    ["Mint", "#7fe0b5"], ["Teal", "#1d9c9c"], ["Sky", "#4fc3f7"], ["Blue", "#4a6cf0"], ["Violet", "#8e5cf0"],
    ["Lilac", "#c9a7ff"], ["Pink", "#ff6fae"], ["Magenta", "#c2307f"], ["White", "#f3ecf7"], ["Brown", "#9a6a48"]
  ];
  const INK = "#12061b", GOLD = "#ffcb72", SKIN = "#e8b48f";

  // ---------- Hats ----------
  // Drawn around the middle of the brim: the head is 0.32 wide and its top is about 0.1 above 0,0.
  const poly = (g, fill, ...points) => { g.beginPath(); for (const p of points) g.lineTo(...p); g.closePath(); g.fillStyle = fill; g.fill(); g.stroke(); };
  const round = (g, fill, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); g.stroke(); };
  const oval = (g, fill, x, y, rx, ry, from = 0, to = TURN) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, from, to); if (to !== TURN) g.closePath(); g.fillStyle = fill; g.fill(); g.stroke(); };
  const HATS = [
    ["Fedora", (g) => {
      oval(g, "#3a2a2a", 0, 0, 0.26, 0.04);
      poly(g, "#4d3838", [-0.15, 0], [-0.13, -0.15], [-0.05, -0.18], [0, -0.15], [0.05, -0.18], [0.13, -0.15], [0.15, 0]);
      round(g, "#c92a55", -0.15, -0.045, 0.3, 0.04, 0);
    }],
    ["Top hat", (g) => {
      oval(g, "#1d1a26", 0, 0, 0.25, 0.038);
      poly(g, "#2b2736", [-0.14, 0], [-0.15, -0.29], [0.15, -0.29], [0.14, 0]);
      round(g, "#8e5cf0", -0.143, -0.065, 0.286, 0.05, 0);
    }],
    ["Cowboy hat", (g) => {
      g.beginPath();
      g.moveTo(-0.32, -0.09);
      g.quadraticCurveTo(-0.2, 0.06, 0, 0.045);
      g.quadraticCurveTo(0.2, 0.06, 0.32, -0.09);
      g.quadraticCurveTo(0.17, -0.01, 0, -0.01);
      g.quadraticCurveTo(-0.17, -0.01, -0.32, -0.09);
      g.fillStyle = "#a8693c";
      g.fill();
      g.stroke();
      poly(g, "#b97a4a", [-0.14, -0.012], [-0.13, -0.17], [-0.06, -0.21], [0, -0.17], [0.06, -0.21], [0.13, -0.17], [0.14, -0.012]);
      round(g, "#5a2f1c", -0.14, -0.05, 0.28, 0.032, 0);
    }],
    ["Baseball cap", (g) => {
      oval(g, "#e5383b", 0, 0, 0.165, 0.16, Math.PI, 0);
      g.beginPath();
      g.moveTo(-0.02, 0.012);
      g.quadraticCurveTo(0.2, -0.05, 0.31, 0.03);
      g.quadraticCurveTo(0.15, 0.045, -0.02, 0.012);
      g.fillStyle = "#b3222b";
      g.fill();
      g.stroke();
      oval(g, "#ffffff", 0, -0.075, 0.045, 0.045);
    }],
    ["Beanie", (g) => {
      oval(g, "#1d9c9c", 0, -0.01, 0.17, 0.18, Math.PI, 0);
      round(g, "#7fe0b5", -0.18, -0.045, 0.36, 0.06, 0.02);
      oval(g, "#f3ecf7", 0, -0.2, 0.045, 0.045);
    }],
    ["Crown", (g) => {
      poly(g, GOLD, [-0.16, 0.01], [-0.19, -0.17], [-0.09, -0.08], [0, -0.21], [0.09, -0.08], [0.19, -0.17], [0.16, 0.01]);
      for (const [x, c] of [[-0.09, "#e5383b"], [0, "#4fc3f7"], [0.09, "#e5383b"]]) oval(g, c, x, -0.03, 0.02, 0.02);
    }],
    ["Party hat", (g) => {
      poly(g, "#ff6fae", [-0.13, 0], [0, -0.33], [0.13, 0]);
      g.save();
      g.clip();
      g.strokeStyle = "#7de3ff";
      g.lineWidth = 0.03;
      g.beginPath();
      for (const y of [0, -0.1, -0.2]) { g.moveTo(-0.15, y); g.lineTo(0.15, y - 0.08); }
      g.stroke();
      g.restore();
      oval(g, GOLD, 0, -0.33, 0.04, 0.04);
    }],
    ["Chef hat", (g) => {
      oval(g, "#ffffff", -0.11, -0.17, 0.09, 0.08);
      oval(g, "#ffffff", 0.11, -0.17, 0.09, 0.08);
      oval(g, "#ffffff", 0, -0.21, 0.11, 0.1);
      poly(g, "#f3ecf7", [-0.15, 0.01], [-0.15, -0.15], [0.15, -0.15], [0.15, 0.01]);
    }],
    ["Viking helmet", (g) => {
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(s * 0.13, -0.05);
        g.quadraticCurveTo(s * 0.3, -0.06, s * 0.27, -0.25);
        g.quadraticCurveTo(s * 0.2, -0.14, s * 0.12, -0.12);
        g.closePath();
        g.fillStyle = "#fff0dc";
        g.fill();
        g.stroke();
      }
      oval(g, "#9aa0b0", 0, 0, 0.17, 0.17, Math.PI, 0);
      round(g, "#b9772a", -0.18, -0.03, 0.36, 0.045, 0.01);
      round(g, "#b9772a", -0.022, -0.17, 0.044, 0.15, 0);
    }],
    ["Pirate hat", (g) => {
      g.beginPath();
      g.moveTo(-0.29, 0.02);
      g.quadraticCurveTo(-0.23, -0.12, -0.12, -0.13);
      g.quadraticCurveTo(0, -0.3, 0.12, -0.13);
      g.quadraticCurveTo(0.23, -0.12, 0.29, 0.02);
      g.quadraticCurveTo(0, -0.05, -0.29, 0.02);
      g.fillStyle = "#1d1a26";
      g.fill();
      g.save();
      g.strokeStyle = GOLD;
      g.stroke();
      g.restore();
      oval(g, "#ffffff", 0, -0.13, 0.038, 0.035);
      g.save();
      g.strokeStyle = "#ffffff";
      g.lineWidth = 0.018;
      g.beginPath();
      for (const s of [-1, 1]) { g.moveTo(-0.06 * s, -0.085); g.lineTo(0.06 * s, -0.055); }
      g.stroke();
      g.restore();
    }],
    ["Sombrero", (g) => {
      oval(g, "#e0a03c", 0, 0, 0.37, 0.06);
      oval(g, "#c92a55", 0, -0.008, 0.29, 0.038);
      poly(g, "#e0a03c", [-0.13, -0.01], [-0.08, -0.22], [0.08, -0.22], [0.13, -0.01]);
      round(g, "#43a866", -0.12, -0.075, 0.24, 0.04, 0);
    }],
    ["Propeller cap", (g, t) => {
      oval(g, "#4a6cf0", 0, 0, 0.165, 0.16, Math.PI, 0);
      oval(g, "#ffcb72", 0, 0, 0.07, 0.16, Math.PI, 0);
      round(g, "#e5383b", -0.18, -0.02, 0.36, 0.035, 0.015);
      round(g, "#6b5c78", -0.01, -0.21, 0.02, 0.06, 0);
      const r = 0.05 + Math.abs(Math.cos(t * 9)) * 0.11;
      oval(g, "#43a866", -r / 2, -0.215, r / 2, 0.02);
      oval(g, "#e5383b", r / 2, -0.215, r / 2, 0.02);
    }],
    ["Traffic cone", (g) => {
      round(g, "#d8551c", -0.21, -0.015, 0.42, 0.04, 0.01);
      poly(g, "#ff7a2e", [-0.14, -0.015], [-0.035, -0.32], [0.035, -0.32], [0.14, -0.015]);
      poly(g, "#ffffff", [-0.108, -0.11], [-0.078, -0.195], [0.078, -0.195], [0.108, -0.11]);
    }],
    ["Halo", (g, t) => {
      g.save();
      g.translate(0, -0.2 + Math.sin(t * 2.4) * 0.012);
      for (const [width, colour] of [[0.06, "#fff3c450"], [0.03, "#ffe48a"]]) {
        g.beginPath();
        g.ellipse(0, 0, 0.17, 0.045, 0, 0, TURN);
        g.lineWidth = width;
        g.strokeStyle = colour;
        g.stroke();
      }
      g.restore();
      oval(g, "#5a3a24", 0, 0.005, 0.158, 0.11, Math.PI, 0); // just hair
    }],
    ["Cat ears", (g) => {
      oval(g, "#2b2736", 0, 0.005, 0.165, 0.13, Math.PI, 0);
      for (const s of [-1, 1]) {
        poly(g, "#2b2736", [s * 0.16, -0.03], [s * 0.15, -0.23], [s * 0.03, -0.11]);
        poly(g, "#ff6fae", [s * 0.135, -0.07], [s * 0.132, -0.175], [s * 0.068, -0.11]);
      }
    }]
  ];

  // ---------- A character ----------
  // x is the middle and y the ground under the feet. pose, all optional:
  // l, r: where the hands are, from the middle of the body in units; step: legs apart as they walk;
  // sad, talk, tash (a moustache), back (seen from behind), bob, lean (radians), seated (no legs), cheer (0 to 1: arms up)
  function draw(g, x, y, size, who, pose = {}, t = 0) {
    const [, colour] = COLOURS[who.colour] || COLOURS[0];
    const cheer = pose.cheer || 0;
    const step = pose.step || 0;
    g.save();
    g.translate(x, y);
    g.rotate(pose.lean || 0);
    g.scale(size, size);
    g.translate(0, -0.97 - (pose.bob || 0));
    g.lineCap = g.lineJoin = "round";
    if (!pose.seated) {
      for (const [s, kick] of [[-1, -step], [1, step]]) {
        g.beginPath();
        g.moveTo(s * 0.075, 0.6);
        g.lineTo(s * 0.09 + kick, 0.93);
        g.lineWidth = 0.125;
        g.strokeStyle = "#241a33";
        g.stroke();
        g.beginPath();
        g.ellipse(s * 0.105 + kick, 0.945, 0.08, 0.035, 0, 0, TURN);
        g.fillStyle = INK;
        g.fill();
      }
    }
    const up = (side) => [side * (0.25 + Math.sin(t * 11 + side) * 0.03), -0.16];
    const hand = (side, at) => { const [ax, ay] = at || [side * 0.25, 0.58], [bx, by] = up(side); return [ax + (bx - ax) * cheer, ay + (by - ay) * cheer]; };
    const arm = (side, at) => {
      const [hx, hy] = hand(side, at), sx = side * 0.16, sy = 0.31;
      const bend = Math.max(0, 0.36 - Math.hypot(hx - sx, hy - sy)) * 0.6 + 0.02;
      g.beginPath();
      g.moveTo(sx, sy);
      g.quadraticCurveTo((sx + hx) / 2 + side * bend, (sy + hy) / 2 + 0.02, hx, hy);
      for (const [width, paint] of [[0.125, INK], [0.095, colour]]) { g.lineWidth = width; g.strokeStyle = paint; g.stroke(); }
      g.beginPath();
      g.arc(hx, hy, 0.05, 0, TURN);
      g.fillStyle = SKIN;
      g.fill();
    };
    if (pose.back) { arm(-1, pose.l); arm(1, pose.r); }
    // Suit
    g.lineWidth = 0.022;
    g.strokeStyle = INK;
    g.beginPath();
    g.roundRect(-0.2, 0.22, 0.4, 0.43, [0.12, 0.12, 0.06, 0.06]);
    g.fillStyle = colour;
    g.fill();
    g.stroke();
    if (!pose.back) {
      g.beginPath();
      for (const p of [[-0.075, 0.225], [0.075, 0.225], [0, 0.45]]) g.lineTo(...p);
      g.closePath();
      g.fillStyle = who.colour === 13 ? "#1d1a26" : "#ffffff";
      g.fill();
      g.beginPath();
      for (const p of [[0, 0.24], [0.028, 0.29], [0, 0.42], [-0.028, 0.29]]) g.lineTo(...p);
      g.closePath();
      g.fillStyle = who.colour === 13 ? "#c92a55" : INK;
      g.fill();
    }
    g.fillStyle = "#00000024";
    g.beginPath();
    g.roundRect(0.09, 0.24, 0.1, 0.4, 0.05);
    g.fill();
    // Head
    const drop = pose.sad ? 0.03 : 0;
    g.save();
    g.translate(0, 0.085 + drop);
    if (pose.sad) g.rotate(0.12);
    g.lineWidth = 0.022;
    g.strokeStyle = INK;
    g.beginPath();
    g.arc(0, 0, 0.155, 0, TURN);
    g.fillStyle = pose.back ? "#5a3a24" : SKIN;
    g.fill();
    g.stroke();
    if (!pose.back) {
      g.fillStyle = INK; // sunglasses
      for (const s of [-1, 1]) { g.beginPath(); g.roundRect(s * 0.066 - 0.056, -0.045, 0.112, 0.068, 0.025); g.fill(); }
      g.fillRect(-0.15, -0.04, 0.3, 0.02);
      g.fillStyle = "#ffffff70";
      for (const s of [-1, 1]) g.fillRect(s * 0.066 - 0.035, -0.033, 0.03, 0.013);
      if (pose.tash) { g.beginPath(); g.roundRect(-0.036, 0.03, 0.072, 0.042, 0.01); g.fillStyle = "#1a0f0c"; g.fill(); g.fillStyle = INK; }
      g.beginPath();
      if (pose.talk) { g.ellipse(0, 0.09, 0.035, 0.012 + Math.abs(Math.sin(t * 13)) * 0.028, 0, 0, TURN); g.fillStyle = "#7a1433"; g.fill(); }
      else {
        if (pose.sad) g.arc(0, 0.125, 0.045, Math.PI * 1.15, Math.PI * 1.85);
        else g.arc(0, 0.055, 0.06, Math.PI * 0.15, Math.PI * 0.85);
        g.lineWidth = 0.02;
        g.stroke();
      }
    }
    g.translate(0, -0.075);
    g.lineWidth = 0.016;
    g.strokeStyle = INK;
    (HATS[who.hat] || HATS[0])[1](g, t);
    g.restore();
    if (!pose.back) { arm(-1, pose.l); arm(1, pose.r); }
    g.restore();
    // Where the hands ended up, for whatever they are holding
    const place = (side, at) => { const [hx, hy] = hand(side, at); return [x + hx * size, y + (hy - 0.97 - (pose.bob || 0)) * size]; };
    return { l: place(-1, pose.l), r: place(1, pose.r) };
  }
  // The host: a microphone in hand, up at the mouth while they talk. The other hand is free for pose.l.
  // pose.tash: the auctioneer's toothbrush moustache, like Chaplin's
  function host(g, x, y, size, who, pose = {}, t = 0) {
    const hands = draw(g, x, y, size, who, { r: pose.talk ? [0.15, 0.2] : [0.24, 0.3], ...pose }, t), [hx, hy] = hands.r;
    g.save();
    g.translate(hx, hy);
    g.rotate(pose.talk ? -0.75 : 0.25);
    g.scale(size, size);
    g.fillStyle = INK;
    g.beginPath(); g.roundRect(-0.02, -0.06, 0.04, 0.17, 0.015); g.fill();
    g.fillStyle = "#ffcb72";
    g.fillRect(-0.027, -0.07, 0.054, 0.018);
    g.beginPath(); g.arc(0, -0.1, 0.042, 0, TURN); g.fillStyle = "#cbbfd4"; g.fill();
    g.lineWidth = 0.014; g.strokeStyle = INK; g.stroke();
    g.restore();
    return hands;
  }
  // Only the head and hat, for windows and small places. y is the chin.
  function head(g, x, y, size, who, t = 0) {
    g.save();
    g.beginPath();
    g.rect(x - size * 0.45, y - size, size * 0.9, size);
    g.clip();
    draw(g, x, y + size * 0.73, size, who, { seated: true }, t);
    g.restore();
  }
  function name(g, text, x, y, size) {
    g.font = `700 ${size}px "Barlow Condensed", sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    g.lineJoin = "round";
    g.lineWidth = size * 0.24;
    g.strokeStyle = "#12061bd0";
    g.strokeText(text, x, y);
    g.fillStyle = "#fff0dc";
    g.fillText(text, x, y);
  }
  // Clears a canvas that fills its box, and gives back its size on the page
  function open(canvas) {
    const ratio = Math.min(devicePixelRatio, 2), w = canvas.clientWidth, h = canvas.clientHeight;
    const pw = Math.round(w * ratio) || 1, ph = Math.round(h * ratio) || 1;
    if (canvas.width !== pw || canvas.height !== ph) Object.assign(canvas, { width: pw, height: ph });
    const g = canvas.getContext("2d");
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, w, h);
    return { g, w, h };
  }
  // A still portrait
  function portrait(canvas, who, wide, tall) {
    canvas.width = wide * 2;
    canvas.height = tall * 2;
    canvas.style.width = `${wide}px`;
    canvas.style.height = `${tall}px`;
    const g = canvas.getContext("2d");
    g.scale(2, 2);
    draw(g, wide / 2, tall * 0.98, tall * 0.74, who, {}, 0.6);
    return canvas;
  }
  const hatIcon = (canvas, hat) => {
    canvas.width = canvas.height = 96;
    const g = canvas.getContext("2d");
    const [half, tall] = [[0.27, 0.23], [0.26, 0.34], [0.33, 0.26], [0.32, 0.2], [0.19, 0.27], [0.2, 0.23], [0.14, 0.38], [0.21, 0.33], [0.31, 0.27], [0.3, 0.25], [0.38, 0.29], [0.19, 0.27], [0.22, 0.36], [0.2, 0.28], [0.18, 0.25]][hat];
    const size = Math.min(45 / half, 84 / tall);
    g.translate(48, 48 + (tall / 2 - 0.03) * size);
    g.scale(size, size);
    g.lineJoin = "round";
    g.lineWidth = 0.016;
    g.strokeStyle = INK;
    HATS[hat][1](g, 0.6);
    return canvas;
  };
  return { COLOURS: COLOURS.map(([label, value]) => ({ label, value })), HATS: HATS.map(([label]) => label), draw, host, head, name, open, portrait, hatIcon };
})();
