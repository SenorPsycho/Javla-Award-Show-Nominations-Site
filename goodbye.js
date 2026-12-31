// The very end: everyone steps out of the theatre and leaves in their own way. Nobody shares a ride.
// Rides are drawn in units of one person's height: 0,0 is on the road, up is negative.
const goodbye = (() => {
  const { glow, sheet } = casino.tools;
  const { clamp, smooth, shape } = extraction.tools;
  const TURN = Math.PI * 2;
  const INK = "#12061b";

  const box = (g, x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); g.stroke(); };
  const poly = (g, fill, ...points) => { g.beginPath(); for (const p of points) g.lineTo(...p); g.closePath(); g.fillStyle = fill; g.fill(); g.stroke(); };
  const blob = (g, fill, ...curve) => { // M then quadratic pairs
    g.beginPath();
    g.moveTo(curve[0], curve[1]);
    for (let i = 2; i < curve.length; i += 4) g.quadraticCurveTo(curve[i], curve[i + 1], curve[i + 2], curve[i + 3]);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.stroke();
  };
  const disc = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, TURN); g.fillStyle = fill; g.fill(); g.stroke(); };
  const line = (g, width, colour, ...points) => { g.save(); g.lineWidth = width; g.strokeStyle = colour; g.beginPath(); for (const p of points) g.lineTo(...p); g.stroke(); g.restore(); };
  function wheel(g, x, r, roll, hub = "#cfc3d8") {
    disc(g, x, -r, r, INK);
    disc(g, x, -r, r * 0.55, hub);
    g.beginPath();
    for (let k = 0; k < 5; k++) { g.moveTo(x, -r); g.lineTo(x + Math.cos(roll + (k * TURN) / 5) * r * 0.5, -r + Math.sin(roll + (k * TURN) / 5) * r * 0.5); }
    g.stroke();
  }
  const flame = (g, x, y, len, t) => { // pointing left
    for (const [k, c] of [[1, "#ff6a2e"], [0.6, "#ffcb72"], [0.3, "#ffffff"]]) {
      const l = len * k * (0.85 + Math.sin(t * 50 + k * 9) * 0.15);
      g.beginPath();
      g.moveTo(x, y - len * 0.16 * k);
      g.quadraticCurveTo(x - l * 0.6, y - len * 0.2 * k, x - l, y);
      g.quadraticCurveTo(x - l * 0.6, y + len * 0.2 * k, x, y + len * 0.16 * k);
      g.fillStyle = c;
      g.fill();
    }
  };
  // A cow, about 1.3 people long, looking right
  function cow(g, t, walking) {
    g.save();
    g.lineJoin = g.lineCap = "round";
    g.lineWidth = 0.022;
    g.strokeStyle = INK;
    const swing = walking ? Math.sin(t * 9) * 0.1 : 0;
    for (const [x, s] of [[-0.4, 1], [-0.24, -1], [0.26, 1], [0.42, -1]]) {
      line(g, 0.13, INK, [x, -0.4], [x + swing * s, -0.03]);
      line(g, 0.09, "#fff8ef", [x, -0.4], [x + swing * s, -0.06]);
      line(g, 0.1, "#4a2a20", [x + swing * s, -0.04], [x + swing * s + 0.01, -0.03]);
    }
    line(g, 0.03, "#fff8ef", [-0.56, -0.74], [-0.66 + Math.sin(t * 5) * 0.03, -0.5]);
    disc(g, -0.66 + Math.sin(t * 5) * 0.03, -0.46, 0.04, "#2a1a14");
    box(g, -0.58, -0.84, 1.14, 0.52, 0.22, "#fff8ef");
    g.fillStyle = "#2a1a14";
    for (const [x, y, rx, ry] of [[-0.3, -0.68, 0.17, 0.12], [0.12, -0.56, 0.14, 0.13], [0.36, -0.74, 0.09, 0.07]]) { g.beginPath(); g.ellipse(x, y, rx, ry, 0.3, 0, TURN); g.fill(); }
    g.beginPath();
    g.ellipse(-0.16, -0.31, 0.1, 0.06, 0, 0, TURN);
    g.fillStyle = "#ff9dbb";
    g.fill();
    g.save();
    g.translate(0.66, -0.88);
    g.rotate(Math.sin(t * 3) * 0.05);
    for (const s of [-1, 1]) {
      blob(g, "#fff0dc", s * 0.08, -0.14, s * 0.2, -0.16, s * 0.17, -0.3, s * 0.1, -0.24, s * 0.03, -0.18);
      g.beginPath();
      g.ellipse(s * 0.22, -0.08, 0.09, 0.045, s * 0.3, 0, TURN);
      g.fillStyle = "#2a1a14";
      g.fill();
      g.stroke();
    }
    box(g, -0.14, -0.18, 0.28, 0.36, 0.12, "#fff8ef");
    box(g, -0.16, 0.06, 0.32, 0.18, 0.08, "#ffb3c8");
    g.fillStyle = INK;
    for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 0.07, -0.05, 0.026, 0, TURN); g.fill(); g.beginPath(); g.arc(s * 0.06, 0.14, 0.02, 0, TURN); g.fill(); }
    g.restore();
    g.restore();
  }

  // ---------- Vehicles ----------
  // seat: where the feet of whoever sits in it would be. behind is drawn before them, front after.
  // roll: how far the wheels have turned. go: 0 to 1 as it pulls away.
  const RIDES = [
    { says: "tears off on a motorbike", hum: "engine", seat: [-0.08, -0.12], pose: { l: [0.28, 0.41], r: [0.34, 0.36], lean: 0.1 },
      behind(g, roll) {
        wheel(g, -0.52, 0.25, roll); wheel(g, 0.56, 0.25, roll);
        line(g, 0.05, "#cfc3d8", [0.56, -0.25], [0.36, -0.72]);
        poly(g, "#c92a55", [-0.62, -0.5], [-0.1, -0.44], [0.3, -0.64], [0.42, -0.5], [0.2, -0.24], [-0.3, -0.2]);
        disc(g, 0.02, -0.28, 0.12, "#cfc3d8");
        line(g, 0.07, "#8d7f99", [0.02, -0.18], [-0.66, -0.16]);
      },
      front(g, roll, t, go) { line(g, 0.05, INK, [0.36, -0.72], [0.28, -0.76]); disc(g, 0.46, -0.62, 0.07, "#fff3c4"); if (go > 0) flame(g, -0.66, -0.16, 0.3, t); } },
    { says: "cruises home with the top down", hum: "engine", seat: [-0.12, 0.12], seated: true, pose: { l: [0.1, 0.42], r: [0.3, -0.05] },
      front(g, roll) {
        blob(g, "#f0337f", -1.05, -0.2, -1.1, -0.5, -0.8, -0.5, 0, -0.44, 0.35, -0.48, 0.95, -0.44, 1.08, -0.22, 0, -0.1, -1.05, -0.2);
        poly(g, "#bfe9ff90", [0.2, -0.48], [0.08, -0.74], [0.16, -0.74], [0.42, -0.47]);
        line(g, 0.03, "#ffcb72", [-1, -0.3], [1.02, -0.28]);
        disc(g, 1, -0.33, 0.05, "#fff3c4");
        wheel(g, -0.65, 0.2, roll); wheel(g, 0.65, 0.2, roll);
      } },
    { says: "calls the Batmobile", hum: "engine", seat: [-0.05, 0.14], seated: true, pose: { l: [0.09, 0.42], r: [-0.09, 0.42] },
      front(g, roll, t, go) {
        if (go > 0) flame(g, -1.3, -0.34, 0.75, t);
        poly(g, "#17141f", [-1.3, -0.2], [-1.34, -0.46], [-1.55, -0.92], [-1.16, -0.78], [-1.2, -0.62], [-0.82, -0.62], [-0.6, -0.5], [0.3, -0.52], [0.9, -0.42], [1.42, -0.24], [1.42, -0.14], [-1.3, -0.14]);
        poly(g, "#3a3450", [0.12, -0.52], [0.0, -0.74], [0.08, -0.74], [0.5, -0.48]);
        g.fillStyle = "#ffcb72"; // a bat on the door
        g.beginPath();
        for (const [x, y] of [[-0.3, -0.34], [-0.22, -0.4], [-0.1, -0.37], [-0.06, -0.41], [-0.02, -0.38], [0.02, -0.41], [0.06, -0.37], [0.18, -0.4], [0.26, -0.34], [0.12, -0.31], [-0.02, -0.24], [-0.16, -0.31]]) g.lineTo(x, y);
        g.fill();
        disc(g, 1.2, -0.27, 0.05, "#7de3ff");
        wheel(g, -0.86, 0.24, roll, "#ffcb72"); wheel(g, 0.84, 0.22, roll, "#ffcb72");
      } },
    { says: "kickflips into the night", hum: "whoosh", seat: [0, -0.15], hop: true, pose: { l: [-0.36, 0.26], r: [0.36, 0.2], step: 0.1, lean: 0.08 },
      behind(g, roll, t, go) {
        const jump = go * 9;
        g.save();
        g.translate(0, -Math.abs(Math.sin(jump)) * 0.16 * (1 - go) - 0.08);
        if (go > 0 && jump < Math.PI) g.scale(1, Math.cos(jump * 2)); // the kickflip
        g.translate(0, 0.08);
        line(g, 0.12, INK, [-0.46, -0.2], [-0.32, -0.13], [0.32, -0.13], [0.46, -0.2]);
        line(g, 0.07, "#ff8a3d", [-0.46, -0.2], [-0.32, -0.13], [0.32, -0.13], [0.46, -0.2]);
        for (const x of [-0.27, 0.27]) wheel(g, x, 0.06, roll, "#7dffb0");
        g.restore();
      } },
    { says: "leaves in a rocket-powered shopping cart", hum: "engine", seat: [-0.02, -0.16], seated: true, pose: { l: [-0.3, -0.1], r: [0.3, -0.12], talk: true },
      behind(g, roll, t, go) { box(g, -0.92, -0.5, 0.42, 0.2, 0.08, "#c92a55"); flame(g, -0.92, -0.4, go > 0 ? 0.95 : 0.25, t); },
      front(g, roll) {
        poly(g, "#cfc3d840", [-0.56, -0.82], [0.62, -0.72], [0.46, -0.3], [-0.42, -0.3]);
        g.save();
        g.strokeStyle = "#e9e0ef";
        g.lineWidth = 0.025;
        g.beginPath();
        for (let i = 0; i <= 6; i++) { const k = i / 6; g.moveTo(-0.56 + k * 1.18, -0.82 + k * 0.1); g.lineTo(-0.42 + k * 0.88, -0.3); }
        for (const k of [0, 0.33, 0.66, 1]) { g.moveTo(-0.56 + k * 0.14, -0.82 + k * 0.52); g.lineTo(0.62 - k * 0.16, -0.72 + k * 0.42); }
        g.moveTo(-0.42, -0.3); g.lineTo(-0.36, -0.16); g.lineTo(0.46, -0.16);
        g.moveTo(-0.56, -0.82); g.lineTo(-0.74, -0.9);
        g.stroke();
        g.restore();
        wheel(g, -0.32, 0.08, roll); wheel(g, 0.42, 0.08, roll);
      } },
    { says: "takes the tank, no questions asked", hum: "engine", seat: [-0.05, -0.36], seated: true, pose: { r: [0.38, 0.0], l: [-0.2, 0.5] },
      front(g, roll) {
        line(g, 0.15, INK, [0.2, -0.86], [1.15, -0.96]);
        line(g, 0.1, "#6d8a4a", [0.2, -0.86], [1.15, -0.96]);
        poly(g, "#5a7a3c", [-0.5, -0.66], [-0.4, -0.98], [0.3, -0.98], [0.46, -0.66]);
        poly(g, "#6d8a4a", [-1.02, -0.46], [-0.85, -0.68], [0.85, -0.68], [1.05, -0.46], [0.9, -0.3], [-0.9, -0.3]);
        box(g, -1.05, -0.42, 2.1, 0.42, 0.2, "#2a2433");
        for (let i = 0; i < 6; i++) wheel(g, -0.8 + i * 0.32, 0.13, roll, "#8d9a6a");
        g.fillStyle = "#6d8a4a";
        for (let i = 0; i < 14; i++) g.fillRect(-0.95 + (((i / 14) * 1.9 + roll * 0.13) % 1.9 + 1.9) % 1.9, -0.44, 0.05, 0.05);
      } },
    { says: "catches the last tuk-tuk", hum: "engine", seat: [-0.2, 0.12], seated: true, pose: { r: [0.36, 0.1], l: [-0.05, 0.45] },
      behind(g) { box(g, -0.64, -1.24, 1.12, 0.96, 0.05, "#3a2450"); },
      front(g, roll) {
        blob(g, "#43a866", -0.72, -0.2, -0.76, -0.56, -0.62, -0.56, 0, -0.5, 0.3, -0.56, 0.62, -0.62, 0.8, -0.24, 0.1, -0.12, -0.72, -0.2);
        blob(g, "#ffcb72", -0.74, -1.14, -0.72, -1.36, -0.4, -1.36, 0.1, -1.4, 0.4, -1.3, 0.56, -1.22, 0.56, -1.12, 0, -1.18, -0.74, -1.14);
        line(g, 0.05, "#ffcb72", [-0.66, -1.14], [-0.66, -0.55]);
        line(g, 0.05, "#ffcb72", [0.5, -1.14], [0.66, -0.5]);
        line(g, 0.04, "#ffcb72", [-0.7, -0.36], [0.74, -0.38]);
        disc(g, 0.72, -0.44, 0.06, "#fff3c4");
        wheel(g, -0.44, 0.17, roll); wheel(g, 0.58, 0.16, roll);
      } },
    { says: "rides the cow home", hum: "moo", seat: [-0.06, -0.42], pose: { r: [0.28, -0.16], l: [0.12, 0.44], step: 0.12 }, bob: 0.05,
      behind(g, roll, t, go) { cow(g, t, roll !== 0 || go > 0); } },

    // The rest never touch the road. path gives the way out: how far across and up, 0 to 1 and beyond.
    { says: "swings off between the buildings", hum: "whoosh", air(g, o, x, y, s, k, t) {
      const a = 1.15 - k * 2.3, len = s * 3.1, ax = x + s * 2.6 + k * s * 2, ay = y - s * 4.55; // a web from a roof we can't see
      const hx = ax - Math.sin(a) * len, hy = ay + Math.cos(a) * len;
      const px = k < 0.12 ? x + (hx - x) * (k / 0.12) : hx, py = k < 0.12 ? y - s * 1.24 + (hy - y + s * 1.24) * (k / 0.12) : hy;
      const lean = a * 0.4 * clamp(k / 0.12), far = Math.hypot(ax - px, ay - py);
      g.lineWidth = s * 0.02;
      g.strokeStyle = "#ffffff";
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px + ((ax - px) / far) * s * 12, py + ((ay - py) / far) * s * 12);
      g.stroke();
      cast.draw(g, px - Math.sin(lean) * s * 1.24, py + Math.cos(lean) * s * 1.24, s, o, { l: [-0.04, -0.27], r: [0.04, -0.27], step: 0.16, lean }, t);
    } },
    { says: "straps on a jetpack", hum: "engine", air(g, o, x, y, s, k, t) {
      const up = k ** 2 * s * 12.5, sway = Math.sin(k * 9) * s * 0.3, px = x + sway, py = y - up;
      g.save();
      g.translate(px, py - s * 0.42);
      g.scale(s, s);
      g.lineWidth = 0.02;
      g.strokeStyle = INK;
      for (const side of [-1, 1]) {
        g.save();
        g.translate(side * 0.24, 0.04);
        g.rotate(-Math.PI / 2);
        flame(g, 0, 0, 0.3 + k * 0.7, t + side);
        g.restore();
        box(g, side * 0.24 - 0.08, -0.32, 0.16, 0.38, 0.07, "#cfc3d8");
        poly(g, "#c92a55", [side * 0.24 - 0.08, -0.3], [side * 0.24, -0.44], [side * 0.24 + 0.08, -0.3]);
      }
      g.restore();
      cast.draw(g, px, py, s, o, { l: [-0.24, 0.5], r: [0.2, -0.16], step: 0.03 }, t);
    } },
    { says: "gets picked up by some old friends", hum: "power", air(g, o, x, y, s, k, t) {
      const hover = s * 3.1, come = smooth(clamp(k / 0.25)), gone = clamp((k - 0.72) / 0.28) ** 2;
      const ux = x + (1 - come) * s * 6 + gone * s * 9, uy = y - hover - (1 - come) * s * 2 - gone * s * 5, lift = smooth(clamp((k - 0.28) / 0.42));
      if (k > 0.22 && k < 0.74) shape(g, [[ux - s * 0.3, uy], [ux + s * 0.3, uy], [x + s * 0.8, y], [x - s * 0.8, y]], "#7dffb060");
      if (lift < 1) cast.draw(g, x, y - lift * (hover - s * 0.3), s * (1 - lift * 0.6), o, { l: [-0.34, 0.24], r: [0.34, 0.24], step: 0.12, lean: Math.sin(t * 3) * 0.25 * lift }, t);
      g.save();
      g.translate(ux, uy);
      g.scale(s, s);
      g.rotate(Math.sin(t * 4) * 0.05);
      g.lineWidth = 0.025;
      g.strokeStyle = INK;
      g.beginPath();
      g.arc(0, -0.05, 0.42, Math.PI, 0);
      g.fillStyle = "#bfe9ffc0";
      g.fill();
      g.stroke();
      disc(g, 0, -0.28, 0.13, "#7dffb0");
      for (const e of [-1, 1]) disc(g, e * 0.05, -0.29, 0.025, INK);
      g.beginPath();
      g.ellipse(0, 0, 1.05, 0.22, 0, 0, TURN);
      g.fillStyle = "#9a86b5";
      g.fill();
      g.stroke();
      for (let i = -3; i <= 3; i++) disc(g, i * 0.27, 0.05, 0.05, (i + Math.floor(t * 8)) % 2 ? "#ffcb72" : "#ff4f93");
      g.restore();
    } },
    { says: "floats away on balloons", waits: true, hum: "whoosh", air(g, o, x, y, s, k, t, come = 1) { // come: 0 to 1 while they are still walking out
      const px = x + Math.sin(k * 5) * s * 0.7 + k * s, py = y - k ** 1.8 * s * 13;
      const hand = [px + s * 0.1, py - s * 1.13 - (1 - come) ** 2 * s * 11];
      g.lineWidth = s * 0.012;
      [[-0.5, -0.9, "#e5383b"], [0, -1.25, "#ffcb72"], [0.5, -0.95, "#4fc3f7"], [-0.24, -0.6, "#7dffb0"], [0.28, -0.6, "#ff6fae"], [-0.3, -1.5, "#8e5cf0"], [0.34, -1.52, "#ff8a3d"]].forEach(([bx, by, c], i) => {
        const x2 = hand[0] + (bx + Math.sin(t * 2 + i) * 0.04) * s, y2 = hand[1] + by * s;
        g.strokeStyle = "#fff0dc";
        g.beginPath(); g.moveTo(...hand); g.lineTo(x2, y2 + s * 0.26); g.stroke();
        g.strokeStyle = INK;
        g.beginPath(); g.ellipse(x2, y2, s * 0.22, s * 0.27, 0, 0, TURN); g.fillStyle = c; g.fill(); g.stroke();
        g.beginPath(); g.ellipse(x2 - s * 0.08, y2 - s * 0.1, s * 0.04, s * 0.07, 0.5, 0, TURN); g.fillStyle = "#ffffff90"; g.fill();
      });
      if (come === 1) cast.draw(g, px, py, s, o, { r: [0.1, -0.16], l: [-0.3, 0.44], step: Math.sin(t * 4) * 0.08 }, t);
    } },
    { says: "glides off on a magic carpet", waits: true, hum: "whoosh", air(g, o, x, y, s, k, t, come = 1) {
      const px = x + k ** 2.2 * s * 11 - (1 - come) ** 2 * (x + s * 2), py = y - s * 0.02 - smooth(k * 1.6) * s * 1.5 - k ** 3 * s * 2;
      g.beginPath();
      for (let i = 0; i <= 16; i++) g.lineTo(px + (i / 16 - 0.5) * s * 1.9, py + Math.sin(t * 7 + i * 0.7) * s * 0.05);
      for (let i = 16; i >= 0; i--) g.lineTo(px + (i / 16 - 0.5) * s * 1.9, py + s * 0.12 + Math.sin(t * 7 + i * 0.7) * s * 0.05);
      g.closePath();
      g.fillStyle = "#7a2bb0";
      g.fill();
      g.lineWidth = s * 0.035;
      g.strokeStyle = "#ffcb72";
      g.stroke();
      if (come === 1) cast.draw(g, px, py + s * 0.02, s, o, { l: [0.09, 0.42], r: [-0.09, 0.42], lean: k * 0.15 }, t);
    } },
    { says: "is fired out of a cannon", waits: true, hum: "crash", at: 0.42, stand: -0.9, air(g, o, x, y, s, k, t, come = 1) {
      const boom = 0.42, inside = smooth(clamp((k - 0.1) / 0.2)), a = -0.9;
      const mx = x + Math.cos(a) * s * 1.1, my = y - s * 0.4 + Math.sin(a) * s * 1.1;
      if (come === 1 && k < 0.3) cast.draw(g, x - s * 0.9 + (mx - x + s * 0.9) * inside, y + (my - y + s * 0.5) * inside - Math.sin(inside * Math.PI) * s * 0.7, s * (1 - inside * 0.35), o, { cheer: inside, step: 0.1 }, t);
      if (k > boom) {
        const f = (k - boom) / (1 - boom), px = mx + f * s * 8, py = my - Math.sin(Math.min(1, f * 0.8) * Math.PI * 0.6) * s * 5.4;
        if (f < 0.35) for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(mx + Math.cos(i * 2.1) * s * f * 2.4, my + Math.sin(i * 2.1) * s * f * 2, s * (0.24 + f), 0, TURN); g.fillStyle = `rgba(255,240,220,${0.6 * (1 - f / 0.35)})`; g.fill(); }
        cast.draw(g, px, py + s * 0.5, s, o, { lean: 1.1 + f * 7, l: [-0.3, 0], r: [0.3, 0], talk: true, step: 0.12 }, t);
      }
      const off = come < 1 ? (1 - come) ** 2 : clamp((k - 0.74) / 0.26) ** 2, shift = off * (come < 1 ? g.canvas.width - x + s * 2 : -x - s * 2); // rolls in, and home again
      g.save();
      g.translate(x + shift, y - s * 0.4);
      g.scale(s, s);
      g.lineWidth = 0.025;
      g.strokeStyle = INK;
      g.save();
      g.rotate(a);
      g.translate(k > boom && k < boom + 0.08 ? -0.15 : 0, 0);
      box(g, -0.32, -0.27, 1.35, 0.54, 0.12, "#2b2736");
      box(g, 0.94, -0.31, 0.14, 0.62, 0.04, "#ffcb72");
      disc(g, -0.35, 0, 0.11, "#2b2736");
      g.restore();
      g.translate(0, 0.4);
      wheel(g, 0, 0.32, shift / (s * 0.32), "#b9772a");
      g.restore();
      if (k > 0.25 && k < boom) glow(g, x - s * 0.26, y - s * 0.12, s * (0.3 + Math.sin(t * 40) * 0.08), "#ffcb72", "ff");
    } },
    { says: "was never here", hum: "whoosh", air(g, o, x, y, s, k, t) {
      if (k < 0.33) cast.draw(g, x, y, s, o, k < 0.14 ? { l: [0.09, 0.42], r: [-0.09, 0.42] } : { r: [0.26, -0.1], l: [-0.1, 0.4] }, t);
      const f = clamp((k - 0.22) / 0.78), puff = Math.min(1, f * 7) * 0.7 + f * 0.6;
      if (f > 0) for (let i = 0; i < 22; i++) {
        const a = i * 2.4, r = s * Math.sqrt(i / 22) * 0.62 * puff;
        g.beginPath();
        g.arc(x + Math.cos(a) * r, y - s * (0.55 + f * 0.6) + Math.sin(a) * r, s * 0.3 * puff, 0, TURN);
        g.fillStyle = `rgba(${i % 3 ? "201,167,255" : "142,92,240"},${0.95 * (1 - f)})`;
        g.fill();
      }
    } }
  ];

  // ---------- The cutscene ----------
  const FIRST = 0.8, OUT = 1.1, BOARD = 0.75, AWAY = 1.9; // seconds: the first one out, then for each one: walk, get on, leave
  const every = (n) => (n > 9 ? 1.9 : 2.6); // between one leaving and the next
  const lasts = (n) => FIRST + every(n) * (n - 1) + OUT + BOARD + AWAY + 0.6;
  const rideOf = (since, i) => RIDES[(Math.floor(since / 1000) + i * 4) % RIDES.length]; // 4 mixes road and sky, and never repeats
  function play({ people, since, clock, going, done }) {
    const seconds = lasts(people.length), gap = every(people.length);
    let street, heard = Math.floor((clock() - FIRST - OUT - BOARD) / gap);
    interludes.film({
      clock, going, done, seconds, cuts: [0, seconds],
      paint(g, w, h, t) {
        street ||= sheet(w, h, limo.drawVenue);
        g.drawImage(street, 0, 0);
        g.fillStyle = "#33214a"; // light enough that black tyres show
        g.fillRect(0, h * 0.9, w, h);
        g.fillStyle = "#ffcb7280";
        for (let x = h * 0.05; x < w; x += h * 0.24) g.fillRect(x, h * 0.965, h * 0.12, h * 0.006);
        const size = Math.min(h * 0.17, w * 0.2), road = h * 0.945;
        let caption = null;
        people.map((p, i) => [p, i]).reverse().forEach(([p, i]) => {
          const s = t - FIRST - i * gap;
          if (s < 0) return;
          const ride = rideOf(since, i), x = w / 2 + [-0.12, 0.1, 0][i % 3] * w;
          const leave = clamp((s - OUT - BOARD) / AWAY);
          if (s > OUT * 0.6 && s < OUT + BOARD + AWAY * 0.75 && !caption) caption = [p, ride];
          if (leave >= 1) return;
          const out = smooth(clamp(s / OUT)), fy = h * 0.69 + (road - h * 0.69) * out, grow = size * (0.45 + 0.55 * out);
          const walker = (dx = 0) => cast.draw(g, w / 2 + (x + dx * size - w / 2) * out, fy, grow, p, { step: Math.sin(s * 13) * 0.11, bob: Math.abs(Math.sin(s * 13)) * 0.02 }, s);
          if (ride.air) {
            const k = clamp((s - OUT) / (BOARD + AWAY));
            g.lineJoin = g.lineCap = "round";
            if (s < OUT) {
              if (ride.waits) ride.air(g, p, x, road, size, 0, s, Math.min(0.999, s / OUT));
              walker(ride.stand);
            } else ride.air(g, p, x, road, size, k, s);
            return;
          }
          // Its ride pulls up, they jump on, and off it goes
          const pull = 1 - (1 - clamp((s - 0.15) / (OUT - 0.1))) ** 3;
          const vx = x - (1 - pull) * (x + size * 2.4) + leave ** 2.2 * (w - x + size * 2.4);
          const on = smooth(clamp((s - OUT) / (BOARD * 0.6)));
          const hopUp = ride.hop && leave > 0 ? Math.abs(Math.sin(leave * 9)) * 0.22 * (1 - leave) : 0;
          if (on === 0) walker();
          g.save();
          g.translate(vx, road);
          g.scale(size, size);
          g.rotate(leave > 0 && leave < 0.25 ? -Math.sin((leave / 0.25) * Math.PI) * 0.07 : 0);
          g.lineJoin = g.lineCap = "round";
          g.lineWidth = 0.022;
          g.strokeStyle = INK;
          const roll = vx / (size * 0.2) , moving = pull < 1 || leave > 0;
          ride.behind?.(g, moving || !ride.bob ? roll : 0, s, leave);
          if (on > 0) cast.draw(g, ride.seat[0] * on, ride.seat[1] * on - Math.sin(on * Math.PI) * 0.45 - hopUp - (ride.bob && leave ? Math.abs(Math.sin(s * 9)) * ride.bob : 0), 1, p, on < 1 ? { l: [-0.3, 0.2], r: [0.3, 0.2], step: 0.08, seated: ride.seated && on > 0.6 } : { ...ride.pose, seated: ride.seated }, s);
          ride.front?.(g, roll, s, leave);
          g.restore();
        });
        const now = Math.floor((t - FIRST - OUT - BOARD) / gap);
        if (now > heard && now >= 0 && now < people.length) {
          heard = now;
          const { hum } = rideOf(since, now);
          if (hum === "engine") sound.engine(1.1); else sound[hum]?.();
        }
        if (caption) {
          const [p, ride] = caption, whole = `${p.name} ${ride.says}`, most = w * 0.92;
          const fits = (text, want) => { g.font = `700 ${want}px "Barlow Condensed", sans-serif`; return Math.min(want, (want * most) / g.measureText(text).width); };
          const big = Math.min(h * 0.045, w * 0.068), one = fits(whole, big);
          if (one > big * 0.85) cast.name(g, whole, w / 2, h * 0.12, one);
          else { // a phone: the name above, the ride below
            cast.name(g, p.name, w / 2, h * 0.11, fits(p.name, big * 1.15));
            cast.name(g, ride.says, w / 2, h * 0.11 + big * 1.2, fits(ride.says, big));
          }
        }
      }
    });
  }
  return { play, lasts, cow, RIDES };
})();
