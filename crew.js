// Everyone's characters inside the games: queueing for the wheel, standing round the roulette
// table, and on stage at the award show. The canvases lie on top of the page and take no clicks.
const crew = (() => {
  const TURN = Math.PI * 2;
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const smooth = (t) => { const k = clamp(t); return k * k * (3 - 2 * k); };
  const seconds = () => performance.now() / 1000;

  // One drawing loop per canvas, running for as long as its scene is on. With reduced motion it's a slow slideshow.
  const running = new Set();
  function loop(id, on, paint) {
    if (running.has(id)) return;
    running.add(id);
    (function frame() {
      if (!on()) return running.delete(id);
      const canvas = $(id);
      if (canvas.clientWidth) { const { g, w, h } = cast.open(canvas); paint(g, w, h, calm.matches ? 0 : seconds()); }
      if (calm.matches) setTimeout(frame, 300); else requestAnimationFrame(frame);
    })();
  }

  // Where someone is standing. They walk over when their place changes.
  function floor() {
    const spots = new Map();
    let last = 0, dt = 0;
    return {
      tick(t) { dt = Math.min(0.1, t - last); last = t; },
      to(id, x, y, size) {
        const at = spots.get(id);
        if (!at || calm.matches) { spots.set(id, { x, y, size }); return { x, y, size, step: 0 }; }
        const go = 1 - Math.exp(-5 * dt), far = Math.abs(x - at.x);
        at.x += (x - at.x) * go;
        at.y += (y - at.y) * go;
        at.size += (size - at.size) * go;
        return { ...at, step: far > at.size * 0.08 ? Math.sin(last * 14) * 0.1 : 0 };
      }
    };
  }
  const idle = (t, i) => Math.sin(t * 2.2 + i * 1.7) * 0.008;

  // ---------- The prize wheel ----------
  // The one spinning has a hand on the rim. The rest queue up, whoever is next closest to the wheel.
  const queue = floor();
  function wheel(get) {
    loop("wheelCrew", () => scene === "wheel" && !!get(), (g, w, h, t) => {
      queue.tick(t);
      const { host, order, turn, spin, held, clock, prize } = get();
      const disc = $("wheelCanvas"), r = disc.clientWidth / 2;
      const cx = disc.offsetLeft + r, cy = disc.offsetTop + r;
      const roomy = cx - r > 210;
      const tall = roomy ? Math.min(r * 0.92, 210) : r * 0.62;
      const ground = roomy ? cy + r * 0.98 : cy + r * 1.04;
      const waiting = [...order.slice(turn + 1), ...order.slice(0, turn)];
      const size = roomy ? Math.min(tall * 0.72, 150) : Math.min(72, w / 5);
      const left = cx - r * 1.06 - size * 0.3;
      const perRow = roomy ? Math.max(3, Math.floor(left / (size * 0.62))) : waiting.length;
      const drawn = waiting.map((p, i) => {
        if (!roomy) return [p, i, Math.min(size * 0.75, (w - size * 0.7) / Math.max(1, waiting.length - 1)) * -i + w - size * 0.45, h - 4 - (i % 2) * 5, size];
        const row = Math.floor(i / perRow);
        return [p, i, left - (i % perRow) * size * 0.62 - row * size * 0.28, ground - row * size * 0.36, size * (1 - row * 0.1)];
      }).reverse();
      const landed = spin?.landed && prize !== "?" ? Math.sign(prize) : 0;
      for (const [p, i, x, y, s] of drawn) {
        const at = queue.to(p.id, x, y, s);
        g.globalAlpha = p.online ? 1 : 0.45;
        cast.draw(g, at.x, at.y, at.size, p, { step: at.step, bob: idle(t, i), cheer: landed > 0 ? 0.6 + 0.4 * Math.sin(t * 9 + i) : 0, r: landed < 0 ? [0.08, 0.13] : null }, t + i);
        g.globalAlpha = 1;
        if (s * 0.62 > 46 && i < perRow) cast.name(g, p.name, at.x, at.y + 15, 14);
      }
      // The host, past the one who spins. On a phone there is only room over the queue, so they stay out of it
      const hostX = cx + r * 1.12 + tall * 0.95;
      if (host && roomy && hostX + tall * 0.3 < w) {
        const talk = spin ? spin.landed && (clock() - spin.at) / 1000 < 9 : Math.sin(t * 0.8) > 0;
        cast.host(g, hostX, ground, tall * 0.94, host, { bob: idle(t, 8), talk, l: spin && !spin.landed ? [-0.24, 0.5] : [-0.34, 0.26 + 0.02 * Math.sin(t * 3)], cheer: 0 }, t);
        cast.name(g, `${host.name}, your host`, hostX, ground + 17, 15);
      }
      const p = order[turn];
      if (!p) return;
      const x = roomy ? cx + r * 1.12 + tall * 0.1 : cx + r * 0.9;
      const at = queue.to(p.id, x, ground, tall);
      const pose = { step: at.step, bob: idle(t, 3) };
      if (spin?.landed) { if (prize === "?") Object.assign(pose, { l: [-0.07, 0.13], r: [0.07, 0.13] }); else if (landed > 0) pose.cheer = 1; else Object.assign(pose, { sad: true, l: [-0.13, 0.03], r: [0.13, 0.03] }); }
      else {
        const ran = spin ? (clock() - spin.at) / 1000 : 9;
        const swing = spin ? Math.sin(clamp(ran / 0.7) * Math.PI) * 0.5 : Math.sin(held) * 0.35;
        if (!spin || ran < 0.7) { // the hand goes to the rim and shoves it
          const a = -0.05 + swing, hx = cx + Math.cos(a) * r * 0.94, hy = cy + Math.sin(a) * r * 0.94;
          const ux = (hx - at.x) / at.size, uy = 0.97 + (hy - at.y) / at.size;
          const far = Math.hypot(ux + 0.16, uy - 0.31), k = Math.min(1, 0.5 / far);
          pose.l = [-0.16 + (ux + 0.16) * k, 0.31 + (uy - 0.31) * k];
          pose.lean = -swing * 0.12;
        } else Object.assign(pose, { l: [-0.06, 0.4], r: [0.06, 0.4], bob: Math.abs(Math.sin(t * 5)) * 0.02 }); // fingers crossed
      }
      cast.draw(g, at.x, at.y, at.size, p, pose, t);
      cast.name(g, p.name, Math.min(at.x, w - 40), at.y + 17, 16);
    });
  }

  // ---------- Roulette ----------
  // Everyone stands behind the table. A new bet is a chip thrown from their hand onto its spot.
  const FLY = 0.6;
  let thrown = [];
  const table = floor();
  function bets(before, after) {
    if (!before || before.round !== after.round) return;
    for (const [id, placed] of Object.entries(after.bets)) {
      let n = 0;
      for (const [spot, amount] of Object.entries(placed)) if (amount > (before.bets[id]?.[spot] || 0)) thrown.push({ id, spot, at: seconds() + n++ * 0.13 });
    }
  }
  let heard = Infinity; // how far into the entrance the sounds are
  function roulette(get) {
    loop("tableCrew", () => scene === "roulette" && !!get(), (g, w, h, t) => {
      table.tick(t);
      const { host, locked, spin, results, you, age } = get(), players = [...(host ? [host] : []), ...get().players];
      const walking = !calm.matches && age < 5; // they come in from both sides, once the table is there
      for (const [at, play] of [[0.5, sound.whoosh], [1.5, sound.chip], [1.9, sound.chip], [4.1, sound.fanfare]]) if (age < 9 && heard < at && age >= at) play();
      heard = age;
      const rail = $("rail"), n = players.length;
      const rows = rail.clientWidth / n < 34 ? 2 : 1, perRow = Math.ceil(n / rows);
      const base = rail.offsetTop + rail.clientHeight;
      const size = Math.min(112, rail.clientHeight * (rows === 2 ? 0.95 : 1.12));
      const gap = Math.min(size * 1.15, rail.clientWidth / perRow);
      const hands = {}, now = seconds();
      thrown = thrown.filter((c) => now - c.at < FLY);
      g.save();
      g.beginPath();
      g.rect(0, 0, w, base); // the table hides their legs
      g.clip();
      players.map((p, i) => [p, i]).sort((a, b) => Math.floor(a[1] / perRow) - Math.floor(b[1] / perRow)).forEach(([p, i]) => {
        const row = Math.floor(i / perRow), inRow = Math.min(perRow, n - row * perRow);
        const front = row === rows - 1;
        const x = rail.offsetLeft + rail.clientWidth / 2 + ((i % perRow) - (inRow - 1) / 2) * gap + (front ? 0 : gap * 0.25);
        const y = base + size * 0.42 - (front ? 0 : size * 0.3);
        let at;
        if (walking) {
          const side = i % perRow < inRow / 2 ? -1 : 1, rank = side < 0 ? i % perRow : inRow - 1 - (i % perRow);
          const from = side < 0 ? -size : w + size, k = clamp((age - 2 - (inRow / 2 - rank) * 0.09) / 1.3), share = 1 - (1 - k) ** 2;
          at = { x: from + (x - from) * share, y, size, step: k > 0 && k < 1 ? Math.sin(t * 13 + i) * 0.11 : 0 };
        } else at = table.to(p.id, x, y, size);
        const throwing = thrown.find((c) => c.id === p.id && now >= c.at);
        const pose = { bob: idle(t, i) + Math.abs(at.step) * 0.15, step: at.step };
        if (age > 4.1 && age < 5.9) pose.cheer = 0.7 + 0.3 * Math.sin(t * 9 + i);
        else if (results) {
          const won = results[p.id];
          if (won > 0) pose.cheer = 0.75 + 0.25 * Math.sin(t * 10 + i);
          else if (won < 0) Object.assign(pose, { sad: true, l: [-0.13, 0.02], r: [0.13, 0.02] });
        } else if (throwing) { const k = Math.sin(clamp((now - throwing.at) / FLY) * Math.PI); pose.r = [0.22 + 0.06 * k, 0.5 - 0.42 * k]; }
        else if (spin) Object.assign(pose, { l: [-0.05, 0.38], r: [0.05, 0.38], bob: Math.abs(Math.sin(t * 4 + i)) * 0.02 });
        else if (locked.includes(p.id)) Object.assign(pose, { l: [0.09, 0.42], r: [-0.09, 0.42] }); // arms crossed
        else pose.l = [-0.07, 0.44 + Math.sin(t * 1.4 + i * 2) * 0.03]; // thinking it over
        g.globalAlpha = p.online ? 1 : 0.45;
        if (p === host) {
          const talk = age > 4.1 && (results || spin ? Math.sin(t * 1.3) > 0.2 : Math.sin(t * 0.9) > 0);
          cast.host(g, at.x, at.y, at.size * 1.06, p, { bob: pose.bob, step: pose.step, talk, l: [-0.32, 0.22 + 0.03 * Math.sin(t * 2.4)] }, t);
        } else hands[p.id] = cast.draw(g, at.x, at.y, at.size, p, pose, t + i).r;
        g.globalAlpha = 1;
        if (gap > 52) cast.name(g, p === host ? "Host" : p.id === you ? "You" : p.name.length > gap / 7 ? `${p.name.slice(0, Math.floor(gap / 7) - 1)}\u2026` : p.name, at.x, base - 5, 14);
      });
      g.restore();
      for (const c of thrown) {
        const k = clamp((now - c.at) / FLY), from = hands[c.id], b = document.querySelector(`#cloth [data-spot="${c.spot}"]`);
        if (now < c.at || !from || !b) continue;
        const to = [$("cloth").offsetLeft + b.offsetLeft + b.offsetWidth / 2, $("cloth").offsetTop + b.offsetTop + b.offsetHeight / 2];
        const x = from[0] + (to[0] - from[0]) * k, y = from[1] + (to[1] - from[1]) * k - Math.sin(k * Math.PI) * 34;
        g.save();
        g.translate(x, y);
        g.scale(1, 0.5 + 0.5 * Math.abs(Math.cos(k * 9)));
        const { value } = cast.COLOURS[players.find((p) => p.id === c.id)?.colour ?? 0];
        for (const [r, fill] of [[11, "#12061b"], [9.5, value], [5.5, "#fff0dc"], [4, value]]) { g.beginPath(); g.arc(0, 0, r, 0, TURN); g.fillStyle = fill; g.fill(); }
        g.restore();
      }
    });
  }

  // ---------- The award show ----------
  function trophy(g, name, x, y, size, t, tilt = 0) { // standing on x, y
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    g.scale(size / 80, size / 80);
    g.fillStyle = "#2a1018";
    g.fillRect(-18, -12, 36, 12);
    g.fillStyle = "#ffcb72";
    g.fillRect(-18, -13, 36, 3);
    g.translate(0, -13);
    saleroom.prop(g, name, t);
    g.restore();
  }
  function mic(g, x, ground, size) {
    const top = ground - size * 0.67;
    g.lineCap = "round";
    for (const [width, colour] of [[0.045, "#12061b"], [0.022, "#cfc3d8"]]) {
      g.lineWidth = size * width;
      g.strokeStyle = colour;
      g.beginPath();
      g.moveTo(x, ground);
      g.lineTo(x, top + size * 0.05);
      g.stroke();
    }
    g.beginPath();
    g.ellipse(x, ground, size * 0.13, size * 0.03, 0, 0, TURN);
    g.fillStyle = "#12061b";
    g.fill();
    g.beginPath();
    g.ellipse(x, top, size * 0.045, size * 0.06, 0, 0, TURN);
    g.fillStyle = "#4b3d58";
    g.fill();
    g.lineWidth = size * 0.015;
    g.strokeStyle = "#f4ecf7";
    g.stroke();
  }
  const WALK = 2.2, GRAB = 0.5; // seconds: to the trophy, and to pick it up
  const show = { key: "", at: 0, said: 0, saidAt: -99, moves: 0, movedAt: -99, partner: null, partnerAt: -99 };
  // Tells the stage what is going on. walk: the winner is only now coming up.
  function stage(key, walk, speech, partner = null) {
    const now = seconds();
    if (show.key !== key) Object.assign(show, { key, at: walk ? now : now - 60, said: speech?.said || 0, saidAt: -99, moves: speech?.moves || 0, movedAt: -99, partner, partnerAt: now - 60 });
    if (partner !== show.partner) Object.assign(show, { partner, partnerAt: now });
    if (speech && speech.said !== show.said) Object.assign(show, { said: speech.said, saidAt: now });
    if (speech && speech.moves !== show.moves) Object.assign(show, { moves: speech.moves, movedAt: now }), speech.move === "moo" ? sound.moo() : speech.move === "punish" && sound.crowd(3);
  }
  // get: { players, host, winner (or null), out (the envelope is open and the name is up), prop, speech }
  function ceremony(get) {
    loop("ceremony", () => scene === "stage" && !!get(), (g, w, h, t) => {
      const { players, host, winner, partner, out, prop, speech, punishment } = get();
      const now = seconds(), small = w < 600;
      const ground = h * 0.86, size = h * 0.6;
      const micX = small ? w * 0.3 : w * 0.42, standX = small ? w * 0.63 : w * 0.6, hostX = small ? w * 0.86 : w * 0.72;
      const reach = w * 0.54;
      const lit = g.createRadialGradient(micX, ground, 0, micX, ground, reach);
      lit.addColorStop(0, "#ffe0a3a0");
      lit.addColorStop(1, "#ffe0a300");
      g.save();
      g.translate(0, ground * 0.86);
      g.scale(1, 0.14);
      g.fillStyle = lit;
      g.fillRect(0, -h * 3, w, h * 9);
      g.restore();
      const beam = g.createLinearGradient(0, 0, 0, ground);
      beam.addColorStop(0, "#fff3c960");
      beam.addColorStop(1, "#fff3c908");
      g.fillStyle = beam;
      g.beginPath();
      for (const p of [[micX - size * 0.12, 0], [micX + size * 0.12, 0], [micX + size * 0.5, ground], [micX - size * 0.5, ground]]) g.lineTo(...p);
      g.fill();

      const since = calm.matches ? 60 : now - show.at;
      const holding = out && winner && since > WALK + GRAB * 0.5;
      // The stand the trophy waits on
      const standTop = ground - size * 0.4, sw = size * 0.34;
      const marble = g.createLinearGradient(standX - sw / 2, 0, standX + sw / 2, 0);
      ["#8f879e", "#fff8ea", "#7d7590"].forEach((c, i) => marble.addColorStop(i / 2, c));
      g.fillStyle = marble;
      g.fillRect(standX - sw / 2, standTop, sw, size * 0.4);
      g.fillStyle = "#a01c40";
      g.fillRect(standX - sw * 0.6, standTop - size * 0.03, sw * 1.2, size * 0.06);
      if (!holding) trophy(g, prop, standX, standTop - size * 0.03, size * 0.4, t);

      // The host reads out the envelope
      if (host) {
        const pose = { bob: idle(t, 1), r: [0.12, 0.44], l: [-0.12, 0.44] };
        if (out && !winner) Object.assign(pose, { sad: true, l: [-0.36, 0.3], r: [0.36, 0.3] });
        else if (out) { const clap = Math.abs(Math.sin(t * 9)) * 0.06; Object.assign(pose, { l: [-0.02 - clap, 0.36], r: [0.02 + clap, 0.36] }); }
        cast.draw(g, hostX, ground, size * 0.92, host, pose, t);
        if (!out) { // the envelope
          const ew = size * 0.3, ex = hostX - ew / 2, ey = ground - size * 0.6;
          g.fillStyle = "#fff0dc";
          g.fillRect(ex, ey, ew, ew * 0.62);
          g.strokeStyle = "#b9772a";
          g.lineWidth = 1.5;
          g.strokeRect(ex, ey, ew, ew * 0.62);
          g.beginPath();
          g.moveTo(ex, ey); g.lineTo(hostX, ey + ew * 0.36); g.lineTo(ex + ew, ey);
          g.stroke();
          g.beginPath();
          g.arc(hostX, ey + ew * 0.36, ew * 0.09, 0, TURN);
          g.fillStyle = "#c92a55";
          g.fill();
        }
      }

      let speaking = null;
      if (out && winner) {
        // In from the side, to the trophy, then over to the mic
        const pick = standX - size * 0.32;
        const from = -size * 0.4;
        const toStand = clamp(since / WALK), toMic = clamp((since - WALK - GRAB) / 0.7);
        const x = from + (pick - from) * toStand + (micX - pick) * toMic;
        const walking = since < WALK || (toMic > 0 && toMic < 1);
        const moved = now - show.movedAt, move = speech?.move;
        const pose = { step: walking ? Math.sin(t * 11) * 0.12 : 0, bob: walking ? Math.abs(Math.sin(t * 11)) * 0.02 : idle(t, 2) };
        let tilt = 0;
        if (holding) pose.r = [0.3, 0.3];
        else if (since > WALK) pose.r = [0.32, 0.45];
        if (toMic === 1 && since < WALK + GRAB + 2.6) pose.r = [0.27, -0.12]; // up in the air first
        const speaks = (id) => speech && speech.by === id && now - show.saidAt < Math.max(1.6, speech.line.length * 0.055);
        const acts = (id) => moved < 2.4 && speech.mover === id;
        const k = Math.sin(clamp(moved / 2.4) * Math.PI) ** 0.5;
        const perform = (pose) => {
          if (move === "moo") Object.assign(pose, { talk: true, l: [-0.13, 0.03], bob: Math.abs(Math.sin(t * 7)) * 0.04 }); // a hand as a horn; the other holds the trophy
          if (move === "punish") {
            const hop = Math.abs(Math.sin(t * 8)) * k, act = punishment?.act;
            if (act === "down") Object.assign(pose, { talk: true, lean: 0.5 * k, bob: -0.07 * hop });
            else if (act === "beg") Object.assign(pose, { talk: true, sad: true, l: [0.1, 0.16], r: [0.16, 0.16], bob: -0.06 * k });
            else Object.assign(pose, { talk: true, l: [-0.13, 0.03], bob: 0.05 * hop });
          }
          if (move === "raise") Object.assign(pose, { r: [0.28, 0.3 - 0.46 * k], l: [-0.27, 0.3 - 0.42 * k], bob: Math.abs(Math.sin(t * 9)) * 0.05 * k });
          if (move === "bow") Object.assign(pose, { lean: 0.75 * k, l: [-0.05, 0.42] });
          if (move === "cry") Object.assign(pose, { sad: true, l: [-0.08, 0.1] });
        };
        const came = calm.matches ? 60 : now - show.partnerAt;
        if (partner) { // dragged up from the side, to stand next to the winner
          const px = micX - size * (small ? 0.42 : 0.62), fromX = -size * 0.4, there = clamp(came / 1.8);
          const pose2 = there < 1 ? { step: Math.sin(t * 11) * 0.12, l: [-0.3, 0.1], r: [0.3, 0.1] } : { bob: idle(t, 5), l: [-0.26, 0.02 + Math.sin(t * 6) * 0.08 * (came < 5)] };
          if (came > 5) delete pose2.l;
          pose2.talk = speaks(partner.id);
          if (acts(partner.id)) perform(pose2);
          cast.draw(g, fromX + (px - fromX) * there, ground, size * 0.96, partner, pose2, t);
        }
        if (move === "moo" && moved < 5) { // a colleague comes to listen
          const near = Math.max(size * 0.42, micX - size * (partner ? 1.5 : 1.15)), k2 = smooth(moved < 3.6 ? moved / 1.1 : (5 - moved) / 1.2);
          g.save();
          g.translate(-size + (near + size) * k2, ground);
          g.scale(size * 0.72, size * 0.72);
          goodbye.cow(g, t, k2 < 1);
          g.restore();
        }
        const talking = speaks(winner.id);
        pose.talk = talking;
        if (talking) pose.l = [-0.3, 0.28 + Math.sin(t * 6) * 0.06];
        if (acts(winner.id)) {
          perform(pose);
          if (move === "bow") tilt = pose.lean;
        }
        const hands = cast.draw(g, x, ground, size, winner, pose, t);
        if (holding) trophy(g, prop, hands.r[0], hands.r[1] + size * 0.05, size * 0.36, t, tilt);
        if (move === "cry" && acts(winner.id) && !calm.matches) for (let i = 0; i < 8; i++) {
          const k = (moved * 1.6 + i / 8) % 1, side = i % 2 ? 1 : -1;
          g.beginPath();
          g.ellipse(x + side * size * (0.08 + k * 0.2), ground - size * (0.87 + Math.sin(k * Math.PI) * 0.06) + k * k * size * 0.7, size * 0.018, size * 0.03, 0, 0, TURN);
          g.fillStyle = "#7de3ff";
          g.fill();
        }
        speaking = toMic === 1 ? [x, ground - size * 0.93] : null;
      }
      mic(g, micX + size * 0.02, ground + size * 0.05, size);

      // Everyone else watches from the front row
      const seats = players.filter((p) => p !== host && !(out && (p === winner || p === partner)));
      const s = Math.min(h * 0.3, 90), gap = Math.min(s * 0.75, (w - s) / Math.max(1, seats.length));
      seats.forEach((p, i) => {
        const party = out && winner && since < WALK + 4.5;
        g.globalAlpha = p.online ? 1 : 0.45;
        cast.draw(g, w / 2 + (i - (seats.length - 1) / 2) * gap, h + s * 0.45, s, p, { back: true, seated: true, bob: idle(t, i), cheer: party ? 0.55 + 0.45 * Math.sin(t * 8 + i * 2) : 0 }, t + i);
        g.globalAlpha = 1;
      });
      const bubble = $("bubble");
      const said = speech?.line && (speech.by === winner?.id ? speech.line : `${partner?.name}: ${speech.line}`);
      const line = speaking && (speech?.move === "moo" && now - show.movedAt < 2.6 ? "Moooooo!" : speech?.move === "punish" && now - show.movedAt < 4 ? punishment?.says : said);
      bubble.hidden = !line;
      if (line) {
        if (bubble.textContent !== line) bubble.textContent = line;
        bubble.style.left = `${speaking[0] + size * (small ? 0.36 : 0.52)}px`;
      }
    });
  }

  // ---------- The finale ----------
  // Winners in front with what they won, everyone else clapping behind them.
  function finale(get) {
    loop("lineUp", () => scene === "finale" && !!get(), (g, w, h, t) => {
      const { players, host, categories } = get();
      const won = players.map((p) => [p, categories.filter((c) => c.result?.id === p.id || c.result?.partner?.id === p.id)]);
      const front = won.filter(([, list]) => list.length), back = won.filter(([, list]) => !list.length);
      const room = Math.min(h * 0.56, w * 0.2), wide = w - room, mid = room + wide / 2; // the host has the left end
      const line = (list, y, size, paint) => {
        const gap = Math.min(size * 1.5, (wide - size) / Math.max(1, list.length - 1));
        list.forEach((entry, i) => paint(entry, mid + (i - (list.length - 1) / 2) * gap, y, size, i, gap));
      };
      const lead = Math.min(h * 0.56, wide / Math.max(2.6, front.length * 0.8));
      const tall = Math.max(lead, Math.min(room * 1.25, h * 0.5));
      cast.host(g, room * 0.5, h - 20, tall, host, { bob: idle(t, 9), talk: Math.sin(t * 0.9) > -0.3, l: [-0.28, 0.1 + 0.03 * Math.sin(t * 2)] }, t);
      cast.name(g, host.name, room * 0.5, h - 4, 15);
      line(back, h - 20 - lead * 0.28, lead * 0.72, ([p], x, y, size, i) => {
        const clap = Math.abs(Math.sin(t * 9 + i)) * 0.06;
        cast.draw(g, x, y, size, p, { bob: idle(t, i), l: [-0.02 - clap, 0.36], r: [0.02 + clap, 0.36] }, t + i);
      });
      line(front, h - 20, lead, ([p, list], x, y, size, i, gap) => {
        const both = list.length > 1;
        const up = Math.sin(t * 3 + i) * 0.04;
        const hands = cast.draw(g, x, y, size, p, { bob: idle(t, i), r: [0.3, 0.08 + up], l: both ? [-0.3, 0.08 - up] : null }, t + i);
        trophy(g, list[0].prop, hands.r[0], hands.r[1] + size * 0.05, size * 0.34, t);
        if (both) trophy(g, list[1].prop, hands.l[0], hands.l[1] + size * 0.05, size * 0.34, t);
        if (gap > 50 || front.length < 3) cast.name(g, p.name, x, y + 16, 15);
      });
    });
  }
  // The backs of everyone's heads in front of the cinema screen
  function audience(get) {
    loop("audience", () => !!get(), (g, w, h, t) => {
      const { players } = get(), size = 96, gap = Math.min(size * 0.75, (w - size) / Math.max(1, players.length - 1));
      players.forEach((p, i) => cast.draw(g, w / 2 + (i - (players.length - 1) / 2) * gap, h + size * 0.42, size, p, { back: true, seated: true, bob: idle(t, i) }, t + i));
    });
  }
  return { wheel, bets, roulette, stage, ceremony, finale, audience, ARRIVES: WALK + GRAB + 0.7 };
})();
