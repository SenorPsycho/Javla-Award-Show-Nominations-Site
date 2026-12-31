// The auction house, and the helicopter that lifts everyone out of the casino to get there.
// Lengths are fractions of the screen height, as in casino.js.
const extraction = (() => {
  const { linear, glow, seeded, sheet, fit, drawRoom, room } = casino.tools;
  const TURN = Math.PI * 2;
  const shape = (g, points, fill) => {
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  };
  const clamp = (t) => Math.min(1, Math.max(0, t));
  const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

  // ---------- Inside the auction house ----------
  function drawHall(g, w, h) {
    const FLOOR = 0.74, c = w / 2;
    const half = Math.min(w * 0.44, h * 0.56); // half the width of the stage
    g.fillStyle = linear(g, 0, 0, 0, h * FLOOR, ["#04161a", "#0c3336", "#14504a"]);
    g.fillRect(0, 0, w, h * FLOOR + 1);
    const damask = seeded(3);
    g.fillStyle = "#ffffff08"; // damask wallpaper
    for (let y = h * 0.1, row = 0; y < h * FLOOR; y += h * 0.05, row++) for (let x = c % (h * 0.07) - h * 0.07 + (row % 2) * h * 0.035; x < w; x += h * 0.07) {
      shape(g, [[x, y - h * 0.017], [x + h * 0.012, y], [x, y + h * 0.017], [x - h * 0.012, y]], damask() > 0.5 ? "#ffffff0a" : "#ffffff06");
    }
    // Paintings in heavy gold frames, each under its own lamp
    for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
      const x = c + side * (half + h * (0.24 + k * 0.42)), pw = h * (k % 2 ? 0.2 : 0.27), ph = h * (k % 2 ? 0.27 : 0.2), y = h * 0.37 - ph / 2;
      g.fillStyle = "#00000070";
      g.fillRect(x - pw / 2 + h * 0.008, y + h * 0.014, pw, ph);
      for (const [m, colours] of [[0, ["#fff1b8", "#b9772a", "#ffcb72", "#8a4d16"]], [0.009, ["#8a4d16", "#ffdf9f", "#a8651f"]]]) {
        g.fillStyle = linear(g, x - pw / 2, y, x + pw / 2, y + ph, colours);
        g.fillRect(x - pw / 2 + m * h, y + m * h, pw - m * h * 2, ph - m * h * 2);
      }
      const m = h * 0.02;
      g.save();
      g.beginPath();
      g.rect(x - pw / 2 + m, y + m, pw - m * 2, ph - m * 2);
      g.clip();
      g.fillStyle = linear(g, 0, y, 0, y + ph, [["#4a1f6d", "#f57a6c", "#ffb479"], ["#123a5c", "#4fa3a5", "#ffe0a3"]][(k + (side > 0)) % 2]);
      g.fillRect(x - pw / 2, y, pw, ph);
      g.fillStyle = "#ffe9bd";
      g.beginPath();
      g.arc(x + side * h * 0.03, y + ph * 0.55, h * 0.03, 0, TURN);
      g.fill();
      g.fillStyle = "#1c0d31";
      g.fillRect(x - pw / 2, y + ph * 0.72, pw, ph);
      g.lineWidth = h * 0.005;
      g.strokeStyle = "#1c0d31";
      g.beginPath(); // a palm
      g.moveTo(x - side * h * 0.04, y + ph * 0.75);
      g.quadraticCurveTo(x - side * h * 0.045, y + ph * 0.5, x - side * h * 0.03, y + ph * 0.36);
      for (const [dx, dy] of [[-0.035, 0.01], [-0.025, -0.022], [0.012, -0.028], [0.035, -0.005], [0.03, 0.02]]) {
        g.moveTo(x - side * h * 0.03, y + ph * 0.36);
        g.quadraticCurveTo(x - side * h * 0.03 + dx * h * 0.6, y + ph * 0.36 + dy * h - h * 0.012, x - side * h * 0.03 + dx * h, y + ph * 0.36 + dy * h + h * 0.012);
      }
      g.stroke();
      g.restore();
      g.fillStyle = "#ffcb72";
      g.fillRect(x - h * 0.035, y - h * 0.022, h * 0.07, h * 0.008);
      glow(g, x, y + h * 0.02, h * 0.2, "#ffdca0", "60");
    }
    // Wainscot and cornice
    g.fillStyle = linear(g, 0, h * (FLOOR - 0.15), 0, h * FLOOR, ["#4b2616", "#2a140d"]);
    g.fillRect(0, h * (FLOOR - 0.15), w, h * 0.15);
    for (let x = c % (h * 0.16) - h * 0.16; x < w; x += h * 0.16) {
      g.strokeStyle = "#8a5530";
      g.lineWidth = h * 0.002;
      g.strokeRect(x + h * 0.012, h * (FLOOR - 0.125), h * 0.136, h * 0.1);
    }
    g.fillStyle = linear(g, 0, 0, 0, h * 0.1, ["#1d0f12", "#5a2f1c"]);
    g.fillRect(0, 0, w, h * 0.1);
    g.fillStyle = "#d99a4e";
    for (const y of [0.1, FLOOR - 0.153]) g.fillRect(0, h * y, w, h * 0.004);
    for (let x = c % (h * 0.03); x < w; x += h * 0.03) g.fillRect(x, h * 0.083, h * 0.015, h * 0.012);

    // Marble floor, with the lights shining in it
    g.fillStyle = linear(g, 0, h * FLOOR, 0, h, ["#3a2230", "#120a14"]);
    g.fillRect(0, h * FLOOR, w, h);
    const reach = Math.ceil((w / h) * 9);
    for (let row = 0; row < 5; row++) for (let i = -reach; i <= reach; i++) {
      if ((i + row) % 2) continue;
      const near = (r) => [h * (FLOOR + 0.26 * (r / 5) ** 1.5), 0.07 + 0.15 * (r / 5) ** 1.5];
      const [y0, s0] = near(row), [y1, s1] = near(row + 1);
      shape(g, [[c + i * h * s0, y0], [c + (i + 1) * h * s0, y0], [c + (i + 1) * h * s1, y1], [c + i * h * s1, y1]], "#ffe9d012");
    }

    // The stage: velvet, a gold arch and its two columns
    g.fillStyle = linear(g, 0, h * 0.1, 0, h * FLOOR, ["#2c0410", "#6d0f2a", "#4a0a1d"]);
    g.fillRect(c - half, h * 0.1, half * 2, h * (FLOOR - 0.1));
    const folds = 26;
    for (let i = 0; i < folds; i++) {
      const x = c - half + (i / folds) * half * 2, fw = (half * 2) / folds;
      g.fillStyle = linear(g, x, 0, x + fw, 0, ["#00000050", "#ff8fa31c", "#00000050"]);
      g.fillRect(x, h * 0.1, fw + 1, h * (FLOOR - 0.1));
    }
    for (const side of [-1, 1]) { // tied-back drapes
      const x = c + side * half, wide = half * 0.4;
      g.beginPath();
      g.moveTo(x, h * 0.1);
      g.lineTo(x - side * wide, h * 0.1);
      g.quadraticCurveTo(x - side * wide * 0.85, h * 0.36, x - side * wide * 0.16, h * 0.47);
      g.quadraticCurveTo(x - side * wide * 0.5, h * 0.62, x - side * wide * 0.42, h * FLOOR);
      g.lineTo(x, h * FLOOR);
      g.closePath();
      g.fillStyle = linear(g, x, 0, x - side * wide, 0, ["#7a0f2d", "#d8315f", "#8c1537", "#c92a55", "#5a0a20"]);
      g.fill();
      g.lineWidth = h * 0.005;
      g.strokeStyle = "#ffcb72";
      g.stroke();
      g.fillStyle = "#ffcb72";
      g.beginPath();
      g.ellipse(x - side * wide * 0.12, h * 0.47, wide * 0.17, h * 0.011, 0, 0, TURN);
      g.fill();
    }
    const swags = 5;
    for (let i = 0; i < swags; i++) {
      const x = c - half + (i / swags) * half * 2, sw = (half * 2) / swags;
      g.beginPath();
      g.moveTo(x, h * 0.1);
      g.quadraticCurveTo(x + sw / 2, h * 0.27, x + sw, h * 0.1);
      g.closePath();
      g.fillStyle = linear(g, 0, h * 0.1, 0, h * 0.19, ["#8c1537", "#e0466f"]);
      g.fill();
      g.lineWidth = h * 0.008;
      g.strokeStyle = "#ffcb72";
      g.stroke();
    }
    for (const side of [-1, 1]) {
      const x = c + side * (half + h * 0.022), r = h * 0.024;
      g.fillStyle = linear(g, x - r, 0, x + r, 0, ["#8a4d16", "#fff1b8", "#d99a4e", "#7a4212"]);
      g.fillRect(x - r, h * 0.13, r * 2, h * (FLOOR - 0.13));
      g.fillRect(x - r * 1.5, h * 0.1, r * 3, h * 0.034);
      g.fillRect(x - r * 1.5, h * (FLOOR - 0.03), r * 3, h * 0.034);
      g.strokeStyle = "#7a421270";
      g.lineWidth = h * 0.002;
      for (const o of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(x + r * o, h * 0.14); g.lineTo(x + r * o, h * (FLOOR - 0.035)); g.stroke(); }
    }
    shape(g, [[c - half * 1.08, h * FLOOR], [c + half * 1.08, h * FLOOR], [c + half * 1.16, h * (FLOOR + 0.035)], [c - half * 1.16, h * (FLOOR + 0.035)]], linear(g, 0, h * FLOOR, 0, h * (FLOOR + 0.035), ["#a8693c", "#7c4a2b"]));
    g.fillStyle = "#4b2616";
    g.fillRect(c - half * 1.16, h * (FLOOR + 0.035), half * 2.32, h * 0.035);
    g.fillStyle = "#ffcb72";
    g.fillRect(c - half * 1.16, h * (FLOOR + 0.035), half * 2.32, h * 0.003);

    // Chandelier
    for (const x of w > h ? [c - half - h * 0.42, c + half + h * 0.42] : []) {
      g.strokeStyle = "#d99a4e";
      g.lineWidth = h * 0.004;
      g.beginPath();
      g.moveTo(x, h * 0.095);
      g.lineTo(x, h * 0.15);
      for (const arm of [-0.075, -0.04, 0.04, 0.075]) { g.moveTo(x, h * 0.2); g.quadraticCurveTo(x + arm * h * 0.6, h * 0.225, x + arm * h, h * 0.18); }
      g.stroke();
      for (const arm of [-0.075, -0.04, 0, 0.04, 0.075]) {
        g.fillStyle = "#fff8ea";
        g.fillRect(x + arm * h - h * 0.003, h * 0.162, h * 0.006, h * 0.02);
        glow(g, x + arm * h, h * 0.158, h * 0.045, "#ffe0a3", "e0");
      }
      glow(g, x, h * 0.17, h * 0.3, "#ffcb72", "40");
    }
    const f = g.createRadialGradient(c, h * 0.45, h * 0.35, c, h * 0.5, Math.hypot(w, h) * 0.6);
    f.addColorStop(0, "#05030a00");
    f.addColorStop(1, "#05030ad8");
    g.fillStyle = f;
    g.fillRect(0, 0, w, h);
  }

  // ---------- Outside ----------
  function drawSky(g, w, h) {
    g.fillStyle = linear(g, 0, 0, 0, h, ["#120a2c", "#2f1656", "#7a2c78", "#d85a7e", "#ff9d72"]);
    g.fillRect(0, 0, w, h);
    const rand = seeded(11);
    g.fillStyle = "#fff0dc";
    for (let i = 0; i < 90; i++) {
      g.globalAlpha = 0.2 + rand() * 0.6;
      g.fillRect(rand() * w, rand() * h * 0.45, h * 0.0025, h * 0.0025);
    }
    g.globalAlpha = 1;
    glow(g, w * 0.72, h * 0.72, h * 0.5, "#ffd08a", "90");
    g.beginPath();
    g.arc(w * 0.72, h * 0.72, h * 0.12, 0, TURN);
    g.fillStyle = "#ffe0a8";
    g.fill();
  }
  // A strip of towers that repeats as it scrolls past
  const towers = (seed, low, high, colour, windows) => (g, w, h) => {
    const rand = seeded(seed);
    for (let x = 0; x < w - 1;) {
      const bw = Math.min(w - x, h * (0.1 + rand() * 0.13));
      const bh = h * (low + rand() * (high - low));
      g.fillStyle = colour;
      g.fillRect(x, h - bh, bw - h * 0.008, bh);
      if (rand() > 0.6) g.fillRect(x + bw * 0.45, h - bh - h * 0.06, h * 0.005, h * 0.06);
      g.fillStyle = windows;
      const step = h * 0.028;
      for (let y = h - bh + step; y < h - step; y += step) for (let k = x + step * 0.6; k < x + bw - step; k += step * 0.8) if (rand() > 0.55) g.fillRect(k, y, step * 0.35, step * 0.45);
      x += bw;
    }
  };
  const DOOR = { y: 0.655, w: 0.17, h: 0.25 }; // where the way in is, and its size
  function drawHouse(g, w, h) {
    g.fillStyle = linear(g, 0, 0, 0, h * 0.8, ["#0e0a26", "#27164d", "#5e2a6b"]);
    g.fillRect(0, 0, w, h);
    const c = w / 2, half = Math.min(w * 0.47, h * 0.62);
    g.fillStyle = linear(g, 0, h * 0.8, 0, h, ["#2b2440", "#130d20"]);
    g.fillRect(0, h * 0.8, w, h);
    g.fillStyle = linear(g, 0, h * 0.3, 0, h * 0.78, ["#8f8aa8", "#d9cdb8"]);
    g.fillRect(c - half, h * 0.42, half * 2, h * 0.36);
    shape(g, [[c - half * 1.06, h * 0.33], [c, h * 0.17], [c + half * 1.06, h * 0.33]], "#c9bfb4");
    shape(g, [[c - half * 0.82, h * 0.318], [c, h * 0.2], [c + half * 0.82, h * 0.318]], "#8d84a0");
    g.save(); // a gold gavel on the gable
    g.translate(c, h * 0.272);
    g.rotate(-0.6);
    g.fillStyle = "#ffcb72";
    g.fillRect(-h * 0.045, -h * 0.022, h * 0.04, h * 0.044);
    g.fillRect(-h * 0.006, -h * 0.006, h * 0.06, h * 0.012);
    g.restore();
    g.fillStyle = "#e9dfd0";
    g.fillRect(c - half * 1.06, h * 0.33, half * 2.12, h * 0.085);
    g.font = `${Math.min(h * 0.058, half * 0.2)}px Anton, Impact, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#6d0f2a";
    g.fillText("AUCTION HOUSE", c, h * 0.376);
    for (let i = 0; i < 6; i++) { // columns, leaving the middle open
      const x = c + (i < 3 ? -1 : 1) * half * [0.93, 0.66, 0.39][i % 3];
      const r = Math.min(h * 0.026, half * 0.06);
      glow(g, x, h * 0.76, h * 0.13, "#ffcb72", "70");
      g.fillStyle = linear(g, x - r, 0, x + r, 0, ["#a9a0b4", "#fff8ea", "#8f879e"]);
      g.fillRect(x - r, h * 0.425, r * 2, h * 0.35);
      g.fillStyle = "#fff8ea";
      g.fillRect(x - r * 1.35, h * 0.415, r * 2.7, h * 0.016);
      g.fillRect(x - r * 1.35, h * 0.765, r * 2.7, h * 0.016);
    }
    const dw = h * DOOR.w, dh = h * DOOR.h;
    g.fillStyle = "#ffcb72";
    g.fillRect(c - dw * 0.58, h * DOOR.y - dh * 0.55, dw * 1.16, dh * 1.05);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? "#b9aebb" : "#d9cfd0";
      g.fillRect(c - half * (1.06 + i * 0.05), h * (0.78 + i * 0.018), half * (2.12 + i * 0.1), h * 0.018);
    }
    g.fillStyle = "#a01c40"; // red carpet
    shape(g, [[c - dw * 0.5, h * 0.78], [c + dw * 0.5, h * 0.78], [c + dw * 1.1, h], [c - dw * 1.1, h]], "#a01c40");
  }

  // Seen from the side, nose to the right. About 200 units long; the rope hangs from 0,0.
  function drawChopper(g, x, y, size, tilt, t) {
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    g.scale(size / 200, size / 200);
    g.lineCap = "round";
    shape(g, [[-22, -50], [-128, -44], [-128, -36], [-22, -18]], "#b51f63"); // tail
    shape(g, [[-134, -70], [-120, -70], [-108, -38], [-128, -36]], "#ff4f93");
    g.fillStyle = "#fff0dc50";
    g.beginPath();
    g.arc(-126, -52, 16, 0, TURN);
    g.fill();
    g.strokeStyle = "#fff0dc";
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(-126 - Math.cos(t * 41) * 16, -52 - Math.sin(t * 41) * 16);
    g.lineTo(-126 + Math.cos(t * 41) * 16, -52 + Math.sin(t * 41) * 16);
    g.stroke();
    g.fillStyle = linear(g, 0, -62, 0, 2, ["#ff7fb0", "#f0337f", "#8c1259"]);
    g.beginPath();
    g.moveTo(-40, -30);
    g.bezierCurveTo(-40, -66, 0, -66, 24, -62);
    g.bezierCurveTo(56, -56, 72, -30, 70, -16);
    g.bezierCurveTo(68, 0, 30, 2, 0, 2);
    g.bezierCurveTo(-28, 2, -40, -10, -40, -30);
    g.fill();
    g.fillStyle = linear(g, 26, -58, 70, -16, ["#bff3ff", "#3a6f9a", "#1b2a4a"]);
    g.beginPath();
    g.moveTo(28, -56);
    g.bezierCurveTo(54, -50, 66, -32, 66, -20);
    g.lineTo(32, -22);
    g.closePath();
    g.fill();
    g.fillStyle = "#1d0b2e"; // open door
    g.beginPath();
    g.roundRect(-20, -46, 40, 42, 5);
    g.fill();
    g.fillStyle = "#ffcb72";
    g.font = "15px Anton, Impact, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("J\u00c4VLA", -70, -38);
    g.strokeStyle = "#12061b"; // skids
    g.lineWidth = 4;
    for (const [x0, y0, x1, y1] of [[-22, 0, -28, 14], [26, 0, 32, 14], [-44, 14, 50, 14]]) {
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    }
    g.fillStyle = "#12061b";
    g.fillRect(-4, -78, 8, 18);
    g.fillStyle = "#fff0dc2e"; // rotor
    g.beginPath();
    g.ellipse(0, -78, 120, 9, 0, 0, TURN);
    g.fill();
    g.strokeStyle = "#fff0dcd0";
    g.lineWidth = 3;
    const reach = Math.cos(t * 23) * 120;
    g.beginPath();
    g.moveTo(-reach, -78 - Math.sin(t * 23) * 6);
    g.lineTo(reach, -78 + Math.sin(t * 23) * 6);
    g.stroke();
    g.restore();
    if (Math.sin(t * 9) > 0) glow(g, x + size * 0.1, y - size * 0.02, size * 0.07, "#ff3b30", "c0");
  }

  // One guest, standing on y or hanging by the hands from it
  function drawGuest(g, x, y, size, colour, hanging, kick) {
    g.save();
    g.translate(x, hanging ? y + size * 0.34 : y - size);
    g.lineCap = "round";
    g.strokeStyle = "#12061b";
    g.lineWidth = size * 0.13;
    const limb = (...points) => { g.beginPath(); for (const [px, py] of points) g.lineTo(px * size, py * size); g.stroke(); };
    limb([-0.07, 0.6], [-0.1 - kick, 0.97]);
    limb([0.07, 0.6], [0.1 - kick * 0.6, 0.97]);
    g.strokeStyle = colour;
    g.lineWidth = size * 0.1;
    if (hanging) { limb([-0.13, 0.28], [-0.03, -0.3]); limb([0.13, 0.28], [0.03, -0.3]); }
    else { limb([-0.15, 0.28], [-0.2, 0.56]); limb([0.15, 0.28], [0.2, 0.56]); }
    g.fillStyle = colour;
    g.beginPath();
    g.roundRect(-0.17 * size, 0.2 * size, 0.34 * size, 0.42 * size, 0.09 * size);
    g.fill();
    g.fillStyle = "#e8b48f";
    g.beginPath();
    g.arc(0, 0.09 * size, 0.12 * size, 0, TURN);
    g.fill();
    g.fillStyle = "#12061b"; // sunglasses
    g.fillRect(-0.11 * size, 0.05 * size, 0.22 * size, 0.05 * size);
    g.restore();
  }
  // Where guest i of count holds on: how far down the rope, and on which side of it
  const place = (i, count) => {
    const perRow = count > 6 ? 2 : 1;
    return { share: 0.16 + (0.76 * (Math.floor(i / perRow) + 0.5)) / Math.ceil(count / perRow), side: perRow === 1 ? 0 : i % 2 ? 1 : -1 };
  };
  // The rope from x, y with everyone on it, swung to one side
  function drawRope(g, x, y, length, swing, people, size, t, names) {
    const at = (share) => [x + Math.sin(swing * share) * length * share, y + Math.cos(swing * share) * length * share];
    g.beginPath();
    g.moveTo(x, y);
    for (let i = 1; i <= 12; i++) g.lineTo(...at(i / 12));
    g.lineWidth = Math.max(1.5, size * 0.07);
    g.strokeStyle = "#e8d3a4";
    g.stroke();
    people.forEach((p, i) => {
      const { share, side } = place(i, people.length);
      const [px, py] = at(share);
      drawGuest(g, px + side * size * 0.3, py, size, p.colour, true, Math.sin(t * 7 + i * 1.9) * 0.1);
      if (!names) return;
      const left = side ? side < 0 : i % 2 === 1;
      g.font = `700 ${Math.max(size * 0.42, names)}px "Barlow Condensed", sans-serif`;
      g.textAlign = left ? "right" : "left";
      g.textBaseline = "middle";
      g.lineWidth = size * 0.12;
      g.lineJoin = "round";
      g.strokeStyle = "#12061bd0";
      const nx = px + side * size * 0.3 + (left ? -1 : 1) * size * 0.32;
      g.strokeText(p.name, nx, py + size * 0.62);
      g.fillStyle = "#fff0dc";
      g.fillText(p.name, nx, py + size * 0.62);
    });
  }

  // ---------- The cutscene ----------
  const BLAST = 0.5, FLY = 3, LAND = 6.4, DROP = 7.7, IN = 8.3, END = 9.2; // seconds
  // clock() gives the seconds since it began, so everyone sees the same moment;
  // going() turns false if the show moves on early. done() is called as the room fills the screen.
  function play({ people, clock, going, done }) {
    const canvas = document.getElementById("crash");
    const g = fit(canvas);
    const w = canvas.width, h = canvas.height, c = w / 2;
    const inside = sheet(w, h, drawRoom), hall = sheet(w, h, drawHall);
    const sky = sheet(w, h, drawSky), house = sheet(w, h, drawHouse);
    const far = sheet(h * 2.4, h, towers(5, 0.2, 0.4, "#3b1a5c", "#ffb35c50"));
    const near = sheet(h * 2.4, h, towers(29, 0.06, 0.26, "#1c0d31", "#ffcb7290"));
    const rand = seeded(53);
    const hole = Array.from({ length: 22 }, (_, i) => {
      const a = (i / 22) * TURN, r = (i % 2 ? 1 : 0.84) * (0.92 + rand() * 0.16);
      return [Math.cos(a) * r * h * 0.27, Math.sin(a) * r * h * 0.075];
    });
    const rubble = Array.from({ length: 60 }, () => ({ x: (rand() - 0.5) * h * 0.5, vx: (rand() - 0.5) * h * 0.5, vy: rand() * h * 0.2, size: h * (0.007 + rand() * 0.024), spin: (rand() - 0.5) * 12, colour: ["#3d1446", "#54246f", "#d99a4e"][Math.floor(rand() * 3)] }));
    const guest = h * (people.length > 6 ? 0.062 : 0.08); // how tall everyone is
    const ropeFull = h * (people.length > 6 ? 0.56 : 0.5);
    // Someone between the ground and their place on a still rope hanging at c. up: 0 on the ground, 1 on the rope
    function leap(p, i, groundX, groundY, ropeTop, up, t) {
      const { share, side } = place(i, people.length);
      const holdX = c + side * guest * 0.3, holdY = ropeTop + ropeFull * share + guest * 1.34; // where the feet end up
      const y = groundY + (holdY - groundY) * up - Math.sin(up * Math.PI) * h * 0.03;
      const holding = up > 0.6;
      drawGuest(g, groundX + (holdX - groundX) * up, holding ? y - guest * 1.34 : y, guest, p.colour, holding, Math.sin(t * 16 + i) * 0.12);
    }
    const tile = (strip, shift, y) => {
      const x0 = -(((shift % strip.width) + strip.width) % strip.width);
      for (let x = x0; x < w; x += strip.width) g.drawImage(strip, Math.round(x), y);
    };

    function casinoShot(t) {
      const since = t - BLAST;
      const shake = since > 0 ? Math.exp(-since * 4) * h * 0.025 : Math.sin(t * 60) * h * 0.0015;
      g.translate(Math.sin(t * 83) * shake, Math.cos(t * 71) * shake);
      g.drawImage(inside, 0, 0);
      const top = h * 0.06;
      if (since > 0) {
        shape(g, [[c - h * 0.22, top], [c + h * 0.22, top], [c + h * 0.42, h], [c - h * 0.42, h]], linear(g, 0, top, 0, h, ["#e8f4ff80", "#e8f4ff18"]));
        shape(g, hole.map(([x, y]) => [c + x, top + y]), "#1d1140");
        g.lineWidth = h * 0.006;
        g.strokeStyle = "#ffb35c";
        g.stroke();
      }
      // Everyone runs to the rope, grabs it, and goes up with it.
      const reach = h * 0.9 * smooth((since - 0.25) / 0.45);
      const up = Math.max(0, since - 1.35) ** 2 * h * 1.35;
      const grab = smooth((since - 0.75) / 0.4);
      const ropeTop = h * 0.32 - up;
      if (since > 0.2) {
        if (grab >= 1) {
          g.beginPath();
          g.moveTo(c, 0);
          g.lineTo(c, ropeTop + 1);
          g.lineWidth = Math.max(1.5, guest * 0.07);
          g.strokeStyle = "#e8d3a4";
          g.stroke();
          drawRope(g, c, ropeTop, ropeFull, Math.sin(t * 3) * 0.05, people, guest, t, 0);
        } else {
          g.beginPath();
          g.moveTo(c, 0);
          g.lineTo(c, reach);
          g.lineWidth = Math.max(1.5, guest * 0.07);
          g.strokeStyle = "#e8d3a4";
          g.stroke();
        }
      }
      if (grab < 1) people.forEach((p, i) => {
        const gap = Math.min(guest * 0.9, (w * 0.9) / people.length);
        const x = c + (i - (people.length - 1) / 2) * gap;
        leap(p, i, x, h * 0.9, ropeTop, grab, since > 0 ? t : 0);
      });
      if (since > 0) {
        for (const b of rubble) {
          const y = top + b.vy * since + h * 1.2 * since * since;
          if (y > h * 1.1) continue;
          g.save();
          g.translate(c + b.x + b.vx * since, y);
          g.rotate(b.spin * since);
          g.fillStyle = b.colour;
          g.fillRect(-b.size, -b.size * 0.6, b.size * 2, b.size * 1.2);
          g.restore();
        }
        g.globalAlpha = 0.5 * Math.max(0, 1 - since / 1.1);
        for (let i = 0; i < 7; i++) { const r = h * (0.3 + since * 0.3); g.drawImage(puff, c + (i - 3) * h * 0.13 - r / 2, top - r * 0.4 + since * h * 0.12, r, r); }
        g.globalAlpha = 1;
      }
    }
    function flightShot(t) {
      const s = t - FLY, share = s / (LAND - FLY);
      g.drawImage(sky, 0, 0);
      tile(far, s * h * 0.12, -h * 0.02);
      tile(near, s * h * 0.36, 0);
      // The casino falls away behind, roof still smoking
      const bx = c - h * 0.34 - s * h * 0.62;
      if (bx > -h) {
        g.fillStyle = "#32134c";
        g.fillRect(bx - h * 0.3, h * 0.74, h * 0.72, h * 0.3);
        g.strokeStyle = "#ff8fbb";
        g.lineWidth = h * 0.005;
        g.strokeRect(bx - h * 0.3, h * 0.74, h * 0.72, h * 0.3);
        g.font = `${h * 0.13}px Anton, Impact, sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = "#ffcb72";
        g.fillText("CASINO", bx + h * 0.06, h * 0.87);
        g.globalAlpha = 0.5;
        for (let i = 0; i < 6; i++) { const a = (s * 0.7 + i / 6) % 1, r = h * (0.08 + a * 0.2); g.drawImage(puff, bx + h * 0.05 + a * h * 0.05 - r / 2, h * (0.72 - a * 0.3) - r / 2, r, r); }
        g.globalAlpha = 1;
      }
      for (const [at, speed, colour] of [[0.2, 1.3, "#ff5a6e"], [0.62, 1.7, "#6fa8ff"]]) { // the cops, too late
        const a = -Math.PI / 2 + Math.sin(s * speed + at * 9) * 0.5, x = w * at, y = h * 1.02, len = h * 1.1;
        const beam = g.createRadialGradient(x, y, 0, x, y, len);
        beam.addColorStop(0, colour + "90");
        beam.addColorStop(1, colour + "00");
        shape(g, [[x, y], [x + Math.cos(a - 0.07) * len, y + Math.sin(a - 0.07) * len], [x + Math.cos(a + 0.07) * len, y + Math.sin(a + 0.07) * len]], beam);
      }
      const size = Math.min(h * 0.42, w * 0.62);
      const x = w * ((w < h ? 0.54 : 0.4) + (w < h ? 0.06 : 0.16) * smooth(share)) + (share > 0.8 ? ((share - 0.8) * 5) ** 2 * w * 0.75 : 0);
      const y = h * (0.34 - 0.08 * smooth(share * 1.6)) + Math.sin(s * 2.6) * h * 0.012;
      drawRope(g, x, y - size * 0.02, ropeFull, (w < h ? -0.14 : -0.32) + Math.sin(s * 2.2) * (w < h ? 0.05 : 0.12), people, guest, t, h * 0.026);
      drawChopper(g, x, y, size, 0.13 + Math.sin(s * 2.6) * 0.02, t);
    }
    function houseShot(t) {
      const s = t - LAND;
      const z = clamp((t - DROP) / (END - DROP)) ** 1.6;
      const dw = h * DOOR.w, dh = h * DOOR.h, cy = h * DOOR.y;
      const k = Math.exp(z * Math.log(Math.max(w / dw, h / dh) * 1.12));
      const dy = z * (h / 2 - cy);
      g.translate(c, cy + dy);
      g.scale(k, k);
      g.translate(-c, -cy);
      g.drawImage(house, 0, 0);
      g.save(); // the hall shows through the door at its final size, as in the crash
      g.beginPath();
      g.rect(c - dw / 2, cy - dh / 2, dw, dh);
      g.clip();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(hall, 0, 0);
      g.restore();
      const open = smooth((s - 0.7) / 0.6); // the doors swing open
      if (open < 1) for (const side of [-1, 1]) {
        g.fillStyle = side < 0 ? "#6b371f" : "#5a2c18";
        g.fillRect(side < 0 ? c - dw / 2 : c + (dw / 2) * open, cy - dh / 2, (dw / 2) * (1 - open), dh);
      }
      if (z > 0.6) return;
      const size = Math.min(h * 0.4, w * 0.55);
      const arrive = 1 - (1 - clamp(s / 0.8)) ** 3;
      const leave = Math.max(0, t - DROP);
      const x = c - (1 - arrive) * w * 0.85 + leave * leave * w * 0.7, y = h * (0.2 - leave * leave * 0.25);
      const off = smooth((s - 0.85) / 0.45); // off the rope and up the steps
      if (off <= 0) drawRope(g, x, y, ropeFull, (1 - arrive) * -0.35, people, guest, t, 0);
      else people.forEach((p, i) => {
        const gap = Math.min(guest * 0.8, (w * 0.8) / people.length);
        leap(p, i, c + (i - (people.length - 1) / 2) * gap, h * 0.88, y, 1 - off, t);
      });
      drawChopper(g, x, y, size, (1 - arrive) * 0.16 + leave * 0.2, t);
    }

    canvas.hidden = false;
    let blown = clock() > BLAST + 0.3;
    const end = () => { canvas.hidden = true; sound.chopper(0); };
    sound.chopper(Math.max(0, DROP - clock()) + 0.8);
    (function frame() {
      if (!going()) return end();
      const t = Math.max(0, clock());
      if (t >= END) { done(); return end(); }
      if (t >= BLAST && !blown) { blown = true; sound.crash(); }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, w, h);
      if (t < FLY) casinoShot(t);
      else if (t < LAND) flightShot(t);
      else houseShot(t);
      g.setTransform(1, 0, 0, 1, 0, 0);
      const cut = Math.max(0, 1 - Math.min(...[0, FLY, LAND].map((at) => Math.abs(t - at))) / 0.16); // a quick dip between shots
      const flash = t > BLAST ? 0.8 - (t - BLAST) * 5 : 0;
      for (const [alpha, colour] of [[cut, "#12061b"], [flash, "#fff0dc"]]) if (alpha > 0) {
        g.globalAlpha = alpha;
        g.fillStyle = colour;
        g.fillRect(0, 0, w, h);
      }
      g.globalAlpha = 1;
      requestAnimationFrame(frame);
    })();
  }
  room.auction = drawHall;
  return { play, SECONDS: END, DOOR, tools: { shape, clamp, smooth, drawGuest, drawSky, drawHouse, towers } };
})();
