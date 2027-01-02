// The auction's big moments, on the whole screen: the title, and every award being presented.
// The curtains open, the award comes up through the stage under a cloth, and the auctioneer
// pulls it off. Then it waits there until the host opens the bidding.
const showcase = (() => {
  const { glow, sheet, room, fit, linear } = casino.tools;
  const { curtains, velvet, swags, cloth } = gate.tools;
  const { neon } = interludes.tools;
  const { auctioneer, pedestal } = saleroom;
  const TURN = Math.PI * 2;
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const smooth = (v) => v * v * (3 - 2 * v);
  const LEAVES = 0.9; // seconds
  // When each thing happens in a presentation
  const OPEN = 1.5, RISE = 2.3, PULL = 4.4, NAME = 5.1, WORDS = 6, RULE = 6.5;
  let playing = 0;

  function lines(g, text, size, width) { // breaks a name over as few lines as fit
    g.font = `${size}px Anton, Impact, sans-serif`;
    const out = [""];
    for (const word of text.split(" ")) {
      const longer = `${out.at(-1)} ${word}`.trim();
      if (out.at(-1) && g.measureText(longer).width + longer.length * size * 0.05 > width) out.push(word); else out[out.length - 1] = longer;
    }
    return out;
  }
  function words(g, text, x, y, size, width, colour) {
    for (const [i, line] of lines(g, text, size, width).entries()) {
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineJoin = "round";
      g.lineWidth = size * 0.22;
      g.strokeStyle = "#1d0b2e";
      g.strokeText(line, x, y + i * size * 1.25);
      g.fillStyle = colour;
      g.fillText(line, x, y + i * size * 1.25);
    }
  }
  const badge = (g, text, x, y, size, k) => {
    g.save();
    g.translate(x, y);
    g.scale(1 + (1 - k) * 0.6, 1 + (1 - k) * 0.6);
    g.globalAlpha *= k;
    g.font = `${size}px Anton, Impact, sans-serif`;
    const w = g.measureText(text).width + size * 1.6;
    g.beginPath();
    g.roundRect(-w / 2, -size * 0.85, w, size * 1.7, size * 0.2);
    g.fillStyle = "#1d0b2ef0";
    g.fill();
    g.lineWidth = size * 0.1;
    g.strokeStyle = "#d99a4e";
    g.stroke();
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#ffcb72";
    g.fillText(text, 0, size * 0.04);
    g.restore();
  };

  // Runs a full screen scene. left: seconds since the next part began, or null before that.
  function run(canvas, { clock, left, going, sounds = [], paint, hall = "auction" }) {
    const mine = ++playing;
    let g, w, h, made;
    const size = () => {
      g = fit(canvas);
      w = canvas.width;
      h = canvas.height;
      made = { hall: sheet(w, h, room[hall]), drape: sheet(Math.round(w < h ? w * 0.09 : Math.max(h * 0.16, w * 0.13)), h, velvet), top: sheet(w, h, swags) };
    };
    size();
    addEventListener("resize", size);
    const due = sounds.filter(([at]) => at > clock() - 0.3);
    canvas.hidden = false;
    (function frame() {
      const out = left();
      if (mine !== playing || !going() || out >= LEAVES || (calm.matches && out !== null)) {
        removeEventListener("resize", size);
        if (mine === playing) { canvas.hidden = true; canvas.style.opacity = ""; }
        return;
      }
      canvas.style.opacity = out === null ? "" : 1 - smooth(clamp(out / LEAVES));
      const t = Math.max(0, clock());
      while (due.length && t >= due[0][0]) due.shift()[1]();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.clearRect(0, 0, w, h);
      paint(g, w, h, calm.matches ? 20 : t, made);
      requestAnimationFrame(frame);
    })();
  }

  // Where the front row sits: [x, y, size] for each
  function seats(w, h, people) {
    const n = people.length, rows = w < h && n > 7 ? 2 : 1, per = Math.ceil(n / rows) || 1;
    const tall = Math.min(h * 0.17, (w * 0.96) / per / 0.66);
    return people.map((_, i) => {
      const r = Math.floor(i / per), many = Math.min(per, n - r * per);
      return [w / 2 + ((i % per) - (many - 1) / 2) * tall * 0.74, h * 0.87 + tall * 0.42 - (rows - 1 - r) * tall * 0.34, tall];
    });
  }
  // The front row, behind a rail. Now and then one of them turns round.
  function crowd(g, w, h, t, people, cheer) {
    const turning = (Math.floor(t / 2.8) * 7) % people.length, beat = (t % 2.8) / 2.8, places = seats(w, h, people);
    people.forEach((p, i) => {
      const facing = !cheer && i === turning && beat > 0.2 && beat < 0.8, [x, y, tall] = places[i];
      cast.draw(g, x, y, tall, p, { back: !facing, cheer: cheer * (0.75 + 0.25 * Math.sin(t * 8 + i)), bob: 0.008 * Math.sin(t * 1.6 + i) + cheer * 0.03 * Math.abs(Math.sin(t * 7 + i)) }, t + i);
    });
    rail(g, w, h);
  }
  function rail(g, w, h) {
    const y = h * 0.87;
    g.fillStyle = linear(g, 0, y, 0, h, ["#4a1440", "#1a0826"]);
    g.fillRect(0, y, w, h - y);
    g.fillStyle = linear(g, 0, y, 0, y + h * 0.012, ["#fff1b8", "#d99a4e", "#7a3a1c"]);
    g.fillRect(0, y, w, h * 0.012);
  }
  function beams(g, w, h, t, x, y, wide) { // two soft spotlights that settle on one place
    for (const side of [-1, 1]) {
      const from = w / 2 + side * Math.min(w * 0.45, h * 0.7), to = x + Math.sin(t * 0.3 + side) * wide * 0.15;
      g.fillStyle = linear(g, 0, 0, 0, y, ["#fff1b83a", "#ffdf9f18", "#ffdf9f00"]);
      g.beginPath();
      for (const [px, py] of [[from - h * 0.01, 0], [from + h * 0.01, 0], [to + wide, y], [to - wide, y]]) g.lineTo(px, py);
      g.fill();
    }
  }
  function seller(g, host, x, y, scale, swing, t, talking) {
    g.save();
    g.translate(x, y);
    g.scale(scale, scale);
    auctioneer(g, 0, swing, { host, t, talking });
    g.restore();
  }

  // ---------- AUCTION ----------
  function title({ canvas, people, host, clock, going }) {
    run(canvas, {
      clock, going, left: () => null,
      sounds: [[0.5, sound.gavel], [1.1, sound.fanfare]],
      paint(g, w, h, t, { drape, top }) {
        const upright = w < h, y = h * (upright ? 0.235 : 0.27);
        g.fillStyle = "#12061b";
        g.fillRect(0, 0, w, h);
        curtains(g, w, h, drape, 0, t, h * 0.87);
        beams(g, w, h, t, w / 2, h * 0.5, h * 0.3);
        g.drawImage(top, 0, 0);
        glow(g, w / 2, y, h * 0.5, "#ffb35c", "50");
        neon(g, w / 2, y, Math.min(h * 0.2, w * 0.24), "AUCTION", t - 0.4);
        if (!upright) {
          const knock = t > 0.3 && t < 1.2 ? Math.abs(Math.sin((t - 0.3) * 7)) : 0.5 + 0.05 * Math.sin(t * 1.8);
          seller(g, host, w / 2 + Math.min(w * 0.42, h * 0.78), h * 0.675, h * 0.0026, knock, t, false);
        }
        crowd(g, w, h, t, people, 0);
      }
    });
  }

  // ---------- One award ----------
  // lot: { name, description, penalty, prop, number, of }
  function present({ canvas, people, host, lot, clock, left, going }) {
    const dust = Array.from({ length: 34 }, (_, i) => ({ a: (i * 2.399) % TURN, far: 0.4 + ((i * 7) % 10) / 12, spin: 3 + (i % 5) }));
    run(canvas, {
      clock, left, going,
      sounds: [[0.25, sound.gavel], [OPEN, sound.whoosh], [RISE, () => sound.engine(1.6)], [PULL, sound.whoosh], [PULL + 0.35, sound.fanfare], ...(lot.penalty ? [[RULE, sound.gavel]] : [])],
      paint(g, w, h, t, { hall, drape, top }) {
        const upright = w < h, unit = Math.min(h * (upright ? 0.0025 : 0.0029), w * 0.0052);
        const x = w * (upright ? 0.4 : 0.5), floor = h * 0.815;
        const risen = smooth(clamp((t - RISE) / 1.7)), off = clamp((t - PULL) / 0.9), lit = smooth(clamp((t - PULL - 0.2) / 0.6));
        g.drawImage(hall, 0, 0);
        g.fillStyle = `rgba(18, 6, 27, ${0.5 - 0.2 * lit})`; // the lights go down for the award
        g.fillRect(0, 0, w, h);
        beams(g, w, h, t, x, floor, unit * 62);

        // The award comes up through a trapdoor
        g.fillStyle = "#12061bd0";
        g.beginPath();
        g.ellipse(x, floor, unit * 48, unit * 7, 0, 0, TURN);
        g.fill();
        g.save();
        g.beginPath();
        g.rect(0, 0, w, floor + unit * 4);
        g.clip();
        g.translate(x, floor - 74 * unit + (1 - risen) * 165 * unit);
        g.scale(unit, unit);
        if (lit) {
          g.save();
          g.translate(0, -38);
          g.rotate(t * 0.12);
          for (let i = 0; i < 12; i++) { // rays behind it
            g.rotate(TURN / 12);
            g.globalAlpha = 0.16 * lit;
            g.fillStyle = "#ffdf9f";
            g.beginPath();
            g.moveTo(0, 0);
            g.lineTo(-13, -105);
            g.lineTo(13, -105);
            g.fill();
          }
          g.restore();
          glow(g, 0, -38, 80, "#ffcb72", Math.round(lit * 120).toString(16).padStart(2, "0"));
        }
        pedestal(g, 0, off > 0.1 ? lot.prop : null, t);
        g.restore();
        if (off < 1 && risen > 0) { // the cloth is drawn apart, so it can fly out of the trapdoor's frame
          g.save();
          if (!off) { g.beginPath(); g.rect(0, 0, w, floor + unit * 4); g.clip(); }
          g.translate(x, floor - 74 * unit + (1 - risen) * 165 * unit);
          cloth(g, 0, -42 * unit, 46 * unit, 12 * unit, t, off);
          g.restore();
        }
        const burst = t - PULL - 0.25;
        if (burst > 0 && burst < 2.6) for (const d of dust) { // gold dust off the cloth
          const reach = (1 - Math.exp(-burst * 2.4)) * d.far * unit * 130;
          g.save();
          g.translate(x + Math.cos(d.a) * reach, floor - 112 * unit + Math.sin(d.a) * reach * 0.8 + burst * burst * unit * 16);
          g.rotate(burst * d.spin);
          g.globalAlpha = clamp((2.6 - burst) / 1.2);
          g.fillStyle = d.spin % 2 ? "#ffcb72" : "#fff1b8";
          g.fillRect(-unit * 1.6, -unit * 1.6, unit * 3.2, unit * 3.2);
          g.restore();
        }

        // The auctioneer knocks for silence, then talks it up
        const knock = t < 1.1 ? 0.3 + 0.7 * Math.abs(Math.sin(t * 7)) : 0.55 + 0.06 * Math.sin(t * 1.8) + 0.35 * clamp(1 - Math.abs(t - PULL) * 3);
        const su = unit * (upright ? 0.72 : 1);
        seller(g, host, w * (upright ? 0.83 : 0.5) + (upright ? 0 : Math.min(w * 0.3, h * 0.52)), floor - 78 * su, su, knock, t, t > NAME && t < NAME + 3);

        curtains(g, w, h, drape, smooth(clamp((t - OPEN) / 1.5)), t, h * 0.87);
        g.drawImage(top, 0, 0);

        // The words
        const wide = w * (upright ? 0.9 : 0.72), y = h * (upright ? 0.235 : 0.265);
        const size = upright ? w * 0.125 : Math.min(h * 0.115, w * 0.1);
        const away = smooth(clamp((t - OPEN) / 0.8)); // the number starts on the curtain, then moves up
        const number = clamp((t - 0.2) / 0.35);
        if (number) badge(g, `LOT ${lot.number} OF ${lot.of}`, w / 2, h * (0.42 - 0.25 * away), h * (0.05 - 0.028 * away) * (upright ? 0.8 : 1), number);
        const name = lines(g, lot.name.toUpperCase(), size, wide);
        name.forEach((line, i) => { if (t > NAME) neon(g, w / 2, y + i * size * 1.12, size, line, t - NAME - i * 0.3); });
        const below = y + (name.length - 1) * size * 1.12 + size * 0.88;
        g.globalAlpha = clamp((t - WORDS) / 0.5);
        if (g.globalAlpha) words(g, lot.description, w / 2, below, size * (upright ? 0.44 : 0.36), wide, "#ffdf9f");
        if (lot.penalty && t > RULE) { // stamped on
          const k = clamp((t - RULE) / 0.25), s = upright ? w * 0.052 : h * 0.032;
          g.globalAlpha = k;
          g.save();
          g.translate(upright ? w * 0.5 : w / 2 - Math.min(w * 0.3, h * 0.5), upright ? below + size * 0.95 : h * 0.56);
          g.rotate(upright ? -0.03 : -0.12);
          g.scale(1 + (1 - k) * 1.5, 1 + (1 - k) * 1.5);
          g.font = `${s}px Anton, Impact, sans-serif`;
          const rule = `HAS TO ${lot.penalty.toUpperCase()}`, pw = Math.max(g.measureText(rule).width, s * 6) + s * 1.6;
          g.fillStyle = "#a01c40";
          g.fillRect(-pw / 2, -s * 1.5, pw, s * 3);
          g.lineWidth = s * 0.11;
          g.strokeStyle = "#fff0dc";
          g.strokeRect(-pw / 2 + s * 0.25, -s * 1.25, pw - s * 0.5, s * 2.5);
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillStyle = "#fff0dc";
          g.fillText("THE WINNER", 0, -s * 0.52);
          g.fillText(rule, 0, s * 0.62);
          g.restore();
        }
        g.globalAlpha = 1;
        crowd(g, w, h, t, people, clamp((t - PULL - 0.3) * 3) * clamp((PULL + 2.6 - t) * 2));
      }
    });
  }

  // Between two lots the curtains close over the sale. Whatever comes next starts behind them.
  function close({ canvas, clock, going }) {
    run(canvas, {
      clock, going, left: () => null,
      sounds: [[0, sound.whoosh]],
      paint(g, w, h, t, { drape, top }) {
        curtains(g, w, h, drape, 1 - smooth(clamp(t / 1)), t, h, true);
        g.globalAlpha = clamp(t / 0.5);
        g.drawImage(top, 0, 0);
        g.globalAlpha = 1;
      }
    });
  }
  return { title, present, close, CLOSES: 1.2, tools: { run, seats, crowd, rail, beams, badge, words, lines } };
})();
