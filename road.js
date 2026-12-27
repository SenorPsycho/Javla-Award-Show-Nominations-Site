// The backdrop: an evening drive along the coast, with the camera moving right.
// Lengths are fractions of the screen height, so it frames the same on any screen.
(() => {
  const canvas = document.getElementById("road");
  const g = canvas.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const HORIZON = 0.7, SHORE = 0.79, ROAD = 0.815;
  const SPEED = 0.2; // screen heights per second, at the roadside
  const INK = "#1c0d31";
  let w, h, backdrop, trunk, crown, lamp, glow, pool;

  const sheet = (width, height, draw) => {
    const c = document.createElement("canvas");
    c.width = Math.ceil(width);
    c.height = Math.ceil(height);
    draw(c.getContext("2d"), c.width, c.height);
    return c;
  };
  const fade = (ctx, stops, ...line) => {
    const f = line.length === 4 ? ctx.createLinearGradient(...line) : ctx.createRadialGradient(...line);
    stops.forEach(([at, colour]) => f.addColorStop(at, colour));
    return f;
  };
  // Repeatable randomness, so a resize redraws the same tree.
  const seeded = (n) => () => ((n = (n * 16807) % 2147483647) / 2147483647);

  function drawBackdrop(c) {
    c.fillStyle = fade(c, [[0, "#1d1140"], [0.3, "#4a1f6d"], [0.62, "#b13c7f"], [0.85, "#f57a6c"], [1, "#ffb479"]], 0, 0, 0, h * HORIZON);
    c.fillRect(0, 0, w, h * HORIZON + 1);
    const sx = w * 0.5, sy = h * (HORIZON - 0.035), r = h * 0.095;
    c.fillStyle = fade(c, [[0, "#ffd9a0aa"], [0.35, "#ff9d7844"], [1, "#ff9d7800"]], sx, sy, 0, sx, sy, h * 0.55);
    c.fillRect(0, 0, w, h * HORIZON);
    c.fillStyle = "#ffe9bd";
    c.beginPath();
    c.arc(sx, sy, r, 0, 7);
    c.fill();
    c.fillStyle = fade(c, [[0, "#e27a78"], [0.4, "#9a3f7f"], [1, "#4c2169"]], 0, h * HORIZON, 0, h * SHORE);
    c.fillRect(0, h * HORIZON, w, h * (SHORE - HORIZON) + 1);
    c.fillStyle = "#38194f"; // promenade
    c.fillRect(0, h * SHORE, w, h * (ROAD - SHORE) + 1);
    c.fillStyle = fade(c, [[0, "#2a1440"], [1, "#130920"]], 0, h * ROAD, 0, h);
    c.fillRect(0, h * ROAD, w, h);
  }

  // Palm: a slim leaning trunk and a crown of drooping fronds, kept apart so the crown can sway.
  function drawTrunk(c, cw, ch) {
    const u = h * 0.01;
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(cw * 0.22 - u * 0.95, ch);
    c.bezierCurveTo(cw * 0.26, ch * 0.62, cw * 0.44, ch * 0.3, cw * 0.78 - u * 0.4, 0);
    c.lineTo(cw * 0.78 + u * 0.4, 0);
    c.bezierCurveTo(cw * 0.56, ch * 0.32, cw * 0.4, ch * 0.62, cw * 0.22 + u * 0.95, ch);
    c.fill();
  }
  // Each frond: the direction it leaves the trunk in degrees, then where its tip ends up.
  const FRONDS = [
    [-168, -0.8, 0.5], [-150, -0.95, 0.06], [-128, -0.74, -0.4], [-104, -0.26, -0.72], [-72, 0.34, -0.68],
    [-46, 0.8, -0.32], [-26, 0.95, 0.14], [-10, 0.74, 0.56], [155, -0.4, 0.66], [30, 0.34, 0.7]
  ];
  function drawCrown(c, size) {
    const rand = seeded(41);
    const o = size / 2;
    c.fillStyle = c.strokeStyle = INK;
    c.lineCap = "round";
    for (const [deg, ex, ey] of FRONDS) {
      const a = (deg * Math.PI) / 180;
      const reach = Math.hypot(ex, ey) * o;
      const mid = [o + Math.cos(a) * reach * 0.62, o + Math.sin(a) * reach * 0.62 - reach * 0.16];
      const end = [o + ex * o * 0.93, o + ey * o * 0.93];
      const at = (t, k) => (1 - t) ** 2 * o + 2 * t * (1 - t) * mid[k] + t * t * end[k];
      c.lineWidth = size * 0.0075;
      c.beginPath();
      c.moveTo(o, o);
      c.quadraticCurveTo(...mid, ...end);
      c.stroke();
      const steps = 30;
      for (let i = 3; i <= steps; i++) {
        const t = i / steps;
        const x = at(t, 0), y = at(t, 1);
        const dx = at(t, 0) - at(t - 0.03, 0), dy = at(t, 1) - at(t - 0.03, 1);
        const along = Math.atan2(dy, dx);
        const leaf = size * 0.085 * Math.sin(Math.PI * (0.14 + t * 0.78)) * (0.85 + rand() * 0.3);
        for (const side of [-1, 1]) {
          const lean = along + side * (0.95 - t * 0.45);
          const tx = x + Math.cos(lean) * leaf, ty = y + Math.sin(lean) * leaf + leaf * 0.28;
          const half = size * 0.0042;
          c.beginPath(); // a narrow blade, wide at the stem and pointed at the tip
          c.moveTo(x - Math.cos(along) * half, y - Math.sin(along) * half);
          c.lineTo(tx, ty);
          c.lineTo(x + Math.cos(along) * half, y + Math.sin(along) * half);
          c.fill();
        }
      }
    }
    c.beginPath();
    c.arc(o, o, size * 0.02, 0, 7);
    c.fill();
  }
  function drawLamp(c, cw, ch) {
    const t = ch * 0.011;
    c.strokeStyle = c.fillStyle = INK;
    c.lineWidth = t;
    c.beginPath();
    c.moveTo(cw * 0.12, ch);
    c.lineTo(cw * 0.12, ch * 0.17);
    c.quadraticCurveTo(cw * 0.12, ch * 0.035, cw * 0.5, ch * 0.035);
    c.lineTo(cw * 0.7, ch * 0.035);
    c.stroke();
    c.fillRect(cw * 0.12 - t * 1.1, ch * 0.93, t * 2.2, ch * 0.07);
    c.beginPath();
    c.roundRect(cw * 0.62, ch * 0.022, cw * 0.34, ch * 0.024, ch * 0.01);
    c.fill();
    c.fillStyle = "#fff1cc";
    c.beginPath();
    c.roundRect(cw * 0.67, ch * 0.044, cw * 0.25, ch * 0.009, ch * 0.004);
    c.fill();
  }

  const PALM = 0.5, CROWN = 0.44, LAMP = 0.43;
  function build() {
    const ratio = Math.min(devicePixelRatio, 2);
    w = canvas.width = Math.round(innerWidth * ratio);
    h = canvas.height = Math.round(innerHeight * ratio);
    backdrop = sheet(w, h, drawBackdrop);
    trunk = sheet(h * 0.13, h * PALM, drawTrunk);
    crown = sheet(h * CROWN, h * CROWN, drawCrown);
    lamp = sheet(h * 0.13, h * LAMP, drawLamp);
    const spot = (colour) => (c, s) => {
      c.fillStyle = fade(c, [[0, colour + "cc"], [0.18, colour + "55"], [1, colour + "00"]], s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      c.fillRect(0, 0, s, s);
    };
    glow = sheet(h * 0.24, h * 0.24, spot("#ffca7a"));
    pool = sheet(256, 256, spot("#ffb878"));
  }

  // Every copy of something that repeats along the road, given how far we have driven.
  function each(spacing, start, travelled, margin, draw) {
    const first = Math.floor((travelled - start - margin) / spacing);
    for (let i = first; ; i++) {
      const x = start + i * spacing - travelled;
      if (x > w + margin) break;
      if (x > -margin) draw(x, i);
    }
  }

  function render(time) {
    const drive = time * SPEED * h;
    g.drawImage(backdrop, 0, 0);

    // Sunlight on the water
    g.fillStyle = "#ffdca6";
    for (let i = 0; i < 15; i++) {
      const y = i / 15;
      const width = h * (0.05 + y * 0.1) * (0.65 + 0.35 * Math.sin(time * 0.9 + i * 2.1));
      g.globalAlpha = 0.6 - y * 0.42;
      g.fillRect(w / 2 - width / 2 + Math.sin(time * 0.6 + i * 1.7) * h * 0.012, h * (HORIZON + 0.004 + y * 0.082), width, Math.max(1, h * 0.0022));
    }
    g.globalAlpha = 1;

    // The spacing keeps one or two palms on screen, whatever its width. Lamps share
    // it and stand halfway between palms, so the two never line up.
    const spacing = (w + h * CROWN) / 1.8;
    const firstPalm = w * 0.17;
    each(spacing, firstPalm, drive, h * 0.4, (x, i) => {
      const size = 1 - 0.1 * (Math.abs(i * 7) % 3) / 2;
      const flip = i % 2 ? -1 : 1;
      g.save();
      g.translate(x, h * (SHORE + 0.004));
      g.scale(size * flip, size);
      g.drawImage(trunk, -trunk.width * 0.22, -trunk.height);
      g.translate(trunk.width * 0.56, -trunk.height);
      g.rotate(Math.sin(time * 0.7 + i * 2) * 0.022);
      g.drawImage(crown, -crown.width / 2, -crown.height / 2);
      g.restore();
    });

    // Kerb and lane markings
    g.fillStyle = "#6b3a78";
    g.fillRect(0, h * ROAD - h * 0.004, w, h * 0.004);
    g.fillStyle = "#e9b48c";
    const dash = h * 0.17;
    each(h * 0.42, 0, drive * 1.5, dash * 1.2, (x) => {
      g.beginPath();
      g.moveTo(x, h * 0.905);
      g.lineTo(x + dash, h * 0.905);
      g.lineTo(x + dash * 1.02, h * 0.9125);
      g.lineTo(x + dash * 0.02, h * 0.9125);
      g.fill();
    });

    each(spacing, firstPalm + spacing / 2, drive, h * 0.4, (x) => {
      const top = h * (ROAD - 0.006) - lamp.height;
      const bulb = x + lamp.width * 0.675;
      g.drawImage(glow, bulb - glow.width / 2, top + lamp.height * 0.05 - glow.height / 2);
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.4;
      g.drawImage(pool, bulb - h * 0.3, h * (ROAD - 0.015), h * 0.6, h * 0.13);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
      g.drawImage(lamp, x - lamp.width * 0.12, top);
    });
  }

  let clock = 0, last;
  function frame(now) {
    // A long gap means the tab was hidden: carry on from where we were.
    if (last !== undefined) clock += Math.min(0.1, Math.max(0, now - last) / 1000);
    last = now;
    if (canvas.offsetParent !== null || canvas.getClientRects().length) render(clock);
    if (!still.matches) requestAnimationFrame(frame);
  }
  build();
  requestAnimationFrame(frame);
  addEventListener("resize", () => { build(); render(clock); });
  still.addEventListener("change", () => { last = undefined; if (!still.matches) requestAnimationFrame(frame); });
})();
