// The six racehorses: who they are, and how to draw them. One unit is from the hooves to the
// top of the jockey's cap, and everything faces right.
const horses = (() => {
  const TURN = Math.PI * 2, INK = "#12061b";
  // Dal bhat power, where's the money, I'll win tomorrow, tipsy horse, not a horse but a cow (the
  // patched one), and the power cut
  const FIELD = [
    { name: "Dal Bhat Power", coat: "#8a4b2a", mane: "#2a1410", silk: "#e5383b", silk2: "#fff0dc" },
    { name: "Paisa Khoi", coat: "#d9d2dc", mane: "#8f879e", silk: "#4a6cf0", silk2: "#ffcb72" },
    { name: "Bholi Jitchhu", coat: "#4a2c22", mane: "#1a0e0c", silk: "#ffcb72", silk2: "#7a2bb0" },
    { name: "Jhyap Ghoda", coat: "#c98a4b", mane: "#fff0dc", silk: "#43a866", silk2: "#ffffff" },
    { name: "Ghoda Hoina Gai", coat: "#f0e4d4", mane: "#5a3a24", silk: "#ff6fae", silk2: "#1d0b2e", patches: "#9a5a34" },
    { name: "Load Shedding", coat: "#3a3344", mane: "#14101c", silk: "#ff8a3d", silk2: "#12061b" }
  ];
  const shade = (hex, k) => `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).join()})`;

  // A leg in two parts, from the hip to a hoof. way: 1 bends forward like a knee, -1 back like a hock
  function leg(g, hx, hy, fx, fy, way, fill, thick) {
    const A = 0.215, B = 0.222, dx = fx - hx, dy = fy - hy, d = Math.min(A + B - 0.001, Math.hypot(dx, dy)) || 0.01;
    const a = Math.atan2(dy, dx), bend = Math.acos(Math.min(1, Math.max(-1, (A * A + d * d - B * B) / (2 * A * d))));
    const kx = hx + Math.cos(a - way * bend) * A, ky = hy + Math.sin(a - way * bend) * A;
    for (const [extra, colour] of [[0.03, INK], [0, fill]]) {
      g.strokeStyle = colour;
      g.lineWidth = thick + extra;
      g.beginPath(); g.moveTo(hx, hy); g.lineTo(kx, ky); g.stroke();
      g.lineWidth = thick * 0.6 + extra;
      g.beginPath(); g.moveTo(kx, ky); g.lineTo(fx, fy - 0.02); g.stroke();
    }
    g.fillStyle = INK;
    g.beginPath();
    g.ellipse(fx + 0.012, fy - 0.016, 0.036, 0.022, 0, 0, TURN);
    g.fill();
  }
  function headNeck(g, i, t, ears) { // from the withers, at 0,0. The poll is up and to the right
    const { coat, mane, patches } = FIELD[i];
    g.lineWidth = 0.02;
    g.strokeStyle = INK;
    g.fillStyle = mane; // the mane, behind the neck
    g.beginPath();
    g.moveTo(-0.09, 0.03);
    g.quadraticCurveTo(-0.02, -0.2, 0.155, -0.305);
    g.lineTo(0.2, -0.25);
    g.lineTo(0.02, 0.02);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = coat;
    for (const s of [0, 1]) { // ears
      g.beginPath();
      g.moveTo(0.15 + s * 0.035, -0.27);
      g.lineTo(0.15 + s * 0.035 + ears * 0.02, -0.36);
      g.lineTo(0.2 + s * 0.03, -0.275);
      g.fill();
      g.stroke();
    }
    g.beginPath(); // neck and head in one piece
    g.moveTo(-0.05, 0.06);
    g.quadraticCurveTo(0.03, -0.17, 0.155, -0.27);
    g.quadraticCurveTo(0.22, -0.305, 0.27, -0.25);
    g.lineTo(0.39, -0.115);
    g.quadraticCurveTo(0.415, -0.07, 0.375, -0.045);
    g.quadraticCurveTo(0.345, -0.03, 0.315, -0.06);
    g.quadraticCurveTo(0.25, -0.1, 0.215, -0.12);
    g.quadraticCurveTo(0.15, -0.03, 0.115, 0.09); // left open, so it runs into the chest
    g.fill();
    g.stroke();
    if (patches) { g.fillStyle = patches; g.beginPath(); g.ellipse(0.225, -0.22, 0.045, 0.035, 0.6, 0, TURN); g.fill(); }
    g.strokeStyle = shade(FIELD[i].silk, 0.9); // bridle
    g.lineWidth = 0.014;
    g.beginPath();
    g.moveTo(0.3, -0.2); g.lineTo(0.27, -0.09);
    g.moveTo(0.19, -0.285); g.lineTo(0.215, -0.13); g.lineTo(0.335, -0.155);
    g.stroke();
    g.fillStyle = INK;
    g.beginPath(); g.arc(0.245, -0.205, 0.015, 0, TURN); g.fill();
    g.beginPath(); g.arc(0.375, -0.085, 0.009, 0, TURN); g.fill();
    g.fillStyle = "#ffffffc0";
    g.beginPath(); g.arc(0.25, -0.21, 0.005, 0, TURN); g.fill();
  }
  function jockey(g, i, bob, cheer) {
    const { silk, silk2 } = FIELD[i], y = -0.655 - bob;
    const limb = (colour, width, ...points) => { for (const [extra, c] of [[0.024, INK], [0, colour]]) { g.strokeStyle = c; g.lineWidth = width + extra; g.beginPath(); for (const p of points) g.lineTo(...p); g.stroke(); } };
    limb("#fffaf0", 0.06, [-0.05, y], [0.075, y + 0.035], [0.02, y + 0.15]); // breeches, then a boot
    limb("#241a33", 0.045, [0.02, y + 0.13], [0.055, y + 0.21]);
    const lift = 1 - cheer, sx = 0.1 * lift, sy = y - 0.115 - 0.06 * cheer;
    limb(silk, 0.13, [-0.045, y - 0.025], [sx, sy]);
    g.strokeStyle = silk2; // a sash
    g.lineWidth = 0.035;
    g.beginPath(); g.moveTo(-0.03, y - 0.1); g.lineTo(0.06 * lift + 0.02, y - 0.02); g.stroke();
    limb(silk2, 0.045, [sx, sy + 0.02], cheer ? [sx + 0.1, sy - 0.17] : [0.2, y - 0.035]);
    g.fillStyle = "#e8b48f";
    g.strokeStyle = INK;
    g.lineWidth = 0.018;
    g.beginPath(); g.arc(sx + 0.065 * lift, sy - 0.095, 0.05, 0, TURN); g.fill(); g.stroke();
    const hx = sx + 0.065 * lift, hy = sy - 0.105;
    g.fillStyle = silk;
    g.beginPath(); g.arc(hx, hy, 0.058, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = silk2;
    g.beginPath(); g.ellipse(hx + 0.065, hy, 0.035, 0.012, 0.1, 0, TURN); g.fill(); g.stroke();
    g.fillStyle = INK; // goggles
    g.fillRect(hx + 0.01, hy + 0.006, 0.042, 0.02);
  }

  function draw(g, x, ground, size, i, pose = {}, t = 0) {
    const { coat, mane, silk, silk2, patches } = FIELD[i];
    const gait = pose.gait || 0, s = pose.stride || 0, rider = pose.rider === undefined ? "jockey" : pose.rider;
    const idle = 1 - gait, bounce = gait * Math.sin(s * 1 + 0.6) * 0.022 + idle * Math.sin(t * 1.5 + i) * 0.004;
    g.save();
    g.translate(x, ground - (pose.up || 0) * size);
    g.rotate(pose.lean || 0);
    g.scale(size, size);
    g.lineCap = g.lineJoin = "round";
    const hoof = (hx, phase, reach) => {
      const a = s + phase, step = Math.sin(a), lift = Math.max(0, Math.cos(a)), shift = idle * 0.05 * Math.max(0, Math.sin(t * 0.7 + i * 2 + phase) - 0.85) * 6;
      return [hx + step * reach * gait, -lift * 0.17 * gait - shift * 0.3];
    };
    const hip = -0.43 - bounce;
    const dark = shade(coat, 0.72);
    leg(g, -0.19, hip, ...hoof(-0.2, 0.9, 0.27), -1, dark, 0.085);
    leg(g, 0.2, hip, ...hoof(0.2, 3.5, 0.27), 1, dark, 0.075);
    g.save();
    g.translate(0, -bounce);
    g.rotate(Math.sin(s + 1.8) * 0.035 * gait);
    // Tail
    const sway = Math.sin(t * 1.7 + i) * 0.03 * idle, fly = gait * 0.16;
    g.lineWidth = 0.02;
    g.strokeStyle = INK;
    g.fillStyle = mane;
    g.beginPath();
    g.moveTo(-0.27, -0.585);
    g.quadraticCurveTo(-0.38 - fly, -0.62 + 0.02 * idle, -0.4 - fly * 1.1 + sway, -0.28 - fly * 1.35 + Math.sin(s * 1.0) * 0.03 * gait);
    g.quadraticCurveTo(-0.33 - fly * 0.6 + sway, -0.35 - fly * 0.6, -0.265, -0.5);
    g.closePath();
    g.fill();
    g.stroke();
    // Body
    const body = () => {
      g.beginPath();
      g.moveTo(-0.29, -0.52);
      g.bezierCurveTo(-0.29, -0.66, -0.13, -0.645, -0.04, -0.615);
      g.bezierCurveTo(0.05, -0.6, 0.12, -0.66, 0.2, -0.64);
      g.bezierCurveTo(0.33, -0.6, 0.33, -0.42, 0.22, -0.375);
      g.bezierCurveTo(0.1, -0.335, -0.02, -0.37, -0.1, -0.395);
      g.bezierCurveTo(-0.2, -0.37, -0.29, -0.4, -0.29, -0.52);
      g.closePath();
    };
    body();
    g.fillStyle = coat;
    g.fill();
    g.save();
    g.clip();
    if (patches) { g.fillStyle = patches; for (const [a, b, r] of [[-0.2, -0.58, 0.1], [0.02, -0.4, 0.07], [0.24, -0.5, 0.08]]) { g.beginPath(); g.ellipse(a, b, r * 1.2, r, 0.5, 0, TURN); g.fill(); } }
    g.fillStyle = "#00000026";
    g.beginPath(); g.ellipse(0, -0.36, 0.34, 0.08, 0, 0, TURN); g.fill();
    g.restore();
    body();
    g.stroke();
    g.restore();
    leg(g, -0.2, hip, ...hoof(-0.2, 0, 0.29), -1, coat, 0.09);
    leg(g, 0.2, hip, ...hoof(0.2, 2.7, 0.29), 1, coat, 0.08);
    g.save();
    g.translate(0, -bounce);
    g.rotate(Math.sin(s + 1.8) * 0.035 * gait);
    g.fillStyle = coat; // covers where the legs join
    g.beginPath(); g.ellipse(-0.19, -0.48, 0.075, 0.085, 0, 0, TURN); g.ellipse(0.2, -0.48, 0.065, 0.08, 0, 0, TURN); g.fill();
    // Saddlecloth with the number
    g.fillStyle = silk;
    g.strokeStyle = INK;
    g.lineWidth = 0.018;
    g.beginPath(); g.roundRect(-0.215, -0.645, 0.19, 0.17, 0.025); g.fill(); g.stroke();
    g.strokeStyle = silk2;
    g.lineWidth = 0.012;
    g.strokeRect(-0.2, -0.63, 0.16, 0.14);
    g.save();
    g.scale(0.01, 0.01);
    g.font = '12px Anton, Impact, sans-serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 2.6;
    g.strokeStyle = INK;
    g.strokeText(i + 1, -12, -55.5);
    g.fillStyle = "#ffffff";
    g.fillText(i + 1, -12, -55.5);
    g.restore();
    // Neck and head, lower and further out at a gallop
    g.save();
    g.translate(0.2, -0.56);
    const toss = idle * (Math.max(0, Math.sin(t * 0.9 + i * 1.7) - 0.75) * Math.sin(t * 7) * 0.35 + Math.sin(t * 0.8 + i) * 0.04);
    g.rotate(0.3 * gait + Math.sin(s + 0.9) * 0.09 * gait + (pose.look || 0) * 0.9 + toss);
    headNeck(g, i, t, 1 - gait * 1.5);
    g.restore();
    if (rider === "jockey") jockey(g, i, gait * (0.03 + Math.abs(Math.sin(s * 0.5)) * 0.02), pose.cheer || 0);
    else if (rider) {
      const up = Math.abs(Math.sin(s * 0.5)) * 0.03 * gait, lean = 0.12 * gait;
      cast.draw(g, -0.02, -0.56 + 0.32 * 0.72 - up, 0.72, rider, { seated: true, lean, r: pose.cheer ? null : [0.3, 0.42], l: pose.cheer ? null : [0.06, 0.5], cheer: pose.cheer || 0 }, t);
      for (const [width, c] of [[0.1, INK], [0.076, "#241a33"]]) { g.strokeStyle = c; g.lineWidth = width; g.beginPath(); g.moveTo(-0.01, -0.58 - up); g.lineTo(0.06, -0.47); g.lineTo(0.03, -0.37); g.stroke(); }
    }
    g.restore();
    g.restore();
  }
  function face(g, x, y, size, i, t = 0) {
    g.save();
    g.translate(x - size * 0.22, y + size * 0.3);
    g.scale(size * 1.75, size * 1.75);
    g.rotate(Math.sin(t * 0.9 + i) * 0.03);
    g.lineCap = g.lineJoin = "round";
    headNeck(g, i, t, 1);
    g.restore();
  }
  return { FIELD, draw, face };
})();
