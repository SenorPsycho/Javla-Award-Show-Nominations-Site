// The award show's big moments, on the whole screen: everyone takes their seat, the sign comes
// down, and the host walks up to the lectern. Then, for every award, the host holds up the
// envelope, and when it is opened the seal breaks and the winner's name is shot into the card.
const premiere = (() => {
  const { glow, linear } = casino.tools;
  const { curtains } = gate.tools;
  const { neon } = interludes.tools;
  const { run, seats, crowd, rail, beams, badge, words, lines } = showcase.tools;
  const TURN = Math.PI * 2;
  const GOLD = ["#8a4d16", "#ffdf9f", "#b9772a", "#fff1b8", "#a8651f"];
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const smooth = (v) => v * v * (3 - 2 * v);
  const part = (t, from, long) => smooth(clamp((t - from) / long)); // how far along something is
  // The opening: when everyone sits, the curtains open, the sign is down, the host walks, and talks
  const SEATED = 4.4, OPEN = 6.4, SIGN = 7, WALK = 9.6, STAGE = 11.8, LECTERN = 13.4;
  // The envelope: it comes forward, the seal breaks, the card comes out, the name is shot into it
  const SEAL = 2, FLAP = 2.35, CARD = 3, NAME = 4.7, SHOOT = 1.5, PARTY = 6.4, FILM = 8.6;

  // Where everything stands
  function places(w, h) {
    const upright = w < h;
    return {
      upright, floor: h * 0.815, tall: upright ? Math.min(h * 0.23, w * 0.46) : h * 0.33,
      lectern: upright ? w * 0.74 : w / 2 + Math.min(w * 0.3, h * 0.53), award: upright ? w * 0.34 : w / 2
    };
  }

  // ---------- Things on the stage ----------
  function chandelier(g, x, y, size, t) {
    g.save();
    g.translate(x, 0);
    g.rotate(Math.sin(t * 0.7 + x) * 0.012);
    g.strokeStyle = "#b9772a";
    g.lineWidth = size * 0.03;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, y);
    g.stroke();
    g.translate(0, y);
    glow(g, 0, size * 0.3, size * 1.5, "#ffdf9f", "48");
    for (const [r, low, n] of [[0.34, 0, 5], [0.62, 0.3, 9]]) {
      g.beginPath();
      g.ellipse(0, size * low, size * r, size * r * 0.24, 0, 0, TURN);
      g.lineWidth = size * 0.045;
      g.strokeStyle = linear(g, -size * r, 0, size * r, 0, GOLD);
      g.stroke();
      for (let i = 0; i < n; i++) {
        const k = (i / (n - 1)) * 2 - 1, cx = k * size * r * 0.96, cy = size * low + Math.sqrt(1 - k * k * 0.9) * size * r * 0.22;
        g.fillStyle = "#fff8ea"; // a candle, with a crystal under it
        g.fillRect(cx - size * 0.018, cy - size * 0.13, size * 0.036, size * 0.12);
        g.fillStyle = "#ffd27a";
        g.beginPath();
        g.ellipse(cx, cy - size * 0.17, size * 0.025, size * (0.045 + 0.006 * Math.sin(t * 5 + i * 2)), 0, 0, TURN);
        g.fill();
        g.fillStyle = "#e8dcff";
        g.beginPath();
        for (const [a, b] of [[0, 0.02], [0.028, 0.08], [0, 0.17], [-0.028, 0.08]]) g.lineTo(cx + a * size, cy + b * size);
        g.fill();
      }
    }
    g.restore();
  }
  // The theatre's sign, hanging on two cables. lit: 0 to 1
  function sign(g, w, h, y, t, lit) {
    const upright = w < h, wide = upright ? w * 0.72 : Math.min(w * 0.64, h * 1.04), high = wide * (upright ? 0.72 : 0.45), dot = Math.min(h * 0.0085, w * 0.011);
    const x = w / 2, top = y - high / 2;
    g.fillStyle = "#b9772a";
    for (const side of [-1, 1]) g.fillRect(x + side * wide * 0.36 - h * 0.003, 0, h * 0.006, Math.max(0, top));
    const plate = (grow, r) => { g.beginPath(); g.roundRect(x - wide / 2 - grow, top - grow, wide + grow * 2, high + grow * 2, r); };
    glow(g, x, y, wide * 0.75, "#ff4f93", Math.round(lit * 70).toString(16).padStart(2, "0"));
    plate(dot * 2.6, h * 0.045);
    g.fillStyle = linear(g, x - wide / 2, top, x + wide / 2, top + high, GOLD);
    g.fill();
    plate(0, h * 0.035);
    g.fillStyle = linear(g, 0, top, 0, top + high, ["#3a0f4d", "#1d0b2e"]);
    g.fill();
    g.fillStyle = "#ffffff08";
    g.save();
    g.clip();
    for (let i = 0; i < 24; i++) { g.beginPath(); g.moveTo(x, top + high); g.arc(x, top + high, wide, Math.PI + (i * Math.PI) / 24, Math.PI + ((i + 0.5) * Math.PI) / 24); g.fill(); } // a fan
    g.restore();
    const gap = dot * 3.8, along = Math.round(wide / gap), down = Math.round(high / gap), bulbs = [];
    for (let i = 0; i <= along; i++) bulbs.push([x - wide / 2 + (i / along) * wide, top]);
    for (let i = 1; i < down; i++) bulbs.push([x + wide / 2, top + (i / down) * high]);
    for (let i = along; i >= 0; i--) bulbs.push([x - wide / 2 + (i / along) * wide, top + high]);
    for (let i = down - 1; i > 0; i--) bulbs.push([x - wide / 2, top + (i / down) * high]);
    bulbs.forEach(([bx, by], i) => { // a slow wave of light runs round the frame
      const on = lit * (0.78 + 0.22 * Math.sin(t * 1.6 - (i / bulbs.length) * TURN * 3));
      g.beginPath();
      g.arc(bx, by, dot, 0, TURN);
      g.fillStyle = "#6a3a1c";
      g.fill();
      g.globalAlpha = on;
      g.fillStyle = "#fff3c9";
      g.fill();
      g.globalAlpha = 1;
    });
    if (!lit) return;
    const since = t - SIGN - 1.1;
    g.globalAlpha = clamp(since / 0.5);
    words(g, "WELCOME TO THE", x, top + high * 0.15, high * 0.1, wide, "#ffdf9f");
    g.globalAlpha = 1;
    neon(g, x, top + high * 0.5, high * 0.34, "JÄVLA", since - 0.4);
    neon(g, x, top + high * 0.83, Math.min(high * 0.19, wide * 0.1), "AWARD SHOW 2026", since - 1);
  }
  function envelope(g, x, y, wide, tilt = 0) { // a small closed one
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    const high = wide * 0.62;
    g.fillStyle = "#fff0dc";
    g.fillRect(-wide / 2, -high / 2, wide, high);
    g.strokeStyle = "#b9772a";
    g.lineWidth = wide * 0.035;
    g.strokeRect(-wide / 2, -high / 2, wide, high);
    g.beginPath();
    g.moveTo(-wide / 2, -high / 2);
    g.lineTo(0, high * 0.12);
    g.lineTo(wide / 2, -high / 2);
    g.stroke();
    g.beginPath();
    g.arc(0, high * 0.1, wide * 0.1, 0, TURN);
    g.fillStyle = "#c92a55";
    g.fill();
    g.restore();
  }
  function lectern(g, x, floor, tall, left) { // left: how many envelopes still wait on it
    const wide = tall * 0.5, high = tall * 0.5, top = floor - high;
    g.fillStyle = "#00000060";
    g.beginPath();
    g.ellipse(x, floor, wide * 0.62, tall * 0.035, 0, 0, TURN);
    g.fill();
    g.beginPath();
    for (const [a, b] of [[-0.4, 0], [0.4, 0], [0.3, 1], [-0.3, 1]]) g.lineTo(x + a * wide, top + b * high);
    g.fillStyle = linear(g, x - wide * 0.4, 0, x + wide * 0.4, 0, ["#2a0f4a", "#6d2a8c", "#2a0f4a"]);
    g.fill();
    g.save();
    g.clip();
    g.strokeStyle = "#e0a05a";
    g.lineWidth = tall * 0.008;
    for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(x, floor); g.lineTo(x + Math.cos(Math.PI + (i / 8) * Math.PI) * high * 1.4, floor + Math.sin(Math.PI + (i / 8) * Math.PI) * high * 1.4); g.stroke(); }
    g.restore();
    g.beginPath();
    g.arc(x, top + high * 0.46, tall * 0.085, 0, TURN);
    g.fillStyle = "#1d0b2e";
    g.fill();
    g.lineWidth = tall * 0.014;
    g.strokeStyle = "#ffcb72";
    g.stroke();
    g.font = `${tall * 0.1}px Anton, Impact, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#ffcb72";
    g.fillText("J", x, top + high * 0.47);
    for (let i = 0; i < left; i++) { // the pile
      const y = top - tall * 0.012 * (i + 1);
      g.fillStyle = i % 2 ? "#fff0dc" : "#f0d9bd";
      g.fillRect(x + wide * 0.02 + ((i * 7) % 3) * tall * 0.006, y, wide * 0.36, tall * 0.011);
    }
    g.fillStyle = linear(g, x - wide / 2, 0, x + wide / 2, 0, GOLD);
    g.fillRect(x - wide * 0.47, top, wide * 0.94, tall * 0.035);
    g.fillRect(x - wide * 0.36, floor - tall * 0.03, wide * 0.72, tall * 0.03);
    g.strokeStyle = "#12061b"; // a microphone on a bent neck
    g.lineWidth = tall * 0.016;
    g.beginPath();
    g.moveTo(x - wide * 0.34, top);
    g.quadraticCurveTo(x - wide * 0.36, top - tall * 0.13, x - wide * 0.2, top - tall * 0.15);
    g.stroke();
    g.beginPath();
    g.ellipse(x - wide * 0.17, top - tall * 0.155, tall * 0.035, tall * 0.024, 0.3, 0, TURN);
    g.fillStyle = "#4b3d58";
    g.fill();
  }
  function camera(g, w, h, t) { // the television crane, in front of everything
    const size = h * 0.1, x = w * 0.13 + Math.sin(t * 0.35) * w * 0.02, y = h * 0.6 + Math.sin(t * 0.5) * h * 0.02;
    g.strokeStyle = g.fillStyle = "#0b0413";
    g.lineWidth = h * 0.014;
    g.beginPath();
    g.moveTo(-w * 0.02, h * 0.95);
    g.lineTo(x, y);
    g.stroke();
    g.lineWidth = h * 0.005;
    g.beginPath();
    g.moveTo(-w * 0.02, h * 0.88);
    g.lineTo(x, y - size * 0.2);
    g.stroke();
    g.save();
    g.translate(x, y);
    g.rotate(-0.1 + Math.sin(t * 0.4) * 0.05);
    g.beginPath();
    g.roundRect(-size * 0.5, -size * 0.55, size, size * 0.6, size * 0.08);
    g.roundRect(size * 0.45, -size * 0.42, size * 0.45, size * 0.34, size * 0.05);
    g.fill();
    g.beginPath();
    for (const dx of [-0.22, 0.26]) { g.moveTo(dx * size + size * 0.2, -size * 0.7); g.arc(dx * size, -size * 0.7, size * 0.2, 0, TURN); }
    g.fill();
    g.fillStyle = "#ff5470"; // on air
    g.beginPath();
    g.arc(size * 0.34, -size * 0.44, size * 0.05, 0, TURN);
    g.fill();
    g.restore();
  }
  function confetti(g, w, h, since, x, spread, low) { // gold paper, thrown up and drifting down
    if (since < 0 || since > 5) return;
    for (let i = 0; i < 90; i++) {
      const a = (i * 2.399) % 1, b = (i * 7.13) % 1, way = ((i * 0.618) % 1) * 2 - 1, k = since - b * 0.5;
      if (k < 0) continue;
      const px = x + way * spread * (1 - Math.exp(-k * 2)) + Math.sin(k * 3 + i) * h * 0.012, py = low - (1 - Math.exp(-k * 2.6)) * h * (0.35 + a * 0.5) + k * k * h * (0.035 + b * 0.03);
      g.save();
      g.translate(px, py);
      g.rotate(k * 3 + i);
      g.scale(1, Math.cos(k * 6 + i));
      g.globalAlpha = clamp((5 - since) / 1.2);
      g.fillStyle = ["#ffcb72", "#fff1b8", "#ff6fae", "#d99a4e"][i % 4];
      g.fillRect(-h * 0.006, -h * 0.004, h * 0.012, h * 0.008);
      g.restore();
    }
  }
  function bubble(g, w, h, x, y, text, k) { // the tail points down at x, y
    if (k <= 0) return;
    const size = Math.max(h * 0.026, Math.min(w * 0.044, h * 0.03)), room = Math.min(w * 0.6, h * 0.5);
    const said = lines(g, text, size, room);
    const wide = Math.max(...said.map((l) => g.measureText(l).width)) + size * 1.6, high = said.length * size * 1.3 + size * 0.9;
    const left = Math.min(w - wide - size * 0.5, Math.max(size * 0.5, x - wide * 0.5));
    g.save();
    g.globalAlpha *= clamp(k);
    g.translate(0, (1 - clamp(k)) * size);
    g.fillStyle = "#fff8ea";
    g.beginPath();
    g.roundRect(left, y - high - size * 0.6, wide, high, size * 0.5);
    g.fill();
    g.beginPath();
    for (const p of [[x - size * 0.4, y - size * 0.7], [x + size * 0.5, y - size * 0.7], [x, y]]) g.lineTo(...p);
    g.fill();
    g.fillStyle = "#1d0b2e";
    g.textAlign = "center";
    g.textBaseline = "middle";
    said.forEach((l, i) => g.fillText(l, left + wide / 2, y - high - size * 0.6 + size * (1.1 + i * 1.3)));
    g.restore();
  }
  const dark = (g, w, h, k) => { if (k > 0) { g.fillStyle = `rgba(13, 4, 22, ${k})`; g.fillRect(0, 0, w, h); } };
  const rightHand = ({ tall }) => tall * 0.27;

  // ---------- Welcome to the Jävla Award Show ----------
  function welcome({ canvas, get, clock, going }) {
    run(canvas, {
      clock, going, left: () => null, hall: "gala",
      sounds: [[0.4, () => sound.crowd(SEATED + 0.6)], [SEATED + 0.4, () => sound.roll(OPEN - SEATED - 0.5)], [OPEN, sound.whoosh], [SIGN + 1, sound.fanfare], [WALK, () => sound.crowd(LECTERN - WALK + 1.4)]],
      paint(g, w, h, t, { hall, drape, top }) {
        const { players, host, awards } = get(), people = players.filter((p) => p !== host);
        const at = places(w, h), { floor, tall, upright } = at, low = h * 0.87;
        const open = part(t, OPEN, 1.7);
        g.drawImage(hall, 0, 0);
        if (!upright) for (const side of [-1, 1]) chandelier(g, w / 2 + side * Math.min(w * 0.42, h * 0.76), h * 0.2, h * 0.11, t);
        const down = clamp((t - SIGN) / 1.3), fall = down < 1 ? 1 - (1 - down) ** 3 : 1;
        sign(g, w, h, h * (upright ? 0.33 : 0.345) - (1 - fall) * h * 0.75, t, part(t, SIGN + 0.9, 0.5));
        confetti(g, w, h, t - SIGN - 1.2, w / 2, Math.min(w * 0.5, h * 0.9), floor);
        lectern(g, at.lectern, floor, tall, awards);

        // The host comes up from the seats, climbs the steps, and crosses to the lectern
        if (host && t > WALK) {
          const climb = clamp((t - WALK) / (STAGE - WALK)), cross = part(t, STAGE, LECTERN - STAGE);
          const walking = t < LECTERN, size = tall * (1.12 - 0.12 * climb);
          const x = w / 2 + (at.lectern - w / 2) * cross, y = h * 1.02 + (floor - h * 0.006 - h * 1.02) * climb;
          const wave = t > STAGE && t < LECTERN + 1.6, talks = t > LECTERN + 0.5 && t < LECTERN + 5.5;
          cast.draw(g, x, y, size, host, {
            back: climb < 1, step: walking ? Math.sin(t * 9) * 0.1 : 0, bob: walking ? Math.abs(Math.sin(t * 9)) * 0.02 : 0.006 * Math.sin(t * 2),
            l: wave ? [-0.3, -0.12 + Math.sin(t * 9) * 0.05] : null, talk: talks
          }, t);
          if (cross > 0.55) lectern(g, at.lectern, floor, tall, awards);
        }
        beams(g, w, h, t, w / 2 + (at.lectern - w / 2) * part(t, STAGE, LECTERN - STAGE), floor, h * 0.16);
        curtains(g, w, h, drape, open, t, low);
        if (t < OPEN + 0.5) { // the lights go down, and two spotlights look for the middle
          dark(g, w, h, 0.5 * part(t, SEATED - 0.4, 1) * (1 - open));
          const hunt = part(t, SEATED, 0.6) * (1 - open);
          if (hunt) for (const side of [-1, 1]) {
            const calmDown = 1 - part(t, SEATED + 0.6, 1.4), sx = w / 2 + side * Math.cos((t - SEATED) * 2.2) * Math.min(w * 0.36, h * 0.6) * calmDown, sy = h * 0.5 + Math.sin((t - SEATED) * 3) * h * 0.1 * calmDown;
            g.globalAlpha = hunt;
            glow(g, sx, sy, h * 0.24, "#fff1b8", "b0");
            g.globalAlpha = 1;
          }
        }
        g.drawImage(top, 0, 0);

        // Everyone walks down the aisle to the front row
        if (t < SEATED + 0.4) {
          const rest = seats(w, h, people), came = (i) => clamp((t - 0.3 - (i / people.length) * 1.3) / 2.5);
          const order = people.map((p, i) => ({ p, i, k: came(i) })).sort((a, b) => b.k - a.k);
          rail(g, w, h);
          for (const { p, i, k } of order) {
            const [x, y, size] = rest[i], far = 1 - smooth(k), side = i % 2 ? 1 : -1;
            const from = [w / 2 + side * Math.min(w * 0.3, h * 0.45) + (x - w / 2) * 0.3, h * 1.75, h * 0.85];
            g.save();
            if (k === 1) { g.beginPath(); g.rect(0, 0, w, low); g.clip(); }
            cast.draw(g, x + (from[0] - x) * far, y + (from[1] - y) * far ** 1.4 - Math.sin(far * Math.PI) * h * 0.04, size + (from[2] - size) * far ** 1.4, p, { back: true, step: k < 1 ? Math.sin(t * 9 + i * 2) * 0.1 : 0, bob: k < 1 ? Math.abs(Math.sin(t * 9 + i * 2)) * 0.025 : 0 }, t + i);
            g.restore();
          }
        } else crowd(g, w, h, t, people, Math.max(clamp((t - SIGN - 1) * 2) * clamp(SIGN + 2.6 - t), clamp((t - WALK) * 2) * clamp((LECTERN + 1.2 - t) * 1.5)));

        if (!upright) camera(g, w, h, t);
        const k = part(t, WALK + 0.3, 0.5) * (1 - part(t, LECTERN + 1, 0.5)); // who is that?
        if (host && k) {
          g.globalAlpha = k;
          badge(g, `YOUR HOST: ${host.name.toUpperCase()}`, w / 2, h * 0.935, upright ? w * 0.055 : h * 0.036, 1);
          g.globalAlpha = 1;
        }
        const talk = t - LECTERN - 0.5;
        const say = [[0, "Good evening, Jävla!"], [2.3, `${awards} awards. ${awards} sealed envelopes.`], [5, "Not even I know who won. Ready?"]].findLast(([from]) => talk >= from);
        if (host && say) bubble(g, w, h, at.lectern, floor - tall * 1.3, say[1], (talk - say[0]) / 0.3);
        dark(g, w, h, 1 - clamp(t / 0.7));
      }
    });
  }

  // ---------- One award ----------
  // The card's bullet holes: the name, drawn small, with every dot of it a hole
  function card(g, x, y, wide, { cols, rows, holes }, shot) {
    const head = wide * 0.13, edge = wide * 0.035, cell = (wide - edge * 2) / cols, high = head + rows * cell + edge * 2;
    g.save();
    g.translate(x - wide / 2, y - high / 2);
    g.shadowColor = "#000000a0";
    g.shadowBlur = wide * 0.04;
    g.fillStyle = linear(g, 0, 0, 0, high, ["#fffaf0", "#ffe9c9"]);
    g.fillRect(0, 0, wide, high);
    g.shadowBlur = 0;
    g.shadowColor = "#0000";
    g.lineWidth = wide * 0.008;
    g.strokeStyle = "#b9772a";
    g.strokeRect(edge * 0.5, edge * 0.5, wide - edge, high - edge);
    g.font = `${wide * 0.052}px Anton, Impact, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#a01c40";
    g.fillText("AND THE AWARD GOES TO", wide / 2, head * 0.62 + edge * 0.4);
    const some = holes.slice(0, Math.ceil(holes.length * shot));
    for (const [r, fill] of [[0.62, "#c9965a"], [0.5, "#1d0b2e"]]) {
      g.beginPath();
      for (const hole of some) {
        const hx = edge + (hole.x + 0.5) * cell, hy = head + edge + (hole.y + 0.5) * cell;
        g.moveTo(hx + r * cell, hy);
        g.arc(hx, hy, r * cell, 0, TURN);
      }
      g.fillStyle = fill;
      g.fill();
    }
    g.restore();
  }
  // The big envelope from the back. flap: 1 shut, -1 wide open
  function big(g, x, y, wide, { flap, seal, inside }) {
    const high = wide * 0.62, L = x - wide / 2, T = y - high / 2, tip = high * 0.62;
    const paper = (fill, ...points) => {
      g.beginPath();
      for (const p of points) g.lineTo(...p);
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      g.lineWidth = wide * 0.005;
      g.strokeStyle = "#b9772a";
      g.stroke();
    };
    const lid = () => paper(linear(g, 0, T, 0, T + tip * flap, flap > 0 ? ["#fff8ea", "#f0d3a8"] : ["#a01c40", "#6b1030"]), [L, T], [L + wide, T], [x, T + tip * flap]);
    g.save();
    g.shadowColor = "#00000090";
    g.shadowBlur = wide * 0.05;
    paper("#7a1438", [L, T], [L + wide, T], [L + wide, T + high], [L, T + high]); // its lining
    g.restore();
    if (flap <= 0) lid();
    inside();
    paper("#f6dfbe", [L, T], [x, T + high * 0.56], [L, T + high]);
    paper("#f6dfbe", [L + wide, T], [x, T + high * 0.56], [L + wide, T + high]);
    paper("#ffefd6", [L, T + high], [x, T + high * 0.46], [L + wide, T + high]);
    if (flap > 0) lid();
    if (seal < 1) for (const side of [-1, 1]) { // red wax, which cracks in two
      const r = wide * 0.085, away = seal * seal;
      g.save();
      g.globalAlpha = 1 - clamp(seal * 1.6 - 0.6);
      g.translate(x + side * away * wide * 0.22, T + tip * 0.96 + away * high * 0.9 - Math.sin(seal * Math.PI) * high * 0.08);
      g.rotate(side * seal * 1.6);
      g.beginPath();
      for (const [a, b] of [[0, -1.3], [0.12 * side * seal * 4, -0.4], [-0.1 * side * seal * 4, 0.2], [0, 1.3], [side * 1.4, 1.3], [side * 1.4, -1.3]]) g.lineTo(a * r, b * r);
      g.clip();
      g.beginPath();
      for (let i = 0; i < 40; i++) { const a = (i / 40) * TURN, d = r * (1 + 0.06 * Math.sin(i * 2.4)); g.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
      g.fillStyle = "#c92a55";
      g.fill();
      g.beginPath();
      g.arc(0, 0, r * 0.74, 0, TURN);
      g.lineWidth = r * 0.08;
      g.strokeStyle = "#7a1438";
      g.stroke();
      g.font = `${r}px Anton, Impact, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "#ffd9e2";
      g.fillText("J", 0, r * 0.06);
      g.restore();
    }
  }

  // get: what is true right now: { players, host, winner } (winner once the envelope is open)
  // award: { name, description, penalty, prop, number, of }. opened: seconds since it was opened, or null
  function award({ canvas, get, award, clock, opened, going }) {
    let holes = null, shots = 0;
    const SHOTS = 17;
    const since = () => { const s = opened(); return s === null ? -1 : s; };
    const due = [[0.1, sound.whoosh], [0.9, () => sound.roll(NAME - 1.2)], [SEAL, sound.lever], [CARD, sound.whoosh]];
    const first = award.number === 1;
    run(canvas, {
      clock, going, hall: "gala",
      left: () => (calm.matches ? opened() : since() >= FILM ? since() - FILM : null),
      sounds: [[0.2, sound.whoosh], [0.9, sound.win]],
      paint(g, w, h, t, { hall, top }) {
        const { players, host, winner } = get(), e = calm.matches ? -1 : since();
        const at = places(w, h), { floor, tall, upright } = at, unit = tall / (upright ? 150 : 130);
        while (due.length && e >= due[0][0]) { const [when, play] = due.shift(); if (e < when + 0.3) play(); }
        g.drawImage(hall, 0, 0);
        if (!upright) for (const side of [-1, 1]) chandelier(g, w / 2 + side * Math.min(w * 0.42, h * 0.76), h * 0.2, h * 0.11, t);
        if (first && t < 1) sign(g, w, h, h * (upright ? 0.33 : 0.345) - t * t * h * 0.9, t + 30, 1); // makes room for the name
        beams(g, w, h, t, at.award, floor, unit * 50);

        // The award, turning its light on
        const shown = part(t, 0.3, 0.8);
        g.save();
        g.translate(at.award, floor - 74 * unit);
        g.scale(unit, unit);
        g.save();
        g.translate(0, -38);
        g.rotate(t * 0.1);
        for (let i = 0; i < 12; i++) {
          g.rotate(TURN / 12);
          g.globalAlpha = 0.14 * shown;
          g.fillStyle = "#ffdf9f";
          g.beginPath();
          for (const p of [[0, 0], [-12, -92], [12, -92]]) g.lineTo(...p);
          g.fill();
        }
        g.restore();
        glow(g, 0, -38, 75, "#ffcb72", "60");
        saleroom.pedestal(g, 0, award.prop, t);
        g.restore();

        // The host, with the envelope in hand
        if (host) {
          const gone = e >= 0, cheers = e > PARTY && winner;
          cast.draw(g, at.lectern, floor - h * 0.006, tall, host, { bob: 0.006 * Math.sin(t * 2), talk: !gone && t > 1.4 && t < 4.6, r: gone ? null : [0.27, 0.12 + Math.sin(t * 1.8) * 0.012], l: [-0.2, 0.44], cheer: cheers ? 0.8 : 0, sad: e > PARTY && !winner }, t);
          lectern(g, at.lectern, floor, tall, award.of - award.number);
          if (!gone) envelope(g, at.lectern + rightHand(at), floor - tall * 0.9, tall * 0.34, -0.08 + Math.sin(t * 1.8) * 0.03);
        }
        g.drawImage(top, 0, 0);

        // What it is called
        const wide = w * (upright ? 0.9 : 0.74), size = upright ? w * 0.118 : Math.min(h * 0.11, w * 0.095, (w * 1.3) / award.name.length), y = h * (upright ? 0.225 : 0.245);
        const fade = 1 - part(e, 0, 0.7);
        g.globalAlpha = fade;
        if (fade) {
          badge(g, `AWARD ${award.number} OF ${award.of}`, w / 2, h * 0.155, h * 0.022 * (upright ? 0.85 : 1), clamp((t - 0.5) / 0.35));
          const name = lines(g, award.name.toUpperCase(), size, wide);
          name.forEach((line, i) => neon(g, w / 2, y + i * size * 1.12, size, line, t - 0.7 - i * 0.3));
          const below = y + (name.length - 1) * size * 1.12 + size * 0.86, small = size * (upright ? 0.42 : 0.34);
          g.globalAlpha = fade * clamp((t - 1.6) / 0.5);
          words(g, award.description, w / 2, below, small, wide, "#ffdf9f");
          if (award.penalty) words(g, `The winner has to ${award.penalty}.`, w / 2, below + lines(g, award.description, small, wide).length * small * 1.3, small, wide, "#ff9db8");
          g.globalAlpha = 1;
          if (host && e < 0 && t > 1.4) bubble(g, w, h, at.lectern, floor - tall * 1.27, "And the award goes to\u2026", (t - 1.4) / 0.3);
        }
        g.globalAlpha = 1;
        crowd(g, w, h, t, players.filter((p) => p !== host), winner ? clamp((e - PARTY) * 3) : 0);
        if (!upright) camera(g, w, h, t);
        if (!first) { // the picture opens up in a circle, around the envelope
          const k = part(t, 0, 0.9);
          if (k < 1) {
            g.beginPath();
            g.rect(0, 0, w, h);
            g.arc(at.lectern, floor - tall * 0.8, k * Math.hypot(w, h), 0, TURN, true);
            g.fillStyle = "#12061b";
            g.fill("evenodd");
          }
        }
        if (e < 0) return;

        // ---------- The envelope ----------
        dark(g, w, h, 0.72 * part(e, 0, 0.9));
        const come = part(e, 0, 1), mx = w / 2, my = h * 0.5, full = Math.min(w * 0.82, h * 0.8);
        const sx = at.lectern + rightHand(at), sy = floor - tall * 0.9;
        const shake = e > 1.1 && e < SEAL ? Math.sin(e * 46) * 0.008 * (e - 1.1) : 0;
        const drop = part(e, CARD + 0.75, 0.8), slide = part(e, CARD, 0.9), grow = part(e, CARD + 0.7, 0.7);
        const ew = tall * 0.34 + (full - tall * 0.34) * come, name = winner?.name || "Nobody";
        holes ||= { name, ...cells(name) };
        if (holes.name !== name) holes = { name, ...cells(name) };
        if (holes.sorted !== true) { holes.holes.sort((a, b) => a.spray - b.spray); holes.sorted = true; }
        const shot = clamp((e - NAME) / SHOOT), fired = Math.floor(shot * SHOTS);
        if (fired > shots) { if (fired - shots < 4) sound.shot(); shots = fired; }
        glow(g, mx, my, h * 0.55, "#ffcb72", Math.round(60 * come).toString(16).padStart(2, "0"));
        const cardWide = ew * 0.9 + (Math.min(w * 0.94, h * 1.05) - ew * 0.9) * grow;
        const high = ew * 0.62, cy = my + high * 0.02 - slide * high * 0.75 + grow * high * 0.73;
        const inside = () => { if (e > FLAP) card(g, mx, cy, cardWide, holes, shot); };
        if (drop < 1) {
          g.save();
          g.translate(sx + (mx - sx) * come, sy + (my - sy) * come - Math.sin(come * Math.PI) * h * 0.06 + drop * h);
          g.rotate(-0.08 * (1 - come) + shake);
          const out = drop > 0;
          big(g, 0, 0, ew, { flap: Math.cos(part(e, FLAP, 0.6) * Math.PI), seal: clamp((e - SEAL) / 0.8), inside: () => { if (out) return; g.save(); g.beginPath(); g.rect(-w, -h, w * 2, h + high / 2 - 1); g.clip(); g.translate(-mx, -my); inside(); g.restore(); } });
          g.restore();
        }
        if (drop > 0) inside();
        if (winner && e > PARTY) confetti(g, w, h, e - PARTY, mx, Math.min(w * 0.55, h), h * 0.92);
        if (e > PARTY && !holes.told) { holes.told = true; if (e < PARTY + 0.3) { if (winner) { sound.fanfare(); sound.crowd(5.5); } else sound.lose(); } }
      }
    });
  }
  return { welcome, award, FILM };
})();
