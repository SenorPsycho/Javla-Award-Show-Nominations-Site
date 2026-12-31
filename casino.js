// The casino: its empty floor, and the crash that gets you in.
// Lengths are fractions of the screen height, as in road.js.
const casino = (() => {
  const room = document.getElementById("casinoRoom");
  const FLOOR = 0.64;
  const linear = (g, x0, y0, x1, y1, stops) => {
    const f = g.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((colour, i) => f.addColorStop(i / (stops.length - 1), colour));
    return f;
  };
  const glow = (g, x, y, r, colour, strength = "ff") => {
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, colour + strength);
    f.addColorStop(1, colour + "00");
    g.fillStyle = f;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const seeded = (n) => () => ((n = (n * 16807) % 2147483647) / 2147483647);

  // ---------- Inside ----------
  function drawRoom(g, w, h) {
    g.fillStyle = linear(g, 0, 0, 0, h * FLOOR, ["#1b0a2b", "#3d1446", "#6d1d4f"]);
    g.fillRect(0, 0, w, h * FLOOR + 1);

    // Wall panels with arched gold trim and a lamp between each pair
    const panel = h * 0.36;
    const count = Math.ceil(w / panel / 2) + 1;
    for (let i = -count; i <= count; i++) {
      const x = w / 2 + i * panel;
      const r = panel * 0.36;
      g.beginPath();
      g.moveTo(x - r, h * (FLOOR - 0.05));
      g.lineTo(x - r, h * 0.27);
      g.arc(x, h * 0.27, r, Math.PI, 0);
      g.lineTo(x + r, h * (FLOOR - 0.05));
      g.closePath();
      g.fillStyle = "#220b33a0";
      g.fill();
      g.lineWidth = h * 0.003;
      g.strokeStyle = "#d99a4e";
      g.stroke();
      const lampX = x + panel / 2;
      glow(g, lampX, h * 0.31, h * 0.17, "#ffb35c", "90");
      g.fillStyle = "#ffe9bd";
      g.beginPath();
      g.roundRect(lampX - h * 0.006, h * 0.28, h * 0.012, h * 0.055, h * 0.006);
      g.fill();
    }
    g.fillStyle = "#d99a4e";
    g.fillRect(0, h * 0.075, w, h * 0.004);
    g.fillStyle = "#1a0828";
    g.fillRect(0, h * (FLOOR - 0.022), w, h * 0.022);
    g.fillStyle = "#d99a4e";
    g.fillRect(0, h * (FLOOR - 0.024), w, h * 0.003);

    // Carpet: a diamond grid running to a vanishing point
    g.save();
    g.beginPath();
    g.rect(0, h * FLOOR, w, h * (1 - FLOOR));
    g.clip();
    g.fillStyle = linear(g, 0, h * FLOOR, 0, h, ["#4d1043", "#8a1a50"]);
    g.fillRect(0, h * FLOOR, w, h);
    const at = (u, v) => { // u across, v away from the viewer, in tiles
      const depth = 1 / (1 + v * 0.34);
      return [w / 2 + u * h * 0.34 * depth, h * (FLOOR - 0.06) + h * 0.5 * depth];
    };
    const across = Math.ceil((w / h) * 12) + 4;
    for (let v = 14; v >= -1; v--) for (let u = -across; u <= across; u++) {
      if ((u + v) % 2) continue;
      g.beginPath();
      for (const [du, dv] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) g.lineTo(...at(u + du * 0.94, Math.max(-1.2, v + dv * 0.94)));
      g.closePath();
      g.fillStyle = v % 2 ? "#a3245c70" : "#5f124880";
      g.fill();
      g.strokeStyle = "#e0a05a55";
      g.lineWidth = Math.max(1, h * 0.0016);
      g.stroke();
    }
    g.restore();
    glow(g, w / 2, h * (FLOOR + 0.12), h * 0.6, "#ffb878", "30");
    const f = g.createRadialGradient(w / 2, h * 0.5, h * 0.3, w / 2, h * 0.5, Math.hypot(w, h) * 0.6);
    f.addColorStop(0, "#12061b00");
    f.addColorStop(1, "#12061bcc");
    g.fillStyle = f;
    g.fillRect(0, 0, w, h);
  }
  function fit(canvas) {
    const ratio = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.round(innerWidth * ratio);
    canvas.height = Math.round(innerHeight * ratio);
    return canvas.getContext("2d");
  }
  const sheet = (w, h, draw) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"), w, h);
    return c;
  };
  // The room behind the page: the casino, or later the auction house (see extraction.js)
  const rooms = { casino: drawRoom };
  let place = "casino";
  const drawPage = () => rooms[place](fit(room), room.width, room.height);
  function enter(next) {
    if (next === place) return;
    place = next;
    document.body.dataset.room = next;
    drawPage();
  }
  drawPage();
  addEventListener("resize", drawPage);

  // ---------- Outside ----------
  const BASE = 0.8; // where the wall meets the pavement
  const TOP = 0.17;
  const HIT = 0.655; // height of the hole
  function drawFront(g, w, h) {
    g.fillStyle = linear(g, 0, 0, 0, h * 0.5, ["#1d1140", "#5a2272", "#b13c7f"]);
    g.fillRect(0, 0, w, h);
    const c = w / 2;
    const tower = Math.min(w * 0.36, h * 0.42);
    g.fillStyle = "#32134c";
    g.fillRect(0, h * TOP, w, h * (BASE - TOP));
    g.fillStyle = "#3d1758";
    g.beginPath();
    for (const [x, y] of [[-1.25, BASE], [-1.25, TOP - 0.03], [-1, TOP - 0.03], [-1, TOP - 0.075], [1, TOP - 0.075], [1, TOP - 0.03], [1.25, TOP - 0.03], [1.25, BASE]]) g.lineTo(c + x * tower, h * y);
    g.closePath();
    g.fill();
    // Neon along the roofline
    g.lineJoin = "round";
    for (const [width, colour] of [[0.016, "#ff4f9340"], [0.005, "#ff8fbb"]]) {
      g.beginPath();
      for (const [x, y] of [[0, TOP], [c - 1.25 * tower, TOP], [c - 1.25 * tower, TOP - 0.03], [c - tower, TOP - 0.03], [c - tower, TOP - 0.075], [c + tower, TOP - 0.075], [c + tower, TOP - 0.03], [c + 1.25 * tower, TOP - 0.03], [c + 1.25 * tower, TOP], [w, TOP]]) g.lineTo(x, h * y);
      g.lineWidth = h * width;
      g.strokeStyle = colour;
      g.stroke();
    }
    // Blockwork
    g.strokeStyle = "#1d0b2e70";
    g.lineWidth = Math.max(1, h * 0.0018);
    const row = h * 0.042;
    for (let i = 0; h * 0.46 + i * row < h * BASE; i++) {
      const y = h * 0.46 + i * row;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      for (let x = c % (row * 2.4) + (i % 2 ? row * 1.2 : 0) - row * 2.4; x < w; x += row * 2.4) {
        g.moveTo(x, y);
        g.lineTo(x, Math.min(y + row, h * BASE));
      }
      g.stroke();
    }
    // Uplights
    for (let x = c - tower * 1.62; x > -h * 0.2; x -= h * 0.34) for (const lx of [x, w - x]) {
      const beam = g.createLinearGradient(0, h * BASE, 0, h * 0.24);
      beam.addColorStop(0, "#ffb35ca0");
      beam.addColorStop(1, "#ffb35c00");
      g.fillStyle = beam;
      g.beginPath();
      g.moveTo(lx - h * 0.012, h * BASE);
      g.lineTo(lx - h * 0.075, h * 0.24);
      g.lineTo(lx + h * 0.075, h * 0.24);
      g.lineTo(lx + h * 0.012, h * BASE);
      g.fill();
    }
    g.fillStyle = "#38194f";
    g.fillRect(0, h * BASE, w, h);
    g.fillStyle = "#6b3a78";
    g.fillRect(0, h * 0.822, w, h * 0.004);
    g.fillStyle = linear(g, 0, h * 0.826, 0, h, ["#2a1440", "#130920"]);
    g.fillRect(0, h * 0.826, w, h);
    glow(g, c, h * 0.9, h * 0.45, "#ff4f93", "28");
  }
  function drawSign(g, w, h, t, sinceHit) {
    const size = Math.min(h * 0.2, w * 0.21);
    g.save();
    g.font = `${size}px Anton, Impact, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    const letters = [..."CASINO"];
    const widths = letters.map((l) => g.measureText(l).width + size * 0.09);
    let x = w / 2 - widths.reduce((a, b) => a + b) / 2;
    letters.forEach((letter, i) => {
      g.save();
      g.translate(x + widths[i] / 2, h * 0.32);
      x += widths[i];
      const broken = sinceHit > 0;
      if (broken && i === 3) { // the I is left hanging from one corner
        const swing = 0.17 + 0.4 * Math.exp(-sinceHit * 2.2) * Math.cos(sinceHit * 9);
        g.translate(0, -size * 0.45);
        g.rotate(swing);
        g.translate(size * 0.05, size * 0.6);
      }
      const lit = !broken || ((i !== 3 && i !== 1) || Math.sin(t * 47 + i) > 0.55);
      g.strokeStyle = lit ? "#ffb35c38" : "#00000000";
      g.lineWidth = size * 0.17;
      g.strokeText(letter, 0, 0);
      g.strokeStyle = lit ? "#ffcb72" : "#5a3a55";
      g.lineWidth = size * 0.045;
      g.strokeText(letter, 0, 0);
      g.fillStyle = lit ? "#fff0dc" : "#4a2a50";
      g.fillText(letter, 0, 0);
      g.restore();
    });
    g.restore();
  }
  // The same pink car, seen from behind. Drawn 200 units wide, standing on y = 0.
  function drawRear(g, x, y, width, turn, slide) {
    const box = (colour, left, top, bw, bh, round) => {
      g.fillStyle = colour;
      g.beginPath();
      g.roundRect(left, top, bw, bh, round);
      g.fill();
    };
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    g.scale(width / 200, width / 200);
    box("#0d041690", -108, -8, 216, 16, 8);
    box("#12061b", -92, -34, 38, 36, 7);
    box("#12061b", 54, -34, 38, 36, 7);
    g.fillStyle = "#c31f68"; // cabin
    g.beginPath();
    for (const [px, py] of [[-70, -66], [-47 + slide, -104], [47 + slide, -104], [70, -66]]) g.lineTo(px, py);
    g.fill();
    g.fillStyle = "#2b1043";
    g.beginPath();
    for (const [px, py] of [[-58, -68], [-41 + slide, -98], [41 + slide, -98], [58, -68]]) g.lineTo(px, py);
    g.fill();
    g.fillStyle = linear(g, 0, -74, 0, -14, ["#ff7fb0", "#f0337f", "#a81560"]);
    g.beginPath();
    g.roundRect(-98, -72, 196, 58, [26, 26, 10, 10]);
    g.fill();
    box("#5c0d42", -68, -86, 8, 18, 0);
    box("#5c0d42", 60, -86, 8, 18, 0);
    box("#ff5c99", -90, -92, 180, 9, 4);
    box("#2b0a26", -84, -58, 168, 18, 6);
    box("#ff3b30", -80, -54, 54, 10, 4);
    box("#ff3b30", 26, -54, 54, 10, 4);
    box("#fff0dc", -21, -36, 42, 14, 2);
    g.fillStyle = "#2b0a26";
    g.font = '700 12px "Barlow Condensed", sans-serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("JÄVLA", 0, -28.5);
    box("#1d0b2e", -86, -20, 172, 10, 4);
    g.restore();
    for (const side of [-0.27, 0.27]) glow(g, x + side * width, y - width * 0.245, width * 0.24, "#ff3b30", "80");
  }

  const APPROACH = 0.55, HITS = 1.5, ZOOM = 2.35, END = 3.35; // seconds
  function crash(done) {
    const canvas = document.getElementById("crash");
    const g = fit(canvas);
    const w = canvas.width, h = canvas.height;
    const front = sheet(w, h, drawFront);
    const inside = sheet(w, h, drawRoom);
    const rand = seeded(97);
    const cx = w / 2, cy = h * HIT;
    const outline = Array.from({ length: 26 }, (_, i) => {
      const a = (i / 26) * Math.PI * 2;
      const r = h * (0.135 + rand() * 0.05) * (i % 2 ? 1 : 0.86);
      return [Math.cos(a) * r * 1.2, Math.min(Math.sin(a) * r, h * (BASE - HIT))];
    });
    const cracks = Array.from({ length: 11 }, (_, i) => {
      let a = Math.PI + (i / 10) * Math.PI, x = Math.cos(a) * h * 0.15, y = Math.sin(a) * h * 0.13;
      const line = [[x, y]];
      for (let k = 0; k < 4; k++) {
        a += (rand() - 0.5) * 0.9;
        x += Math.cos(a) * h * 0.04 * (0.5 + rand());
        y += Math.sin(a) * h * 0.035 * (0.5 + rand());
        line.push([x, y]);
      }
      return line;
    });
    const rubble = Array.from({ length: 80 }, () => {
      const a = rand() * Math.PI * 2;
      const speed = h * (0.25 + rand() * 0.95);
      return { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed * 0.7 - h * 0.45, size: h * (0.008 + rand() * 0.03), spin: (rand() - 0.5) * 14, colour: ["#3d1758", "#54246f", "#2a0f40", "#d99a4e"][Math.floor(rand() * 4)], corners: [0, 1.4, 2.7, 4.3].map((c) => [c + rand() * 0.8, 0.6 + rand() * 0.5]) };
    });
    const dust = Array.from({ length: 26 }, () => ({ x: (rand() - 0.5) * h * 0.5, y: (rand() - 0.6) * h * 0.25, vx: (rand() - 0.5) * h * 0.7, vy: -rand() * h * 0.2, size: h * (0.25 + rand() * 0.35) }));
    const smoke = [];
    const trace = (points) => { g.beginPath(); for (const [x, y] of points) g.lineTo(cx + x, cy + y); };
    const carAt = (t) => { // the car races away from us, fishtailing less and less
      const p = Math.min(1, Math.max(0, (t - APPROACH) / (HITS - APPROACH)));
      const depth = 1 / (1 + p * p * 1.0 + p * 0.55);
      const near = 1 - p;
      return { x: cx - near * near * w * 0.16 + Math.sin(p * 9) * near * h * 0.05, y: h * (BASE + 0.005 + near ** 1.5 * 0.42), width: h * 0.74 * depth * 0.95, turn: Math.sin(p * 9 + 0.6) * near * 0.13, slide: Math.sin(p * 9 + 1.6) * near * 16 };
    };

    canvas.hidden = false;
    let last = 0, hit = false;
    const start = performance.now();
    sound.engine(HITS);
    requestAnimationFrame(function frame(now) {
      const t = Math.max(0, (now - start) / 1000);
      if (t >= END) {
        done();
        canvas.hidden = true;
        return;
      }
      if (t >= HITS && !hit) { hit = true; sound.crash(); }
      const since = t - HITS;

      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, w, h);
      const z = Math.max(0, (t - ZOOM) / (END - ZOOM));
      const k = Math.exp(z * z * Math.log((Math.hypot(w, h) * 0.62) / (h * 0.11)));
      const shake = since > 0 ? Math.exp(-since * 5) * h * 0.03 : 0;
      g.translate(Math.sin(t * 83) * shake + z * (w / 2 - cx), Math.cos(t * 71) * shake + z * (h / 2 - cy));
      g.translate(cx, cy);
      g.scale(k, k);
      g.translate(-cx, -cy);
      g.drawImage(front, 0, 0);
      drawSign(g, w, h, t, since);

      if (since > 0) {
        g.strokeStyle = "#12061b";
        g.lineWidth = h * 0.004;
        for (const line of cracks) { trace(line); g.stroke(); }
        // The room shows through the hole at its final size, so zooming in lands on the page itself.
        g.save();
        trace(outline);
        g.closePath();
        g.clip();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.drawImage(inside, 0, 0);
        g.restore();
        trace(outline);
        g.closePath();
        g.lineWidth = (h * 0.012) / Math.sqrt(k);
        g.strokeStyle = "#160820";
        g.stroke();
        g.lineWidth = (h * 0.004) / Math.sqrt(k);
        g.strokeStyle = "#ffb35c";
        g.stroke();
      }

      if (t >= APPROACH && since < 0) {
        const car = carAt(t);
        for (; last < t; last += 0.02) if (last > APPROACH) {
          const p = carAt(last);
          for (const side of [-0.36, 0.36]) smoke.push({ x: p.x + side * p.width, y: p.y, size: p.width * 0.42, born: last });
        }
        const near = Math.max(0, 1 - (HITS - t) / 0.6);
        glow(g, cx, cy + h * 0.03, h * 0.3, "#fff0b4", Math.round(near * 170).toString(16).padStart(2, "0"));
        drawRear(g, car.x, car.y, car.width, car.turn, car.slide);
      }
      for (const s of smoke) {
        const age = t - s.born;
        if (age > 0.9) continue;
        const r = s.size * (0.4 + age * 1.6);
        g.globalAlpha = 0.3 * (1 - age / 0.9);
        g.drawImage(puff, s.x - r / 2, s.y - r * 0.6 - age * h * 0.03, r, r);
      }
      if (since > 0) {
        for (const d of dust) {
          const r = d.size * (0.35 + 1 - Math.exp(-since * 3));
          g.globalAlpha = 0.55 * Math.max(0, 1 - since / 1.3);
          if (g.globalAlpha) g.drawImage(puff, cx + d.x + d.vx * since - r / 2, cy + d.y + d.vy * since - r / 2, r, r);
        }
        g.globalAlpha = 1;
        for (const b of rubble) {
          const y = cy + b.vy * since + h * 1.1 * since * since;
          if (y > h * 1.1) continue;
          const grow = b.size * (1 + since * 1.6);
          g.beginPath();
          for (const [a, r] of b.corners) g.lineTo(cx + b.vx * since + Math.cos(a + b.spin * since) * r * grow, y + Math.sin(a + b.spin * since) * r * grow);
          g.fillStyle = b.colour;
          g.fill();
        }
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalAlpha = Math.max(0, 0.85 - since * 5);
        g.fillStyle = "#fff0dc";
        g.fillRect(0, 0, w, h);
      }
      g.globalAlpha = 1;
      requestAnimationFrame(frame);
    });
  }
  return { crash, enter, tools: { linear, glow, seeded, sheet, fit, drawRoom, room: rooms } };
})();
