// The racecourse. The paddock is the picture over the betting page. The race fills the screen:
// out of the gate, down the back of the beach, over the line, and then the winner's circle.
// Who wins comes from the game. Everything in between follows from its seed, so everyone sees the same race.
const derby = (() => {
  const { linear, glow, sheet, room } = casino.tools;
  const { run, seats, badge, words } = showcase.tools;
  const { neon } = interludes.tools;
  const { FIELD } = horses;
  const TURN = Math.PI * 2, INK = "#12061b";
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const smooth = (v) => v * v * (3 - 2 * v);
  const part = (t, from, long) => smooth(clamp((t - from) / long));
  const rnd = (seed, q) => Math.abs(Math.sin(seed * 12.9898 + q * 78.233) * 43758.5453) % 1;
  const signed = (n) => (n > 0 ? `+${n}` : `\u2212${-n}`);
  const OFF = 1.6, FINISH = 42.3, CIRCLE = FINISH + 2.7, END = CIRCLE + 6.6; // seconds: gates open, the winner's nose, the winner's circle, the fade

  // ---------- Scenery ----------
  function palm(g, x, y, s, lean = 1) {
    g.strokeStyle = g.fillStyle = "#1a0a2b";
    g.lineCap = "round";
    g.lineWidth = s * 0.045;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + lean * s * 0.04, y - s * 0.5, x + lean * s * 0.17, y - s);
    g.stroke();
    const tx = x + lean * s * 0.17, ty = y - s;
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI * (i / 8) * 1.2 + Math.PI * 0.1;
      g.beginPath();
      g.moveTo(tx, ty);
      g.quadraticCurveTo(tx + Math.cos(a) * s * 0.28, ty + Math.sin(a) * s * 0.28 - s * 0.06, tx + Math.cos(a) * s * 0.42, ty + Math.sin(a) * s * 0.17 + s * 0.12);
      g.quadraticCurveTo(tx + Math.cos(a) * s * 0.25, ty + Math.sin(a) * s * 0.17, tx, ty);
      g.fill();
    }
  }
  function sky(g, w, h) {
    g.fillStyle = linear(g, 0, 0, 0, h * 0.5, ["#2a1052", "#8a2a7c", "#f0628a", "#ffb067"]);
    g.fillRect(0, 0, w, h);
    const x = w * 0.64, line = h * 0.46;
    glow(g, x, line, h * 0.5, "#ffdf9f", "a0");
    g.fillStyle = "#ffeec4";
    g.beginPath();
    g.arc(x, line, h * 0.17, Math.PI, 0);
    g.fill();
    g.fillStyle = "#ffd3b030";
    for (const [cx, cy, cw] of [[0.16, 0.16, 0.2], [0.42, 0.25, 0.13], [0.85, 0.13, 0.17]]) { g.beginPath(); g.ellipse(w * cx, h * cy, w * cw, h * 0.011, 0, 0, TURN); g.fill(); }
    g.fillStyle = "#6a2670"; // the city across the bay
    for (let i = 0, bx = 0; bx < w; i++) { const bw = h * (0.035 + rnd(i, 1) * 0.05); g.fillRect(bx, line - h * (0.025 + rnd(i, 2) * 0.085), bw + 1, h * 0.14); bx += bw; }
  }
  const LAWN = 0.5, FAR = 0.56, NEAR = 0.87; // where the infield, the running rail and the near rail are
  function turf(g, w, h, shift) {
    g.fillStyle = linear(g, 0, h * LAWN, 0, h * FAR, ["#3f7a4c", "#2f6a46"]);
    g.fillRect(0, h * LAWN, w, h * (FAR - LAWN) + 1);
    g.fillStyle = linear(g, 0, h * FAR, 0, h * NEAR, ["#4b9a58", "#2c7a4a"]);
    g.fillRect(0, h * FAR, w, h * (NEAR - FAR) + 1);
    g.fillStyle = linear(g, 0, h * NEAR, 0, h, ["#7a4a5c", "#3a1a3a"]); // the path on our side
    g.fillRect(0, h * NEAR, w, h * (1 - NEAR) + 1);
    const wide = h * 0.42; // mown in stripes
    g.fillStyle = "#ffffff10";
    for (let x = -(shift % (wide * 2)) - wide * 2; x < w + wide; x += wide * 2) {
      g.beginPath();
      for (const [px, py] of [[x, FAR], [x + wide, FAR], [x + wide * 0.7, NEAR], [x - wide * 0.3, NEAR]]) g.lineTo(px, py * h);
      g.fill();
    }
  }
  function farRail(g, w, h, shift) {
    const y = h * (FAR - 0.032), gap = h * 0.17;
    g.fillStyle = "#e9dff0";
    for (let x = -(shift % gap) - gap; x < w + gap; x += gap) g.fillRect(x, y, h * 0.006, h * 0.04);
    g.fillRect(0, y - h * 0.004, w, h * 0.01);
  }
  function stand(g, x, y, s) { // the far grandstand with its people
    const wide = s * 2.3, high = s * 0.62;
    g.fillStyle = "#3a1458";
    g.beginPath();
    for (const [a, b] of [[0, 0], [0, -0.3], [0.12, -0.62], [2.3, -0.62], [2.3, 0]]) g.lineTo(x + a * s, y + b * s);
    g.fill();
    for (let r = 0; r < 4; r++) for (let i = 0; i < 26; i++) {
      g.fillStyle = ["#ffcb72", "#ff6fae", "#7fe0b5", "#c9a7ff", "#f3ecf7", "#ff8a3d"][Math.floor(rnd(i, r + 3) * 6)];
      g.globalAlpha = 0.75;
      g.beginPath();
      g.arc(x + s * (0.14 + i * 0.083 + rnd(i, r) * 0.03), y - high * (0.16 + r * 0.155), s * 0.021, 0, TURN);
      g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = "#c92a55";
    g.beginPath();
    for (const [a, b] of [[-0.1, -0.6], [0.02, -0.76], [2.36, -0.76], [2.42, -0.6]]) g.lineTo(x + a * s, y + b * s);
    g.fill();
    g.fillStyle = "#ffcb72";
    g.fillRect(x - s * 0.1, y - s * 0.605, s * 2.52, s * 0.025);
    for (let i = 0; i < 4; i++) { // flags
      const fx = x + wide * (0.06 + i * 0.3);
      g.fillStyle = "#1d0b2e";
      g.fillRect(fx, y - s * 0.96, s * 0.014, s * 0.22);
      g.fillStyle = i % 2 ? "#ffcb72" : "#ff6fae";
      g.beginPath();
      for (const [a, b] of [[0, -0.96], [0.14, -0.92], [0, -0.87]]) g.lineTo(fx + a * s, y + b * s);
      g.fill();
    }
  }
  function screen(g, x, y, s, leader, t) { // the big screen on the infield, showing who is in front
    const wide = s * 1.35, high = s * 0.72, top = y - s * 1.0;
    g.fillStyle = "#1d0b2e";
    for (const k of [0.2, 0.76]) g.fillRect(x + wide * k, y - s * 0.34, s * 0.05, s * 0.34);
    g.beginPath(); g.roundRect(x, top, wide, high, s * 0.04); g.fill();
    g.lineWidth = s * 0.025;
    g.strokeStyle = "#d99a4e";
    g.stroke();
    g.fillStyle = FIELD[leader].silk;
    g.globalAlpha = 0.55;
    g.fillRect(x + s * 0.05, top + s * 0.05, wide - s * 0.1, high - s * 0.1);
    g.globalAlpha = 1;
    horses.face(g, x + s * 0.4, top + high * 0.5, s * 0.62, leader, t);
    label(g, "1ST", x + wide * 0.74, top + high * 0.3, s * 0.15, "#fff0dc");
    plate(g, x + wide * 0.74, top + high * 0.65, s * 0.24, leader);
  }
  function nearRail(g, w, h, shift) { // white, at our side of the track
    const y = h * (NEAR - 0.045), gap = h * 0.36;
    g.fillStyle = "#cbbfd4";
    for (let x = -(shift % gap) - gap; x < w + gap; x += gap) g.fillRect(x, y, h * 0.012, h * 0.07);
    g.fillStyle = linear(g, 0, y - h * 0.008, 0, y + h * 0.012, ["#ffffff", "#d9cfe2"]);
    g.fillRect(0, y - h * 0.008, w, h * 0.019);
  }
  // The course at rest, for anything that wants it as a backdrop
  function course(g, w, h) {
    sky(g, w, h);
    stand(g, w * 0.5 - h * 0.95, h * LAWN + 1, h * 0.28);
    palm(g, w * 0.1, h * 0.53, h * 0.36, 1);
    palm(g, w * 0.92, h * 0.53, h * 0.32, -1);
    turf(g, w, h, 0);
    farRail(g, w, h, 0);
  }
  room.course = course;

  // ---------- People and numbers ----------
  function plate(g, x, y, size, i) { // a horse's number on its silk colour
    g.beginPath();
    g.roundRect(x - size / 2, y - size / 2, size, size, size * 0.2);
    g.fillStyle = FIELD[i].silk;
    g.fill();
    g.lineWidth = size * 0.07;
    g.strokeStyle = INK;
    g.stroke();
    g.font = `${size * 0.72}px Anton, Impact, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineWidth = size * 0.16;
    g.strokeText(i + 1, x, y + size * 0.04);
    g.fillStyle = "#ffffff";
    g.fillText(i + 1, x, y + size * 0.04);
  }
  function ticket(g, [x, y], size, horse, torn) {
    for (const side of torn ? [-1, 1] : [0]) {
      g.save();
      g.translate(x + side * size * 0.09, y - size * (torn ? 0.02 : 0.09));
      g.rotate(side * 0.35 - 0.1);
      const w = size * (torn ? 0.13 : 0.24), h = size * 0.16;
      g.fillStyle = FIELD[horse].silk;
      g.strokeStyle = INK;
      g.lineWidth = size * 0.016;
      g.beginPath();
      g.rect(-w / 2, -h / 2, w, h);
      g.fill();
      g.stroke();
      if (!torn) {
        g.font = `${h * 0.85}px Anton, Impact, sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.lineWidth = h * 0.18;
        g.strokeText(horse + 1, 0, h * 0.05);
        g.fillStyle = "#ffffff";
        g.fillText(horse + 1, 0, h * 0.05);
      }
      g.restore();
    }
  }
  function label(g, text, x, y, size, colour) {
    g.font = `${size}px Anton, Impact, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineWidth = size * 0.24;
    g.strokeStyle = "#1d0b2e";
    g.strokeText(text, x, y);
    g.fillStyle = colour;
    g.fillText(text, x, y);
  }
  const ARMS_FOLDED = { l: [0.09, 0.42], r: [-0.09, 0.42] };

  // ---------- The betting page's picture ----------
  const still = {};
  function paddock(canvas, view, now) {
    const { g, w, h } = cast.open(canvas), { host, odds, bets, locked, winners = [], age = Infinity } = view, players = [...(host ? [host] : []), ...view.players];
    const t = calm.matches ? 1 : now / 1000, n = players.length, came = calm.matches ? 99 : age;
    const ratio = Math.min(devicePixelRatio, 2), key = `${Math.round(w * ratio)} ${Math.round(h * ratio)}`;
    if (still.key !== key) Object.assign(still, { key, back: sheet(Math.round(w * ratio), Math.round(h * ratio), (b, bw, bh) => {
      b.save();
      b.beginPath();
      b.roundRect(0, 0, bw, bh, bh * 0.04);
      b.clip();
      sky(b, bw, bh);
      stand(b, bw * 0.5 - bh * 1.3, bh * LAWN + 1, bh * 0.34);
      palm(b, bw * 0.045, bh * 0.55, bh * 0.4, 1);
      palm(b, bw * 0.965, bh * 0.55, bh * 0.36, -1);
      turf(b, bw, bh, 0);
      farRail(b, bw, bh, 0);
      b.restore();
    }) });
    g.drawImage(still.back, 0, 0, w, h);

    // The tote board: one column over each horse
    const edge = Math.min(w * 0.05, 50), col = (w - edge * 2) / 6, top = h * 0.045, high = h * 0.17;
    g.beginPath();
    g.roundRect(edge * 0.5, top, w - edge, high, high * 0.14);
    g.fillStyle = "#12061bf2";
    g.fill();
    g.lineWidth = Math.max(1.5, h * 0.008);
    g.strokeStyle = "#d99a4e";
    g.stroke();
    const size = Math.min(h * 0.5, col / 1.02), ground = h * 0.73;
    odds.forEach((o, i) => {
      const x = edge + col * (i + 0.5), mid = top + high / 2, fs = Math.min(high * 0.56, col * 0.25);
      plate(g, x - fs * 1.35, mid, fs * 1.25, i);
      g.font = `${fs}px Anton, Impact, sans-serif`;
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.fillStyle = "#ffcb72";
      g.fillText(`${o} : 1`, x - fs * 0.45, mid + fs * 0.05);
      const k = part(came, 0.3 + i * 0.35, 1.9), hx = x - (1 - k) * (x + size);
      if (k > 0) horses.draw(g, hx, ground - (i % 2) * h * 0.02, size, i, { gait: k < 1 ? 0.35 * Math.sin(k * Math.PI) : 0, stride: k < 1 ? came * 9 : 0 }, t);
      const won = winners.filter((x) => x === i).length;
      if (won && k === 1) for (let q = 0; q < won; q++) { // a star for every race it has won
        g.fillStyle = "#ffcb72";
        g.strokeStyle = INK;
        g.lineWidth = 1.5;
        g.beginPath();
        for (let a = 0; a < 10; a++) { const r = size * (a % 2 ? 0.035 : 0.075); g.lineTo(hx + size * (0.46 - q * 0.17) + Math.cos(a * 0.628 - 1.571) * r, ground - size * 0.99 + Math.sin(a * 0.628 - 1.571) * r); }
        g.closePath();
        g.fill();
        g.stroke();
      }
    });

    // The rail, with everyone in front of it
    const rail = h * 0.76;
    g.fillStyle = "#cbbfd4";
    for (let x = w * 0.02; x < w; x += h * 0.45) g.fillRect(x, rail, h * 0.014, h * 0.2);
    g.fillStyle = linear(g, 0, rail - h * 0.01, 0, rail + h * 0.016, ["#ffffff", "#d9cfe2"]);
    g.fillRect(0, rail - h * 0.01, w, h * 0.027);
    const tall = Math.min(h * 0.42, (w * 0.95) / Math.max(n, 3) / 0.6), gap = Math.min(tall * 1.05, (w - tall * 0.95) / Math.max(1, n - 1)), named = gap > 52;
    players.forEach((p, i) => {
      const k = part(came, 2.4 + i * 0.09, 1.2);
      if (!k) return;
      const x = w / 2 - tall * 0.08 + (i - (n - 1) / 2) * gap, y = h * 1.02 + tall * 0.3 + (1 - k) * tall * 0.9;
      const bet = bets[p.id], in_ = locked.includes(p.id), backed = bet && (bet.amount || !in_);
      const pose = { bob: 0.007 * Math.sin(t * 1.9 + i), r: [0.27, 0.46], l: [-0.23, 0.55] };
      if (backed && in_) pose.r = [0.27, -0.03 + 0.05 * Math.sin(t * 3.2 + i)];
      else if (backed) pose.r = [0.28, 0.24];
      else if (in_) Object.assign(pose, ARMS_FOLDED);
      else if ((t * 0.25 + i * 0.37) % 1 > 0.5) pose.r = [0.1, 0.2]; // hand on the chin, thinking
      g.globalAlpha = p.online === false ? 0.42 : 1;
      // The host is the one calling the races, at the end of the rail
      const hands = p === host ? cast.host(g, x, y, tall * 1.05, p, { seated: true, bob: pose.bob, talk: k === 1 && Math.sin(t * 0.9) > -0.2, l: [-0.32, 0.2 + 0.03 * Math.sin(t * 2.4)] }, t) : cast.draw(g, x, y, tall, p, { ...pose, seated: true }, t + i);
      if (backed) ticket(g, hands.r, tall, bet.horse);
      if (named) cast.name(g, p === host ? "Host" : p.name.length > 11 ? `${p.name.slice(0, 10)}\u2026` : p.name, x, h - 5, Math.min(16, gap * 0.2 + 3));
      g.globalAlpha = 1;
    });
  }

  // ---------- The race ----------
  const PACE = 4.3; // horse heights a second
  // Time slows down as they reach the line
  const slow = (t) => { // the race's own clock at t
    const at = FINISH - 1.4, out = FINISH + 0.6, rate = 0.42, ramp = 0.5;
    const ramped = (x) => (x <= 0 ? 0 : x >= ramp ? x - ramp / 2 : (x * x) / (2 * ramp));
    return t - (1 - rate) * (ramped(t - at) - ramped(t - out));
  };
  const plans = new Map();
  function planOf({ order, seed }) {
    const key = `${seed} ${order}`;
    if (plans.has(key)) return plans.get(key);
    const end = slow(FINISH) - OFF, D = PACE * (end - 0.35); // the line, in horse heights from the gate
    let late = 0;
    const plan = { D, runners: [] };
    order.forEach((horse, place) => {
      if (place) late += (place === 1 ? 0.045 : 0.07) + rnd(seed, place * 3) * (place === 1 ? 0.06 : 0.13);
      plan.runners[horse] = { place, over: end + late, a: rnd(seed, 30 + horse) * TURN, b: rnd(seed, 40 + horse) * TURN, c: 0.8 + rnd(seed, 50 + horse) * 0.45 };
    });
    // Who is in front when, so the picture can call it. A lead has to last a moment to count
    plan.calls = [];
    for (let t = OFF + 3, front = null, since = 0; t < FINISH - 0.3; t += 0.1) {
      const far = plan.runners.map((r) => distance(plan, r, t)), first = far.indexOf(Math.max(...far));
      if (first !== front) { front = first; since = t; }
      if (t - since >= 0.25 && plan.calls.at(-1)?.horse !== front) plan.calls.push({ at: t, horse: front });
    }
    plans.clear();
    plans.set(key, plan);
    return plan;
  }
  // How far a horse has come, in horse heights
  function distance({ D }, r, t) {
    const s = slow(t) - OFF;
    if (s <= 0) return 0;
    const base = (x) => (x < 0.7 ? (x * x) / 1.4 : x - 0.35), u = s / r.over;
    // They surge and fade the whole way round, so the lead keeps changing hands, right up to the last seconds
    const loose = part(s, 0.4, 3.5) * (1 - part(s, r.over - 3.6, 3.6));
    const wander = loose * (Math.sin(s * 0.62 * r.c + r.a) * 1.15 + Math.sin(s * 1.25 * r.c + r.b) * 0.6);
    return Math.max(0, (base(s) / base(r.over)) * D + wander);
  }
  const middle = (list) => list.reduce((a, b) => a + b, 0) / list.length;

  function race({ canvas, get, clock, going }) {
    const sounds = [[OFF - 0.15, () => sound.bell?.()], [OFF, () => sound.gallop?.(CIRCLE - OFF - 1)], [OFF + 0.2, () => sound.crowd(4, 0)], [FINISH / 2, () => sound.crowd(4, 0)], [FINISH - 5, () => sound.crowd(7.5, 0)], [CIRCLE + 0.5, sound.fanfare], [CIRCLE + 1, () => { const won = get().results?.[get().you]; if (won > 0) sound.chips(24); else if (won < 0) sound.lose(); }]];
    let last = null, strip = [];
    run(canvas, {
      clock, going, sounds, hall: "course",
      left: () => (calm.matches ? null : clock() > END ? clock() - END : null),
      paint(g, w, h, at, { hall }) {
        const now = get();
        if (now.run) last = now;
        if (!last) return;
        const real = clock(), t = calm.matches ? (last.run.landed ? CIRCLE + 3 : FINISH) : real;
        const circle = last.run.landed ? part(t, CIRCLE, 0.7) : 0;
        if (circle < 1) track(g, w, h, Math.min(t, calm.matches ? 99 : CIRCLE + 2));
        if (circle) { g.globalAlpha = circle; winners(g, w, h, t, hall); g.globalAlpha = 1; }
      }
    });

    function title() { return last.races > 1 ? `RACE ${last.round} OF ${last.races}` : "THE J\u00c4VLA DERBY"; }
    function track(g, w, h, t) {
      const { players, bets, you, run, odds } = last, plan = planOf(run), { D } = plan;
      const upright = w < h, size = Math.min(h * 0.205, w * (upright ? 0.27 : 0.15)), spread = Math.min(1, w / (size * 8.5));
      const far = plan.runners.map((r) => distance(plan, r, t)), lead = Math.max(...far);
      // The camera stays with the front of the field, then waits at the line
      const aim = lead * 0.6 + middle(far) * 0.4, room_ = (D + 0.5) - aim, cam = room_ > 1.2 ? aim : D + 0.5 - 1.2 * Math.exp(room_ / 1.2 - 1);
      const px = size * spread, shift = cam * size, cx = w * (upright ? 0.5 : 0.52), xOf = (d) => cx + (d - cam) * px;
      sky(g, w, h);
      const step = w + h * 1.2; // the stand, then a palm or two, over and over
      for (let k = Math.floor((shift * 0.28) / step) - 1; k < (shift * 0.28 + w) / step + 1; k++) {
        const x = k * step - shift * 0.28;
        if (x > -step && x < w + h) {
          if (k % 2) screen(g, x + w * 0.1 + h * 0.3, h * LAWN + 1, h * 0.3, far.indexOf(lead), t);
          else stand(g, x + w * 0.1, h * LAWN + 1, h * 0.27);
          palm(g, x + w * 0.1 + h * 0.95, h * 0.53, h * 0.35, k % 2 ? 1 : -1);
        }
      }
      turf(g, w, h, shift);
      farRail(g, w, h, shift * 0.9);
      const post = size * 6.5; // furlong posts
      for (let k = Math.max(1, Math.floor((cam * size - w) / post)); k * post < cam * size + w; k++) {
        const x = cx + (k * post - cam * size) * 0.92;
        if (k * 6.5 > D - 2 || x < -50 || x > w + 50) continue;
        g.fillStyle = "#fffaf0";
        g.fillRect(x, h * 0.445, h * 0.009, h * 0.115);
        g.beginPath();
        g.arc(x + h * 0.0045, h * 0.445, h * 0.019, 0, TURN);
        g.fillStyle = "#c92a55";
        g.fill();
      }

      const laneY = (i) => h * (0.625 + i * 0.037), laneSize = (i) => size * (0.9 + i * 0.034);
      const slant = (i) => (2.5 - i) * size * 0.05;
      // The line: a white stripe over the grass, and a post with a disc
      const line = xOf(D);
      if (line < w + size * 2) {
        g.fillStyle = "#fffffff0";
        g.beginPath();
        for (const [dx, y] of [[0.06, FAR], [0.12, FAR], [-0.12, NEAR], [-0.2, NEAR]]) g.lineTo(line + size * 0.62 + dx * size * 2, y * h);
        g.fill();
        const x = line + size * 0.62 + size * 0.14;
        g.fillStyle = linear(g, x, 0, x + h * 0.014, 0, ["#8a4d16", "#fff1b8", "#a8651f"]);
        g.fillRect(x, h * 0.27, h * 0.014, h * (FAR - 0.27));
        g.beginPath();
        g.arc(x + h * 0.007, h * 0.27, h * 0.045, 0, TURN);
        g.fillStyle = "#c92a55";
        g.fill();
        g.lineWidth = h * 0.008;
        g.strokeStyle = "#ffdf9f";
        g.stroke();
        label(g, "FINISH", x + h * 0.007, h * 0.272, h * 0.024, "#fff0dc");
      }
      const gate = xOf(0) - size * 0.1, open = part(t, OFF - 0.05, 0.35);
      const gateBack = gate > -size * 3;
      if (gateBack) { // the stalls
        g.fillStyle = "#1d0b2ec0";
        g.fillRect(gate - size * 0.75, laneY(0) - size * 1.18, size * 1.5, size * 0.9 + laneY(5) - laneY(0));
        g.fillStyle = linear(g, 0, laneY(0) - size * 1.45, 0, laneY(0) - size * 1.15, ["#ffdf9f", "#b9772a"]);
        g.fillRect(gate - size * 0.85, laneY(0) - size * 1.42, size * 1.7, size * 0.27);
        label(g, "J\u00c4VLA DERBY", gate, laneY(0) - size * 1.28, size * 0.16, "#fff0dc");
      }
      const slowly = (slow(t + 0.02) - slow(t)) / 0.02, going = t > OFF ? clamp((t - OFF) / 0.45) : 0;
      const mine = bets[you]?.amount ? bets[you].horse : null;
      for (let i = 0; i < 6; i++) {
        const x = xOf(far[i]) + slant(i), y = laneY(i), s = laneSize(i), stride = slow(t) * 13.5 + i * 1.7;
        if (gateBack) { // rails between the stalls
          g.fillStyle = "#e9dff0";
          g.fillRect(gate - size * 0.8 + slant(i), y - s * 0.62, size * 1.55, h * 0.006);
          g.fillRect(gate - size * 0.8 + slant(i), y - s * 0.62, h * 0.007, s * 0.62);
        }
        if (x < -size * 1.5 || x > w + size * 1.5) continue;
        g.fillStyle = "#0b2a1a50";
        g.beginPath();
        g.ellipse(x, y, s * 0.42, s * 0.045, 0, 0, TURN);
        g.fill();
        if (going) for (let q = 0; q < 7; q++) { // bits of turf off the hooves
          const life = (slow(t) * 2.1 + rnd(i, q)) % 1, dx = -s * (0.2 + life * (0.5 + rnd(q, i) * 0.5)), dy = Math.sin(life * Math.PI) * s * (0.1 + rnd(i, q + 9) * 0.2);
          g.globalAlpha = (1 - life) * going;
          g.fillStyle = q % 2 ? "#1f5a38" : "#7a4b2a";
          g.beginPath();
          g.ellipse(x + dx, y - dy, s * 0.02, s * 0.014, life * 5, 0, TURN);
          g.fill();
          g.globalAlpha = 1;
        }
        const crossed = run.order[0] === i && t > FINISH + 0.1 ? part(t, FINISH + 0.1, 0.5) : 0;
        horses.draw(g, x, y, s, i, { gait: going, stride, cheer: crossed, look: going ? 0 : 0.05 * Math.sin(t * 2 + i) }, t);
        if (gateBack && open < 1) { // its gate swings away
          g.save();
          g.translate(gate + size * 0.74 + slant(i), y);
          g.transform(1 - open * 0.85, -open * 0.1, 0, 1, 0, 0);
          g.fillStyle = "#b9772a";
          g.fillRect(0, -s * 0.78, size * 0.05, s * 0.78);
          g.fillStyle = "#ffdf9f";
          for (const k of [0.2, 0.45, 0.7]) g.fillRect(-size * 0.03, -s * k - s * 0.04, size * 0.1, s * 0.05);
          g.restore();
        }
      }
      // Who backed what: heads over the horse, and a clear arrow over yours
      for (let i = 0; i < 6; i++) {
        const x = xOf(far[i]) + slant(i), s = laneSize(i), fans = players.filter((p) => p.id !== you && bets[p.id]?.amount && bets[p.id].horse === i);
        if (x < -size || x > w + size) continue;
        const r = Math.max(8, size * 0.1), y = laneY(i) - s * 1.13, most = 4;
        fans.slice(0, most).forEach((p, k, list) => {
          const fx = x - s * 0.28 + (k - (list.length - 1)) * r * 1.5;
          g.beginPath();
          g.arc(fx, y + s * 0.16, r, 0, TURN);
          g.fillStyle = cast.COLOURS[p.colour].value;
          g.fill();
          g.lineWidth = r * 0.22;
          g.strokeStyle = INK;
          g.stroke();
          g.font = `700 ${r * 1.25}px "Barlow Condensed", sans-serif`;
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillStyle = [0, 6, 8, 9, 12, 14].includes(p.colour) ? "#fff" : INK;
          g.fillText(k === most - 1 && fans.length > most ? `+${fans.length - most + 1}` : [...p.name][0].toUpperCase(), fx, y + s * 0.16 + r * 0.08);
        });
      }
      if (mine !== null) {
        const x = Math.min(w - size * 0.3, Math.max(size * 0.3, xOf(far[mine]) + slant(mine) + size * 0.05)), y = laneY(mine) - laneSize(mine) * 1.06 + Math.sin(t * 3) * size * 0.02, a = Math.max(11, size * 0.13);
        g.beginPath();
        for (const [p, q] of [[0, 0], [-1, -1.15], [-0.42, -1.15], [-0.42, -1.5], [0.42, -1.5], [0.42, -1.15], [1, -1.15]]) g.lineTo(x + p * a, y + q * a);
        g.closePath();
        g.fillStyle = "#7dffb0";
        g.fill();
        g.lineWidth = a * 0.2;
        g.strokeStyle = INK;
        g.stroke();
        label(g, "YOURS", x, y - a * 2.1, a * 1.05, "#7dffb0");
      }
      nearRail(g, w, h, shift * 1.12);

      // Everyone at the rail. They jump once their own horse looks like winning
      g.fillStyle = linear(g, 0, h * 0.9, 0, h, ["#3a1040", "#1a0826"]);
      g.fillRect(0, h * (NEAR + 0.025), w, h);
      const order = plan.runners.map((r, i) => i).sort((a, b) => (t > FINISH ? plan.runners[a].place - plan.runners[b].place : far[b] - far[a]));
      const rest = seats(w, h, players), near = 0.45 * part(t, OFF + 1, 3) + 0.55 * part(t, FINISH - 8, 5);
      players.forEach((p, i) => {
        const [sx, y, tall] = rest[i], x = w / 2 + (sx - w / 2) * Math.min(1, (w - tall * 0.8) / (Math.abs(rest[0][0] - w / 2) * 2 + 1)), bet = bets[p.id], rank = bet?.amount ? order.indexOf(bet.horse) : 9;
        const keen = rank === 0 ? 1 : rank < 3 ? 0.5 : 0, hop = near * keen;
        g.globalAlpha = p.online === false ? 0.45 : 1;
        const hands = cast.draw(g, x, y + tall * 0.1, tall, p, { back: true, seated: true, cheer: hop * (0.8 + 0.2 * Math.sin(t * 5 + i)), bob: hop * 0.07 * Math.abs(Math.sin(t * 5 + i)) + 0.008 * Math.sin(t * 1.6 + i), r: bet?.amount ? [0.28, 0.1] : null }, t + i);
        if (bet?.amount) ticket(g, hands.r, tall, bet.horse);
        g.globalAlpha = 1;
      });
      g.fillStyle = linear(g, 0, h * 0.95, 0, h, ["#4a1440", "#1a0826"]); // a wall in front of the crowd
      g.fillRect(0, h * 0.95, w, h * 0.05);
      g.fillStyle = "#d99a4e";
      g.fillRect(0, h * 0.95, w, h * 0.008);
      hud(g, w, h, t, order, clamp(lead / D), mine, upright, plan.calls);
    }

    function hud(g, w, h, t, order, along, mine, upright, calls) {
      const k = part(t, 0.2, 0.6), s = upright ? w * 0.082 : Math.min(h * 0.05, w * 0.035), gap = s * 1.22, x0 = upright ? (w - gap * 5) / 2 : s * 1.2, y0 = upright ? h * 0.09 : h * 0.07;
      g.globalAlpha = k;
      if (strip.length !== 6) strip = order.map((_, i) => order.indexOf(i));
      order.forEach((horse, place) => { strip[horse] += (place - strip[horse]) * 0.14; });
      g.fillStyle = "#12061bd8";
      g.beginPath();
      g.roundRect(x0 - s * 0.85, y0 - s * 0.85, gap * 5 + s * 1.7, s * 2.5, s * 0.28);
      g.fill();
      for (const horse of [...order].reverse()) {
        const x = x0 + strip[horse] * gap;
        plate(g, x, y0, s, horse);
        if (horse === mine) { g.lineWidth = s * 0.1; g.strokeStyle = "#7dffb0"; g.beginPath(); g.roundRect(x - s * 0.6, y0 - s * 0.6, s * 1.2, s * 1.2, s * 0.25); g.stroke(); }
      }
      const bx = x0 - s * 0.5, bw = gap * 5 + s, by = y0 + s * 1.12; // how much of the course is behind them
      g.fillStyle = "#ffffff30";
      g.beginPath(); g.roundRect(bx, by, bw, s * 0.2, s * 0.1); g.fill();
      g.fillStyle = "#ffcb72";
      g.beginPath(); g.roundRect(bx, by, Math.max(s * 0.2, bw * along), s * 0.2, s * 0.1); g.fill();
      const call = calls.findLast((c) => c.at <= t), stretch = FINISH - 9;
      const text = t < OFF ? title() : t < OFF + 1.6 ? "AND THEY'RE OFF!" : t >= FINISH + 0.15 ? `${FIELD[order[0]].name.toUpperCase()} TAKES IT!`
        : t > stretch && t < stretch + 1.8 ? "FINAL STRETCH!" : t > FINISH / 2 && t < FINISH / 2 + 1.5 ? "HALFWAY THERE!" : call && t < FINISH - 0.4 ? `${FIELD[call.horse].name.toUpperCase()} IN FRONT` : "";
      if (text) upright ? label(g, text, w / 2, h * 0.195, Math.min(w * 0.085, h * 0.05), "#ffdf9f") : label(g, text, w / 2 + w * 0.12, h * 0.09, Math.min(h * 0.062, w * 0.035), "#ffdf9f");
      g.globalAlpha = 1;
    }

    // ---------- The winner's circle ----------
    function winners(g, w, h, t, hall) {
      const { players, bets, you, run, odds, results } = last, [first] = run.order, { name, silk } = FIELD[first];
      const since = t - CIRCLE, upright = w < h;
      g.drawImage(hall, 0, 0);
      g.fillStyle = "#1a08262e";
      g.fillRect(0, 0, w, h);
      const ground = h * (upright ? 0.63 : 0.69), size = upright ? Math.min(h * 0.27, w * 0.52) : h * 0.37, x = w / 2;
      glow(g, x, ground - size * 0.5, size * 1.5, "#ffdf9f", "70");
      g.fillStyle = "#b9772a"; // the podium
      g.beginPath(); g.ellipse(x, ground + h * 0.022, size * 0.95, h * 0.045, 0, 0, TURN); g.fill();
      g.fillStyle = silk;
      g.beginPath(); g.ellipse(x, ground + h * 0.006, size * 0.93, h * 0.041, 0, 0, TURN); g.fill();

      const backed = (p) => results?.[p.id] !== undefined;
      const up = players.filter((p) => results?.[p.id] > 0), down = players.filter((p) => results?.[p.id] < 0), out = players.filter((p) => !backed(p));
      // Those who backed it, on both sides of the horse
      const many = Math.ceil(up.length / 2), side = Math.min(w / 2 - size * 0.55, h * 0.62), tall = Math.min(h * 0.24, Math.max(h * 0.11, (side / Math.max(1, many)) * 1.5), w * 0.3);
      up.forEach((p, i) => {
        const way = i % 2 ? 1 : -1, k = Math.floor(i / 2), px = x + way * Math.min(w / 2 - tall * 0.25, size * 0.72 + tall * 0.2 + k * Math.min(tall * 0.62, (side - tall * 0.3) / Math.max(1, many - 0.5)));
        const come = part(t, CIRCLE + 0.2 + i * 0.06, 0.7);
        if (upright) { // no room beside the horse: they line up under it
          const per = Math.ceil(up.length / Math.ceil(up.length / 8)), r = Math.floor(i / per), row = Math.min(per, up.length - r * per), ut = Math.min(h * 0.125, (w * 0.94) / per / 0.66), ux = x + ((i % per) - (row - 1) / 2) * ut * 0.72, uy = h * 0.765 + r * ut * 0.5;
          cast.draw(g, ux, uy + (1 - come) * h * 0.1, ut, p, { cheer: 0.75 + 0.25 * Math.sin(t * 5 + i), bob: 0.05 * Math.abs(Math.sin(t * 5 + i)) }, t + i);
          label(g, signed(results[p.id]), ux, uy - ut * (1.28 + (i % 2) * 0.2), Math.min(h * 0.022, ut * 0.24), "#7dffb0");
          return;
        }
        const py = ground + h * 0.035 + (k % 2) * h * 0.02;
        cast.draw(g, px + way * (1 - come) * w * 0.3, py, tall, p, { cheer: 0.75 + 0.25 * Math.sin(t * 5 + i), bob: 0.05 * Math.abs(Math.sin(t * 5 + i)), step: come < 1 ? Math.sin(t * 10) * 0.1 : 0 }, t + i);
        if (come === 1) label(g, signed(results[p.id]), px, py - tall * (1.38 + (k % 2) * 0.17), Math.max(h * 0.022, tall * 0.17), "#7dffb0");
      });
      horses.draw(g, x, ground, size, first, { cheer: 0.5 + 0.5 * Math.sin(t * 2.4) ** 2 }, t);
      garland(g, x + size * 0.235, ground - size * 0.5, size * 0.2, silk);

      // The others, in front, with what is left of their tickets
      const row = [...down, ...out], low = h * 0.915;
      g.fillStyle = linear(g, 0, low, 0, h, ["#4a1440", "#1a0826"]);
      if (row.length) {
        const rs = Math.min(h * 0.17, (w * 0.96) / row.length / 0.62);
        row.forEach((p, i) => {
          const lost = results?.[p.id] < 0, px = x + (i - (row.length - 1) / 2) * rs * 0.9 * Math.min(1, (w * 0.95) / (row.length * rs * 0.9));
          const clap = Math.abs(Math.sin(t * 5 + i)) * 0.06;
          g.globalAlpha *= p.online === false ? 0.45 : 1;
          const hands = cast.draw(g, px, low + rs * 0.34, rs, p, lost ? { sad: true, r: [0.1, 0.38], l: [-0.1, 0.38], bob: 0.006 * Math.sin(t + i) } : { l: [-0.02 - clap, 0.36], r: [0.02 + clap, 0.36] }, t + i);
          if (lost && bets[p.id]) ticket(g, [px, hands.r[1]], rs, bets[p.id].horse, true);
          g.globalAlpha = calm.matches ? 1 : part(t, CIRCLE, 0.7);
          if (lost) label(g, signed(results[p.id]), px, low - rs * (0.8 + (i % 2) * 0.17), Math.max(h * 0.016, rs * 0.16), "#ff9db8");
        });
      }
      g.fillStyle = linear(g, 0, low, 0, h, ["#4a1440", "#1a0826"]);
      g.fillRect(0, low, w, h - low);
      g.fillStyle = linear(g, 0, low, 0, low + h * 0.01, ["#fff1b8", "#d99a4e"]);
      g.fillRect(0, low, w, h * 0.01);

      // The name in lights, the odds, and how you did
      const fs = Math.min(h * 0.105, (w * (upright ? 1.3 : 1.15)) / name.length);
      badge(g, title(), x, h * 0.062, h * 0.022, clamp(since / 0.4));
      plate(g, x - (name.length * fs * 0.25 + fs * 0.75), h * 0.155, fs * 0.9, first);
      neon(g, x + fs * 0.4, h * 0.155, fs, name.toUpperCase(), since - 0.15);
      words(g, `Paid ${odds[first]} to 1`, x, h * 0.155 + fs * 0.86, Math.max(h * 0.026, fs * 0.32), w * 0.9, "#ffdf9f");
      const won = results?.[you], k = clamp((since - 0.8) / 0.35);
      const text = !players.some((p) => p.id === you) ? (up.length ? `${up.length} BACKED THE WINNER` : "NOBODY SAW THAT COMING") : won > 0 ? `YOU WON ${won}` : won < 0 ? `YOU LOST ${-won}` : "YOU SAT THIS ONE OUT";
      if (k) {
        g.save();
        g.globalAlpha *= k;
        g.translate(x, h * 0.962);
        g.scale(1 + (1 - k) * 0.3, 1 + (1 - k) * 0.3);
        label(g, text, 0, 0, Math.min(h * 0.055, w * 0.085), won > 0 ? "#7dffb0" : won < 0 ? "#ff9db8" : "#fff0dc");
        g.restore();
      }
      if (up.length) for (let i = 0; i < 40; i++) { // gold paper, drifting down
        const fall = (rnd(i, 5) + since * (0.1 + rnd(i, 6) * 0.06)) % 1;
        g.save();
        g.translate(rnd(i, 7) * w + Math.sin(t + i) * h * 0.02, fall * h * 0.9);
        g.rotate(t + i);
        g.scale(1, Math.cos(t * 3 + i));
        g.globalAlpha *= clamp(since) * clamp((0.95 - fall) * 6);
        g.fillStyle = ["#ffcb72", "#fff1b8", "#ff6fae"][i % 3];
        g.fillRect(-h * 0.005, -h * 0.0035, h * 0.01, h * 0.007);
        g.restore();
      }
    }
  }
  function garland(g, x, y, r, silk) { // roses round the neck
    for (let i = 0; i < 11; i++) {
      const a = -0.35 + (i / 10) * (Math.PI * 0.95), fx = x + Math.cos(a) * r * 0.62 - r * 0.1, fy = y + Math.sin(a) * r * 1.15 - r * 0.6;
      g.fillStyle = "#1f7a3d";
      g.beginPath(); g.arc(fx + r * 0.1, fy + r * 0.07, r * 0.19, 0, TURN); g.fill();
      g.fillStyle = i % 2 ? "#ff6fae" : "#e5383b";
      g.strokeStyle = INK;
      g.lineWidth = r * 0.05;
      g.beginPath(); g.arc(fx, fy, r * 0.17, 0, TURN); g.fill(); g.stroke();
    }
  }
  return { course, paddock, race, FINISH, END };
})();
