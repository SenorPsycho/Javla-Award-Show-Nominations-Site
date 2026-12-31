// The ride to the award show: a long black limo picks everyone up at the auction house and
// drops them on the red carpet. Also the theatre they walk into.
const limo = (() => {
  const { linear, glow, seeded, sheet, fit, room } = casino.tools;
  const { shape, clamp, smooth, drawGuest, drawSky, drawHouse, towers } = extraction.tools;
  const TURN = Math.PI * 2;

  // ---------- Inside the theatre ----------
  function drawGala(g, w, h) {
    const c = w / 2, FLOOR = 0.72;
    g.fillStyle = linear(g, 0, 0, 0, h * FLOOR, ["#0d0620", "#2a0f4a", "#571a63"]);
    g.fillRect(0, 0, w, h);
    const rand = seeded(17);
    for (let i = 0; i < 120; i++) { // a curtain of little lights at the back
      g.globalAlpha = 0.15 + rand() * 0.5;
      g.fillStyle = rand() > 0.5 ? "#ffcb72" : "#ff8fbb";
      g.beginPath();
      g.arc(rand() * w, rand() * h * FLOOR * 0.95, h * (0.001 + rand() * 0.0022), 0, TURN);
      g.fill();
    }
    g.globalAlpha = 1;
    for (let r = 5; r > 0; r--) { // art deco arches around the stage
      const rx = Math.min(w * 0.6, h * 0.62) * (0.62 + r * 0.13), ry = h * (0.42 + r * 0.055);
      g.beginPath();
      g.ellipse(c, h * FLOOR, rx, ry, 0, Math.PI, 0);
      g.closePath();
      g.fillStyle = r % 2 ? "#3d1458" : "#260c3f";
      g.fill();
      g.lineWidth = h * 0.005;
      g.strokeStyle = "#e0a05a";
      g.stroke();
      for (let k = 0; k <= 26; k++) {
        const a = Math.PI + (k / 26) * Math.PI;
        g.beginPath();
        g.arc(c + Math.cos(a) * rx * 0.975, h * FLOOR + Math.sin(a) * ry * 0.975, h * 0.0042, 0, TURN);
        g.fillStyle = "#ffe9bd";
        g.fill();
      }
    }
    for (const side of [-1, 1]) for (let k = 0; k < 3; k++) { // beams
      const x = c + side * w * (0.2 + k * 0.17);
      shape(g, [[x - h * 0.01, 0], [x + h * 0.01, 0], [x - side * h * (0.5 - k * 0.1) + h * 0.13, h], [x - side * h * (0.5 - k * 0.1) - h * 0.13, h]], linear(g, 0, 0, 0, h * 0.95, [["#ff8fbb50", "#ffe0a350", "#a98bff50"][k], "#ffffff00"]));
    }
    g.fillStyle = linear(g, 0, h * FLOOR, 0, h, ["#6d1d4f", "#1a0828"]);
    g.fillRect(0, h * FLOOR, w, h);
    for (let i = 0; i < 4; i++) { // stage steps
      const half = Math.min(w * 0.55, h * 0.6) * (0.8 + i * 0.11);
      g.fillStyle = ["#8c2a63", "#74204f", "#5d1840", "#481232"][i];
      g.fillRect(c - half, h * (FLOOR + i * 0.028), half * 2, h * 0.028);
      g.fillStyle = "#ffcb72";
      g.fillRect(c - half, h * (FLOOR + i * 0.028), half * 2, h * 0.0035);
    }
    shape(g, [[c - h * 0.1, h * FLOOR], [c + h * 0.1, h * FLOOR], [c + h * 0.24, h], [c - h * 0.24, h]], linear(g, 0, h * FLOOR, 0, h, ["#c92a55", "#7a0f2d"]));
    for (const side of [-1, 1]) { // golden statues either side
      const x = c + side * Math.min(w * 0.42, h * 0.62), y = h * (FLOOR + 0.06), u = h * 0.0042;
      glow(g, x, y - u * 45, h * 0.24, "#ffcb72", "70");
      const gold = linear(g, x - u * 14, 0, x + u * 14, 0, ["#a8651f", "#fff1b8", "#d99a4e", "#8a4d16"]);
      g.fillStyle = gold;
      g.beginPath();
      g.arc(x, y - u * 84, u * 7, 0, TURN);
      g.fill();
      shape(g, [[x - u * 14, y - u * 74], [x + u * 14, y - u * 74], [x + u * 7, y - u * 44], [x + u * 8, y - u * 14], [x - u * 8, y - u * 14], [x - u * 7, y - u * 44]], gold);
      g.fillStyle = "#2a1018";
      g.fillRect(x - u * 17, y - u * 14, u * 34, u * 16);
      g.fillStyle = gold;
      g.fillRect(x - u * 19, y - u * 15, u * 38, u * 3);
    }
    const f = g.createRadialGradient(c, h * 0.45, h * 0.35, c, h * 0.5, Math.hypot(w, h) * 0.6);
    f.addColorStop(0, "#0a041400");
    f.addColorStop(1, "#0a0414c0");
    g.fillStyle = f;
    g.fillRect(0, 0, w, h);
  }

  // ---------- Outside the theatre ----------
  const DOOR = { y: 0.585, w: 0.2, h: 0.21 };
  function drawVenue(g, w, h) {
    const c = w / 2, half = Math.min(w * 0.49, h * 0.66);
    g.fillStyle = linear(g, 0, 0, 0, h * 0.75, ["#0b0722", "#2f1656", "#8a2f74"]);
    g.fillRect(0, 0, w, h);
    g.drawImage(sheet(w, h, towers(71, 0.36, 0.62, "#1f0f3d", "#ffb35c40")), 0, h * -0.02);
    g.fillStyle = linear(g, 0, h * 0.12, 0, h * 0.7, ["#54206b", "#2f1148"]);
    g.fillRect(c - half, h * 0.2, half * 2, h * 0.5);
    for (let i = 0; i < 5; i++) { // a stepped tower with neon ribs
      const x = half * (0.62 - i * 0.12), top = h * (0.2 - i * 0.032);
      g.fillStyle = i % 2 ? "#6a2a80" : "#4b1c66";
      g.fillRect(c - x, top, x * 2, h * 0.3);
      g.fillStyle = "#ff8fbb";
      g.fillRect(c - x, top, x * 2, h * 0.004);
      for (const side of [-1, 1]) g.fillRect(c + side * x - h * 0.002, top, h * 0.004, h * 0.14);
    }
    const mw = Math.min(half * 0.94, h * 0.52); // marquee
    g.fillStyle = "#fff0dc";
    g.beginPath();
    g.roundRect(c - mw, h * 0.262, mw * 2, h * 0.17, h * 0.012);
    g.fill();
    g.lineWidth = h * 0.012;
    g.strokeStyle = "#c92a55";
    g.stroke();
    for (let i = 0; i <= 30; i++) for (const y of [0.262, 0.432]) {
      g.beginPath();
      g.arc(c - mw + (i / 30) * mw * 2, h * y, h * 0.0045, 0, TURN);
      g.fillStyle = i % 2 ? "#fff3c4" : "#ffcb72";
      g.fill();
    }
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `${Math.min(h * 0.08, mw * 0.32)}px Anton, Impact, sans-serif`;
    g.fillStyle = linear(g, 0, h * 0.28, 0, h * 0.38, ["#ff4f93", "#7a2bb0"]);
    g.fillText("J\u00c4VLA", c, h * 0.337);
    g.font = `${Math.min(h * 0.036, mw * 0.135)}px Anton, Impact, sans-serif`;
    g.fillStyle = "#1d0b2e";
    g.fillText("AWARD SHOW 2026", c, h * 0.402);
    const dw = h * DOOR.w, dh = h * DOOR.h;
    for (let i = -5; i <= 5; i++) { // front wall: lit posters between columns
      if (Math.abs(i) < 1) continue;
      const x = c + i * half * 0.19;
      if (Math.abs(x - c) < dw * 0.8) continue;
      g.fillStyle = "#ffcb72";
      g.fillRect(x - half * 0.055, h * 0.48, half * 0.11, h * 0.17);
      g.fillStyle = ["#c92a55", "#4fa3a5", "#7a2bb0"][Math.abs(i) % 3];
      g.fillRect(x - half * 0.045, h * 0.487, half * 0.09, h * 0.156);
    }
    g.fillStyle = "#ffcb72";
    g.fillRect(c - dw * 0.56, h * DOOR.y - dh * 0.56, dw * 1.12, dh * 1.06);
    g.fillStyle = linear(g, 0, h * 0.69, 0, h, ["#3a2450", "#120820"]);
    g.fillRect(0, h * 0.69, w, h);
    glow(g, c, h * 0.68, h * 0.4, "#ffcb72", "50");
    shape(g, [[c - dw * 0.5, h * 0.69], [c + dw * 0.5, h * 0.69], [c + dw * 1.15, h], [c - dw * 1.15, h]], linear(g, 0, h * 0.69, 0, h, ["#a01c40", "#d8315f"]));
    for (const side of [-1, 1]) for (let i = 0; i < 5; i++) { // brass posts and rope
      const at = (k) => { const p = k / 4; return [c + side * dw * (0.56 + p * 0.68), h * (0.7 + p * 0.27), h * (0.035 + p * 0.05)]; };
      const [x, y, s] = at(i);
      if (i < 4) {
        const [x2, y2, s2] = at(i + 1);
        g.beginPath();
        g.moveTo(x, y - s);
        g.quadraticCurveTo((x + x2) / 2, (y + y2) / 2 - s * 0.3, x2, y2 - s2);
        g.lineWidth = s * 0.14;
        g.strokeStyle = "#8c1537";
        g.stroke();
      }
      g.fillStyle = "#ffcb72";
      g.fillRect(x - s * 0.07, y - s, s * 0.14, s);
      g.beginPath();
      g.arc(x, y - s * 1.05, s * 0.13, 0, TURN);
      g.fill();
    }
  }
  // Photographers and fans along the ropes. Returns where each camera is.
  function crowd(w, h) {
    const rand = seeded(23), spots = [];
    for (const side of [-1, 1]) for (let row = 0; row < 3; row++) for (let i = 0; i < 12; i++) {
      const p = i / 11 + rand() * 0.05;
      spots.push({ x: w / 2 + side * h * (0.145 + p * 0.15 + row * 0.055 * (0.7 + p)), y: h * (0.725 + p * 0.25 - row * 0.012), s: h * (0.017 + p * 0.018), beat: rand() * 9, tone: ["#1a0a2b", "#241036", "#12061d"][row] });
    }
    return spots.sort((a, b) => a.y - b.y);
  }

  // A stretched limo, nose to the right, standing on y. length is its whole length.
  function drawLimo(g, x, y, length, roll, riders, door) {
    g.save();
    g.translate(x, y);
    g.scale(length / 400, length / 400);
    g.fillStyle = "#00000070";
    g.beginPath();
    g.ellipse(0, 0, 205, 7, 0, 0, TURN);
    g.fill();
    const body = linear(g, 0, -64, 0, -8, ["#5a5468", "#1d1a26", "#08070c", "#16131f"]);
    g.fillStyle = body; // cabin
    g.beginPath();
    g.moveTo(-162, -40);
    g.quadraticCurveTo(-150, -68, -126, -69);
    g.lineTo(76, -69);
    g.quadraticCurveTo(100, -67, 122, -40);
    g.closePath();
    g.fill();
    g.fillStyle = "#0c0a12"; // glass
    g.beginPath();
    g.moveTo(-148, -42);
    g.quadraticCurveTo(-140, -63, -124, -64);
    g.lineTo(74, -64);
    g.quadraticCurveTo(92, -62, 108, -42);
    g.closePath();
    g.fill();
    if (riders) {
      g.save();
      g.clip();
      g.fillStyle = "#7a2bb0a0"; // party lights inside
      g.fillRect(-150, -66, 222, 30);
      riders.forEach((p, i) => {
        const rx = -132 + ((i + 0.5) * 196) / riders.length, s = Math.min(9, 88 / riders.length);
        const bob = Math.sin(roll * 0.6 + i * 1.7) * 1.2;
        g.fillStyle = p.colour;
        g.beginPath();
        g.roundRect(rx - s, -47 + bob, s * 2, 14, 4);
        g.fill();
        g.fillStyle = "#e8b48f";
        g.beginPath();
        g.arc(rx, -52 + bob, s * 0.72, 0, TURN);
        g.fill();
        g.fillStyle = "#12061b";
        g.fillRect(rx - s * 0.65, -54 + bob, s * 1.3, s * 0.35);
      });
      g.restore();
    }
    g.fillStyle = "#1d1a26"; // pillars between the windows
    for (const px of [-104, -62, -20, 22, 64]) g.fillRect(px - 2.5, -66, 5, 26);
    g.fillStyle = body;
    g.beginPath();
    g.moveTo(-196, -14);
    g.lineTo(-198, -34);
    g.quadraticCurveTo(-190, -43, -160, -43);
    g.lineTo(122, -43);
    g.quadraticCurveTo(178, -41, 194, -30);
    g.lineTo(199, -14);
    g.quadraticCurveTo(198, -8, 190, -8);
    g.lineTo(-190, -8);
    g.quadraticCurveTo(-196, -8, -196, -14);
    g.fill();
    g.fillStyle = "#ffffff50"; // shine along the shoulder
    g.fillRect(-184, -38, 330, 1.6);
    g.fillStyle = "#cfc3d8";
    g.fillRect(-196, -17, 394, 2.4);
    g.strokeStyle = "#00000090";
    g.lineWidth = 1.2;
    g.beginPath();
    for (const dx of [-62, -20, 22, 64, 108]) { g.moveTo(dx, -42); g.lineTo(dx, -10); }
    g.stroke();
    if (door > 0) { // the back door, open towards us
      g.fillStyle = "#3b1658";
      g.fillRect(-20, -62, 42, 50);
      shape(g, [[-20, -64], [-20 - 34 * door, -60], [-20 - 34 * door, -4], [-20, -10]], "#16131f");
    }
    g.fillStyle = "#fff3c4";
    g.beginPath();
    g.roundRect(182, -30, 13, 8, 3);
    g.fill();
    g.fillStyle = "#ff3b30";
    g.fillRect(-198, -33, 6, 12);
    g.fillStyle = "#ffcb72"; // hood ornament
    g.beginPath();
    g.arc(186, -36, 3, 0, TURN);
    g.fill();
    for (const wx of [-146, 142]) {
      g.beginPath();
      g.arc(wx, -13, 17, 0, TURN);
      g.fillStyle = "#050409";
      g.fill();
      g.beginPath();
      g.arc(wx, -13, 10, 0, TURN);
      g.fillStyle = "#cfc3d8";
      g.fill();
      g.strokeStyle = "#5a5468";
      g.lineWidth = 2.4;
      g.beginPath();
      for (let k = 0; k < 5; k++) { g.moveTo(wx, -13); g.lineTo(wx + Math.cos(roll + (k * TURN) / 5) * 9.5, -13 + Math.sin(roll + (k * TURN) / 5) * 9.5); }
      g.stroke();
    }
    g.restore();
    glow(g, x + length * 0.49, y - length * 0.065, length * 0.12, "#fff3c4", "b0");
  }

  // ---------- The cutscene ----------
  const RIDE = 3.6, ARRIVE = 6.3, ZOOM = 10.2, END = 11.4; // seconds
  function play({ people, clock, going, done }) {
    const canvas = document.getElementById("crash");
    const g = fit(canvas);
    const w = canvas.width, h = canvas.height, c = w / 2;
    const house = sheet(w, h, drawHouse), sky = sheet(w, h, drawSky);
    const venue = sheet(w, h, drawVenue), gala = sheet(w, h, drawGala);
    const far = sheet(h * 2.4, h, towers(5, 0.24, 0.44, "#3b1a5c", "#ffb35c50"));
    const near = sheet(h * 2.4, h, towers(29, 0.14, 0.32, "#1c0d31", "#ffcb7290"));
    const fans = crowd(w, h);
    const length = Math.min(h * 0.86, w * 0.94);
    const guest = h * 0.1;
    const tile = (strip, shift, y) => { for (let x = -(shift % strip.width); x < w; x += strip.width) g.drawImage(strip, Math.round(x), y); };
    const lanes = Math.min(people.length, w < h ? 4 : 5); // how many walk side by side
    // Someone on the carpet between the door (0) and the curb (1)
    const onCarpet = (p, i, share, from, to, t) => {
      const lane = (i % lanes) - (Math.min(lanes, people.length) - 1) / 2;
      const s = guest * (0.55 + share * 0.5);
      const x = c + lane * s * 0.72, y = h * (from + (to - from) * share);
      drawGuest(g, x, y, s, p.colour, false, Math.sin(t * 13 + i * 2) * 0.13);
      return { x, y, s };
    };
    const byRow = (i) => Math.floor(i / lanes) * (people.length > 8 ? 0.2 : 0.3);
    const inOrder = people.map((p, i) => [p, i]);

    function pickUp(t) {
      g.drawImage(house, 0, 0);
      const { y, w: dw, h: dh } = extraction.DOOR; // a warm hallway behind the open doors
      g.fillStyle = linear(g, 0, h * (y - dh / 2), 0, h * (y + dh / 2), ["#7a3a1c", "#ffb35c", "#5a2412"]);
      g.fillRect(c - (h * dw) / 2, h * (y - dh / 2), h * dw, h * dh);
      const pull = 1 - (1 - clamp(t / 1.05)) ** 3, off = Math.max(0, t - 2.75);
      const x = c - (1 - pull) * (w / 2 + length * 0.6) + off * off * w * 1.5;
      for (const [p, i] of inOrder) {
        const share = clamp((t - 0.55 - byRow(i)) / 1.25);
        if (share > 0 && share < 1) onCarpet(p, i, share, 0.79, 0.92, t);
      }
      drawLimo(g, x, h * 0.99, length, x / (length * 0.042), null, clamp((t - 0.9) * 4) * clamp((2.75 - t) * 5));
    }
    function ride(t) {
      const s = t - RIDE;
      g.drawImage(sky, 0, 0);
      tile(far, s * h * 0.14, -h * 0.17);
      tile(near, s * h * 0.42, -h * 0.17);
      g.fillStyle = "#38194f";
      g.fillRect(0, h * 0.825, w, h * 0.04);
      g.fillStyle = linear(g, 0, h * 0.86, 0, h, ["#2a1440", "#0d0618"]);
      g.fillRect(0, h * 0.86, w, h);
      g.fillStyle = "#ffcb72";
      const dash = h * 0.3;
      for (let x = -((s * h * 1.7) % dash); x < w; x += dash) g.fillRect(x, h * 0.965, dash * 0.45, h * 0.006);
      const x = c + (s - 1.3) * w * 0.05;
      drawLimo(g, x, h * 0.93 + Math.sin(s * 17) * h * 0.0015, length, s * 26, people, 0);
      const post = h * 0.95; // street lamps in front
      for (let lx = post - ((s * h * 1.7) % post); lx < w + h * 0.2; lx += post) {
        g.fillStyle = "#0d0618";
        g.fillRect(lx, h * 0.36, h * 0.011, h * 0.64);
        g.fillRect(lx - h * 0.075, h * 0.36, h * 0.08, h * 0.01);
        glow(g, lx - h * 0.065, h * 0.38, h * 0.13, "#ffca7a", "c0");
      }
    }
    function redCarpet(t) {
      const s = t - ARRIVE;
      const z = clamp((t - ZOOM) / (END - ZOOM)) ** 1.6;
      const dw = h * DOOR.w, dh = h * DOOR.h, cy = h * DOOR.y;
      const k = Math.exp(z * Math.log(Math.max(w / dw, h / dh) * 1.12));
      g.translate(c, cy + z * (h / 2 - cy));
      g.scale(k, k);
      g.translate(-c, -cy);
      g.drawImage(venue, 0, 0);
      g.save(); // the theatre shows through the door at its final size
      g.beginPath();
      g.rect(c - dw / 2, cy - dh / 2, dw, dh);
      g.clip();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(gala, 0, 0);
      g.restore();
      for (const [at, speed] of [[-0.42, 0.9], [-0.3, 1.3], [0.3, 1.1], [0.42, 0.8]]) { // searchlights
        const x = c + at * Math.min(w, h * 1.5), a = -Math.PI / 2 + Math.sin(s * speed + at * 20) * 0.4, len = h * 0.7;
        const beam = g.createRadialGradient(x, h * 0.22, 0, x, h * 0.22, len);
        beam.addColorStop(0, "#fff3c470");
        beam.addColorStop(1, "#fff3c400");
        shape(g, [[x, h * 0.22], [x + Math.cos(a - 0.08) * len, h * 0.22 + Math.sin(a - 0.08) * len], [x + Math.cos(a + 0.08) * len, h * 0.22 + Math.sin(a + 0.08) * len]], beam);
      }
      const walked = [];
      for (const [p, i] of [...inOrder].reverse()) {
        const share = 1 - clamp((s - 1.15 - byRow(i)) / (2.95 - byRow(people.length - 1)));
        if (s > 1.1 + byRow(i) && share > 0) walked.push([p, i, share]);
      }
      walked.sort((a, b) => a[2] - b[2]);
      for (const f of fans) {
        g.fillStyle = f.tone;
        g.beginPath();
        g.arc(f.x, f.y - f.s, f.s * 0.5, 0, TURN);
        g.fill();
        g.beginPath();
        g.roundRect(f.x - f.s * 0.8, f.y - f.s * 0.55, f.s * 1.6, f.s * 3, f.s * 0.6);
        g.fill();
      }
      for (const [p, i, share] of walked) {
        const { x, y, s: size } = onCarpet(p, i, share, 0.69, 0.97, t);
        if (people.length > 8 || share < 0.25) continue;
        g.font = `700 ${Math.max(size * 0.2, h * 0.02)}px "Barlow Condensed", sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "bottom";
        g.lineJoin = "round";
        g.lineWidth = h * 0.005;
        g.strokeStyle = "#12061bd0";
        const ty = y - size * (1.06 + (i % 2) * 0.2);
        g.strokeText(p.name, x, ty);
        g.fillStyle = "#fff0dc";
        g.fillText(p.name, x, ty);
      }
      for (const f of fans) { // camera flashes
        const pop = (t * 1.35 + f.beat) % 3;
        if (pop < 0.09) glow(g, f.x, f.y - f.s, h * 0.05, "#ffffff", "ff");
      }
      const pull = 1 - (1 - clamp(s / 1)) ** 3, off = Math.max(0, s - 2.1);
      const x = c - (1 - pull) * (w / 2 + length * 0.6) + off * off * w * 1.2;
      if (x < w + length) drawLimo(g, x, h * 0.985, length, x / (length * 0.042), s < 1.6 ? people : null, clamp((s - 0.95) * 4) * clamp((2.1 - s) * 5));
    }

    canvas.hidden = false;
    let stops = [0.35, ARRIVE + 0.35].filter((at) => at > clock());
    const end = () => { canvas.hidden = true; sound.crowd(0); };
    sound.crowd(END - clock(), Math.max(0, ARRIVE - clock()));
    (function frame() {
      if (!going()) return end();
      const t = Math.max(0, clock());
      if (t >= END) { done(); return end(); }
      if (t >= stops[0]) { stops.shift(); sound.brake(); }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, w, h);
      if (t < RIDE) pickUp(t);
      else if (t < ARRIVE) ride(t);
      else redCarpet(t);
      g.setTransform(1, 0, 0, 1, 0, 0);
      const cut = 1 - Math.min(...[0, RIDE, ARRIVE].map((at) => Math.abs(t - at))) / 0.18; // a quick dip between shots
      if (cut > 0) {
        g.globalAlpha = cut;
        g.fillStyle = "#12061b";
        g.fillRect(0, 0, w, h);
        g.globalAlpha = 1;
      }
      requestAnimationFrame(frame);
    })();
  }
  room.gala = drawGala;
  return { play, SECONDS: END };
})();
