// The cutscenes between the games. From the wheel to roulette, the whole crew struts into a gold
// lift, rides to the high rollers' floor, and the doors open onto the table. From roulette to the
// slots, a giant roulette ball breaks loose and chases them down the hall.
const interludes = (() => {
  const { linear, glow, room, sheet, fit } = casino.tools;
  const { clamp, smooth } = extraction.tools;
  const TURN = Math.PI * 2;
  const ease = (t) => 1 - (1 - t) ** 3;
  const STRUT = 3.2, RIDE = 6.5, END = 9.2; // seconds: when each shot ends
  const TOP = 37; // the high rollers' floor

  // Runs one cutscene on the full screen canvas. paint gets the drawing tools, the size and the time.
  // cuts are the times of a quick dip to black.
  // stays: the next scene takes over the canvas when this one is cut short.
  function film({ clock, going, seconds, cuts, paint, stays, done = () => {} }) {
    const canvas = document.getElementById("crash");
    const g = fit(canvas);
    const w = canvas.width, h = canvas.height;
    canvas.hidden = false;
    (function frame() {
      const t = Math.max(0, clock());
      if (stays && !going()) return;
      if (!going() || t >= seconds) { canvas.hidden = true; if (going()) done(); return; }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.clearRect(0, 0, w, h);
      paint(g, w, h, t);
      g.setTransform(1, 0, 0, 1, 0, 0);
      const cut = 1 - Math.min(...cuts.map((at) => Math.abs(t - at))) / 0.18;
      if (cut > 0) {
        g.globalAlpha = cut;
        g.fillStyle = "#12061b";
        g.fillRect(0, 0, w, h);
        g.globalAlpha = 1;
      }
      requestAnimationFrame(frame);
    })();
  }

  const gold = (g, x0, x1) => linear(g, x0, 0, x1, 0, ["#8a4d16", "#ffdf9f", "#b9772a", "#fff1b8", "#a8651f"]);
  // One door leaf with an Art Deco fan on it
  function leaf(g, x, y, w, h, side) {
    g.fillStyle = gold(g, x, x + w);
    g.fillRect(x, y, w, h);
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.strokeStyle = "#5a2f1c90";
    g.lineWidth = h * 0.006;
    const mx = side < 0 ? x + w : x;
    for (const [cy, way] of [[y + h, -1], [y, 1]]) for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI;
      g.beginPath();
      g.moveTo(mx, cy);
      g.lineTo(mx + Math.cos(a) * h, cy + way * Math.sin(a) * h * 0.46);
      g.stroke();
    }
    for (const r of [0.16, 0.3, 0.44]) for (const cy of [y, y + h]) { g.beginPath(); g.arc(mx, cy, h * r, 0, TURN); g.stroke(); }
    g.restore();
    g.fillStyle = "#3a1c1080";
    g.fillRect(side < 0 ? x + w - h * 0.004 : x, y, h * 0.004, h);
  }
  function floorSign(g, x, y, size, text) {
    const w = size * (0.8 + text.length * 0.44);
    g.fillStyle = "#12061d";
    g.beginPath();
    g.roundRect(x - w / 2, y - size * 0.75, w, size * 1.5, size * 0.2);
    g.fill();
    g.lineWidth = size * 0.09;
    g.strokeStyle = "#ffcb72";
    g.stroke();
    g.font = `${size}px Anton, Impact, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#ff8f5c";
    g.fillText(text, x, y + size * 0.06);
  }

  function lift({ people, clock, going }) {
    const n = people.length;
    const hall = {};
    const sounds = [[0.1, () => sound.power()], [STRUT + 0.1, () => sound.engine(RIDE - STRUT - 0.6)], [RIDE, () => sound.fanfare()], [RIDE + 0.5, () => sound.tick()]].filter(([at]) => at > clock() - 0.3);

    // Everyone in a V, walking at the camera with the lift behind them... then into it
    function strut(g, w, h, t) {
      const c = w / 2, k = t / STRUT, zoom = 1 + smooth(k) * 0.22;
      hall.room ||= sheet(w, h, room.casino);
      g.translate(c, h * 0.5);
      g.scale(zoom, zoom);
      g.translate(-c, -h * 0.5);
      g.drawImage(hall.room, 0, 0);
      const dw = Math.min(h * 0.36, w * 0.6), dh = h * 0.42, y = h * 0.7;
      g.fillStyle = "#2a1018";
      g.fillRect(c - dw * 0.6, y - dh * 1.16, dw * 1.2, dh * 1.16);
      g.lineWidth = h * 0.012;
      g.strokeStyle = "#ffcb72";
      g.strokeRect(c - dw * 0.6, y - dh * 1.16, dw * 1.2, dh * 1.16);
      const open = smooth(clamp((t - 0.4) / 0.9)) * (1 - smooth(clamp((t - 2.68) / 0.4))) * 0.46;
      g.fillStyle = linear(g, 0, y - dh, 0, y, ["#fff1c9", "#ffb35c", "#7a3a1c"]);
      g.fillRect(c - dw / 2, y - dh, dw, dh);
      glow(g, c, y - dh * 0.4, h * 0.5 * (0.4 + open), "#ffcb72", "80");
      g.save();
      g.beginPath();
      g.rect(c - dw / 2, y - dh, dw, dh);
      g.clip();
      // From the front of the room to the lift. Whoever leads arrives first. Narrow screens get more rows.
      const reach = Math.max(1, Math.min(Math.ceil((n - 1) / 2), Math.floor((w * 0.42) / (h * 0.075)))), per = reach * 2 + 1;
      const rows = Math.ceil(n / per), last = reach + (rows - 1) * 1.5;
      const wide = Math.min(h * 0.12, (w * 0.37) / reach), lag = Math.min(0.11, 0.5 / last), tall = Math.min(h * 0.33, w * 0.5);
      const order = people.map((p, i) => {
        const at = i % per, row = Math.floor(i / per), rank = Math.ceil(at / 2);
        return { p, i, rank, row, side: at % 2 ? -1 : 1, share: smooth(clamp((k * 1.75 - (rank + row * 1.5) * lag) / 0.95)) };
      }).sort((a, b) => b.share - a.share || a.row - b.row);
      const walk = ({ p, i, rank, row, side, share }) => {
        const size = tall + (h * 0.2 - tall) * share, deep = Math.ceil(n / 5) - 1 - Math.floor(i / 5); // inside they stand five wide
        const spot = (i % 5 % 2 ? -1 : 1) * Math.ceil((i % 5) / 2) * dw * 0.165;
        const x = c + side * rank * wide * (1 - share) + spot * share, from = 0.965 - (rows - 1 - row) * 0.06, fy = h * (from + (0.69 - deep * 0.045 - from) * share);
        const going = share < 1, stride = Math.sin(t * 9 + i * 0.3);
        cast.draw(g, x, fy, size, p, { back: going, step: going ? stride * 0.11 : 0, bob: going ? Math.abs(stride) * 0.02 : 0 }, t + i);
      };
      order.filter((o) => o.share >= 1).sort((a, b) => a.i - b.i).forEach(walk); // in, turned around, and the doors close on them
      leaf(g, c - dw / 2 - dw * open, y - dh, dw / 2, dh, -1);
      leaf(g, c + dw * open, y - dh, dw / 2, dh, 1);
      g.restore();
      floorSign(g, c, y - dh * 1.08, h * 0.035, "1");
      order.filter((o) => o.share < 1).forEach(walk);
    }

    // Packed into the lift, trying not to look at each other, while the floors go by
    function ride(g, w, h, t) {
      const s = t - STRUT, k = clamp(s / (RIDE - STRUT - 0.35)), c = w / 2;
      const shake = Math.sin(s * 31) * h * 0.0015 * (1 - k);
      g.translate(0, shake);
      g.fillStyle = linear(g, 0, 0, w, 0, ["#2a0f1c", "#6d1d3f", "#8c2a4f", "#6d1d3f", "#2a0f1c"]);
      g.fillRect(0, -h * 0.1, w, h * 1.2);
      const pane = Math.min(w * 0.4, h * 0.62); // a window over the city, dropping away
      for (const side of [-1, 1]) {
        const x = c + side * (pane * 0.56) - pane / 2, y = h * 0.16, ph = h * 0.52;
        g.save();
        g.beginPath();
        g.roundRect(x, y, pane, ph, h * 0.012);
        g.clip();
        g.fillStyle = linear(g, 0, y, 0, y + ph, ["#1d0b3e", "#7a2f86", "#ff8f7a"]);
        g.fillRect(x, y, pane, ph);
        for (let i = 0; i < 9; i++) {
          const bw = pane * 0.15, bx = x + i * pane * 0.115 - 4, top = y + ph * (0.02 + ((i * 7 + (side + 1) * 2) % 5) * 0.1 + k * 0.72);
          g.fillStyle = i % 2 ? "#2c1450" : "#1c0d38";
          g.fillRect(bx, top, bw, ph * 2);
          g.fillStyle = "#ffcb7290";
          for (let q = 0; q < 14; q++) if ((q * 5 + i * 3) % 4) g.fillRect(bx + bw * (q % 2 ? 0.58 : 0.18), top + (q + 1) * ph * 0.06, bw * 0.2, ph * 0.022);
        }
        for (let i = 0; i < 4; i++) { // floors rushing past
          const fy = y + (((i / 4 + s * 1.9 * (1 - k * 0.7)) % 1) * 1.3 - 0.15) * ph;
          g.fillStyle = "#12061b";
          g.fillRect(x, fy, pane, h * 0.012);
        }
        g.restore();
        g.lineWidth = h * 0.012;
        g.strokeStyle = "#ffcb72";
        g.beginPath();
        g.roundRect(x, y, pane, ph, h * 0.012);
        g.stroke();
      }
      const rows = Math.ceil(n / Math.max(3, Math.min(8, Math.floor(w / (h * 0.11))))), per = Math.ceil(n / rows);
      const size = Math.min(h * (rows > 1 ? 0.36 : 0.44), (w / per) * 1.7), stand = (r) => h * 0.97 - (rows - 1 - r) * size * 0.38;
      const ground = Math.min(h * 0.88, stand(0) - size * 0.08);
      g.fillStyle = "#4b2414";
      g.fillRect(0, ground, w, h * 1.1 - ground);
      g.fillStyle = "#ffcb72";
      g.fillRect(0, Math.min(h * 0.72, ground - h * 0.012), w, h * 0.012); // the handrail
      for (let r = 0; r < rows; r++) people.slice(r * per, (r + 1) * per).forEach((p, i, row) => {
        const gap = Math.min(size * 0.62, (w * 0.92) / row.length), j = r * per + i;
        const pose = [{ l: [0.09, 0.42], r: [-0.09, 0.42] }, {}, { l: [-0.06, 0.42], r: [0.06, 0.42] }, { r: [0.1, 0.13] }][j % 4];
        cast.draw(g, c + (i - (row.length - 1) / 2) * gap, stand(r), size, p, { ...pose, bob: Math.max(0, Math.sin(s * 4.2 + (j % 2) * 0.4)) * 0.014 }, t + j);
      });
      const floor = Math.max(1, Math.round(1 + (TOP - 1) * smooth(k)));
      floorSign(g, c, h * 0.085, h * 0.055, floor === TOP ? "HIGH ROLLERS" : String(floor));
    }

    // The doors open on the table, and the camera falls into the wheel
    function arrive(g, w, h, t) {
      const s = t - RIDE, c = w / 2;
      const open = smooth(clamp((s - 0.25) / 0.9)), dive = clamp((s - 0.8) / 1.7);
      g.fillStyle = linear(g, 0, 0, 0, h, ["#160621", "#4a1440", "#160621"]);
      g.fillRect(0, 0, w, h);
      glow(g, c, h * 0.3, h * 0.9, "#ffcb72", "50");
      const size = h * (0.62 + dive ** 2 * 1.9), flat = 0.42 + smooth(dive) * 0.58;
      g.fillStyle = "#14603f"; // the felt
      g.beginPath();
      g.ellipse(c, h * (0.66 - 0.16 * dive), size * 1.5, size * 1.5 * flat * 0.62, 0, 0, TURN);
      g.fill();
      g.lineWidth = h * 0.02;
      g.strokeStyle = "#7c4a2b";
      g.stroke();
      hall.wheel ||= document.createElement("canvas");
      wheels.roulette(hall.wheel, null, 0, 0, 900);
      g.save();
      g.translate(c, h * (0.6 - 0.1 * dive));
      g.scale(1, flat);
      g.rotate(s * 1.6);
      g.drawImage(hall.wheel, -size / 2, -size / 2, size, size);
      g.restore();
      for (const side of [-1, 1]) leaf(g, side < 0 ? -open * c * 1.05 : c + open * c * 1.05, 0, c, h, side);
      const out = clamp((t - END + 0.45) / 0.45);
      if (out > 0) { g.globalAlpha = out; g.fillStyle = "#1d0b2e"; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
    }

    film({
      clock, going, seconds: END, cuts: [0, STRUT, RIDE],
      paint(g, w, h, t) {
        while (sounds.length && t >= sounds[0][0]) sounds.shift()[1]();
        (t < STRUT ? strut : t < RIDE ? ride : arrive)(g, w, h, t);
      }
    });
  }
  // ---------- The chase ----------
  const LOOSE = 2.1, RUN = 6, CHASED = 8.6;
  function marble(g, x, y, r, turn) {
    const f = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    f.addColorStop(0, "#ffffff");
    f.addColorStop(0.55, "#e9dff0");
    f.addColorStop(1, "#8d7f99");
    g.beginPath();
    g.arc(x, y, r, 0, TURN);
    g.fillStyle = f;
    g.fill();
    g.lineWidth = r * 0.035;
    g.strokeStyle = "#12061b";
    g.stroke();
    g.save();
    g.clip();
    g.translate(x, y);
    g.rotate(turn);
    g.strokeStyle = "#b7a6c4";
    g.lineWidth = r * 0.05;
    for (const [ox, oy, s] of [[-0.4, -0.3, 0.3], [0.45, 0.2, 0.22], [-0.1, 0.55, 0.26]]) { // scuffs, so you see it roll
      g.beginPath();
      g.arc(ox * r, oy * r, s * r, 0.4, 2.2);
      g.stroke();
    }
    g.restore();
  }
  function chase({ people, clock, going }) {
    const n = people.length, made = {};
    const sounds = [[0.1, () => sound.lever()], [LOOSE - 0.5, () => sound.power()], [LOOSE, () => sound.engine(RUN - LOOSE)], [RUN + 0.75, () => sound.crash()], [RUN + 1.3, () => sound.win()]].filter(([at]) => at > clock() - 0.3);

    function loose(g, w, h, t) {
      const c = w / 2, k = clamp(t / LOOSE), size = Math.min(h * 1.15, w * 1.15);
      g.fillStyle = linear(g, 0, 0, 0, h, ["#160621", "#14603f", "#0c3a28"]);
      g.fillRect(0, 0, w, h);
      made.wheel ||= document.createElement("canvas");
      wheels.roulette(made.wheel, null, null, 0, 900); // no ball in it: ours is the one on the loose
      const rattle = t > 0.7 ? Math.sin(t * 60) * h * 0.006 * k : 0;
      g.save();
      g.translate(c + rattle, h * 0.56);
      g.scale(1, 0.62);
      g.rotate(t * 5);
      g.drawImage(made.wheel, -size / 2, -size / 2, size, size);
      g.restore();
      const out = clamp((t - 1) / 1.05), a = t * 9; // round and round, then straight at us
      const x = c + Math.cos(a) * size * 0.4 * (1 - out), y = h * 0.56 + Math.sin(a) * size * 0.25 * (1 - out) - Math.sin(out * Math.PI) * h * 0.3;
      marble(g, x, y, h * (0.022 + out ** 2.4 * 0.9), t * 6);
    }

    const hallway = (g, w, h, shift) => {
      g.fillStyle = linear(g, 0, 0, 0, h, ["#1d0b2e", "#4a1550", "#6d1d4f"]);
      g.fillRect(0, 0, w, h);
      const bay = h * 0.62;
      for (let x = -(shift % (bay * 2)) - bay * 2, i = 0; x < w + bay; x += bay, i++) { // arches with lamps, sliding by
        g.fillStyle = "#1d0b2e90";
        g.beginPath();
        g.moveTo(x, h * 0.74);
        g.lineTo(x, h * 0.36);
        g.arc(x + bay * 0.34, h * 0.36, bay * 0.34, Math.PI, 0);
        g.lineTo(x + bay * 0.68, h * 0.74);
        g.fill();
        g.lineWidth = h * 0.007;
        g.strokeStyle = "#e0a05a";
        g.stroke();
        glow(g, x + bay * 0.84, h * 0.4, h * 0.17, "#ffcb72", "c0");
        g.fillStyle = "#fff3c4";
        g.fillRect(x + bay * 0.825, h * 0.37, bay * 0.03, h * 0.07);
      }
      g.fillStyle = "#ffcb72";
      g.fillRect(0, h * 0.74, w, h * 0.01);
      g.fillStyle = linear(g, 0, h * 0.75, 0, h, ["#a01c40", "#4a0c24"]);
      g.fillRect(0, h * 0.75, w, h);
      g.fillStyle = "#ffcb7260";
      const tile = h * 0.3;
      for (let x = -((shift * 1.25) % tile) - tile; x < w; x += tile) {
        g.beginPath();
        g.moveTo(x, h * 0.88); g.lineTo(x + tile * 0.25, h * 0.85); g.lineTo(x + tile * 0.5, h * 0.88); g.lineTo(x + tile * 0.25, h * 0.91);
        g.fill();
      }
    };
    // Everyone gets a lane, so the crowd stays readable. Narrow screens get more lanes.
    const crowd = (w, h, room) => {
      const lanes = w < h && n > 6 ? 5 : 3, size = Math.min(h * (n > 8 ? 0.22 : 0.27), room / Math.ceil(n / lanes) / 0.62);
      return { size, y: (i) => h * (0.97 - (lanes - 1 - (i % lanes)) * (lanes > 3 ? 0.045 : 0.05)), lane: (i) => i % lanes };
    };
    const ballSize = (w, h) => Math.min(h * 0.31, w * 0.27);
    function runner(g, w, h, t, p, i, x, { size, y }) {
      const stride = t * 15 + i * 1.9;
      const flail = Math.sin(stride);
      cast.draw(g, x, y(i), size, p, {
        lean: 0.16, step: flail * 0.19, bob: Math.abs(Math.cos(stride)) * 0.05, talk: i % 2 === 0,
        l: i % 3 ? [-0.3, 0.32 + flail * 0.16] : [-0.24, -0.12 + flail * 0.05], r: i % 3 ? [0.3, 0.32 - flail * 0.16] : [0.24, -0.12 - flail * 0.05]
      }, t + i);
    }
    const inRows = (lane) => people.map((p, i) => [p, i]).sort((a, b) => lane(a[1]) - lane(b[1]));
    function run(g, w, h, t) {
      const s = t - LOOSE, len = RUN - LOOSE;
      g.translate(Math.sin(t * 47) * h * 0.004, Math.sin(t * 39) * h * 0.005);
      hallway(g, w, h, s * h * 1.7);
      const r = ballSize(w, h), gain = smooth(s / len); // it is catching up
      marble(g, -r * 1.1 + gain * r * 1.45 + Math.sin(s * 3) * h * 0.01, h * 0.94 - r, r, s * 5.2);
      const from = r * 1.35 + w * 0.05, room = w * 0.96 - from, pack = crowd(w, h, room);
      for (const [p, i] of inRows(pack.lane)) runner(g, w, h, t, p, i, from + ((i + 0.5) / n) * room + Math.sin(t * 1.7 + i * 2.3) * pack.size * 0.1, pack);
    }

    // They dive in between the machines, and the ball jackpots the whole row
    function hit(g, w, h, t) {
      const s = t - RUN, bang = s - 0.75;
      const jolt = bang > 0 ? Math.exp(-bang * 5) * h * 0.03 : 0;
      g.translate(Math.sin(t * 60) * jolt, Math.cos(t * 53) * jolt);
      hallway(g, w, h, 0);
      const lit = bang > 0, blink = Math.floor(t * 9);
      const mh = h * 0.5, mw = mh * (wheels.SLOT.wide / wheels.SLOT.tall), count = Math.ceil(w / (mw * 0.72)) + 1;
      if (!made.off) {
        for (const [key, won] of [["off", 0], ["on", 777]]) {
          const c = made[key] = document.createElement("canvas");
          wheels.slots(c, { reels: won ? [4, 4, 4] : [0, 2, 3], last: [0, 2, 3], hand: null, won, spin: won ? { at: 0, landed: true } : null, screen: won ? "JACKPOT" : "INSERT CHIPS", who: null }, won ? JavlaGame.TIMES.slotsSpin + 100 : 0, mw);
        }
      }
      for (let i = 0; i < count; i++) g.drawImage(lit && (blink + i) % 5 ? made.on : made.off, w / 2 + (i - (count - 1) / 2) * mw * 0.72 - mw * 0.38, h * 0.32, mw, mh);
      const big = Math.min(h * 0.2, w * 0.32);
      g.font = `${big}px Anton, Impact, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      if (lit) glow(g, w / 2, h * 0.17, h * 0.55, "#ff4f93", "90");
      g.lineWidth = big * 0.06;
      g.strokeStyle = "#1d0b2e";
      g.strokeText("SLOTS", w / 2, h * 0.17);
      g.fillStyle = lit && blink % 4 ? "#fff0dc" : lit ? "#ff8fbb" : "#a05a98";
      g.fillText("SLOTS", w / 2, h * 0.17);
      const r = ballSize(w, h), stop = w * (w < h ? 0.1 : 0.17);
      const roll = Math.min(1, s / 0.75), back = lit ? Math.sin(clamp(bang / 0.9) * Math.PI) * h * 0.05 : 0;
      const from = stop + r + w * 0.05, room = w * 0.97 - from, pack = crowd(w, h, room);
      for (const [p, i] of inRows(pack.lane)) {
        const to = from + ((i + 0.5) / n) * room, k = smooth(clamp(s / 0.8));
        const x = to - (1 - k) * h * 0.25;
        if (k < 1) runner(g, w, h, t, p, i, x, pack);
        else { const jump = Math.abs(Math.sin(bang * 7 + i)) * 0.09 * clamp(bang * 2); cast.draw(g, x, pack.y(i), pack.size, p, { cheer: clamp(bang * 4), bob: jump }, t + i); }
      }
      marble(g, -r + (stop + r) * roll - back, h * 0.94 - r, r, roll * 5);
      if (lit) for (let i = 0; i < 110; i++) { // chips everywhere: a burst where the ball hit, then every machine pays out
        const rnd = (q) => Math.abs(Math.sin(i * 12.9898 + q * 78.233) * 43758.5453) % 1, burst = i < 45;
        const s = bang - (burst ? 0 : 0.1 + rnd(1) * 1.2);
        if (s < 0) continue;
        const x = burst ? stop + r + (rnd(2) - 0.35) * h * 1.5 * s : rnd(3) * w + (rnd(2) - 0.5) * h * 0.5 * s;
        const y = h * 0.6 - h * (0.6 + rnd(4) * 0.9) * s + h * 1.3 * s * s;
        if (y > h * 1.03) continue;
        g.save();
        g.translate(x, y);
        g.scale(1, Math.abs(Math.cos(t * 9 + i)));
        g.beginPath();
        g.arc(0, 0, h * 0.017, 0, TURN);
        g.fillStyle = ["#ffcb72", "#ff4f93", "#7a2bb0", "#fff0dc"][i % 4];
        g.fill();
        g.lineWidth = h * 0.004;
        g.strokeStyle = "#12061b";
        g.stroke();
        g.restore();
      }
      const out = clamp((t - CHASED + 0.4) / 0.4);
      if (out > 0) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = out; g.fillStyle = "#1d0b2e"; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
    }
    film({
      clock, going, seconds: CHASED, cuts: [0, RUN],
      paint(g, w, h, t) {
        while (sounds.length && t >= sounds[0][0]) sounds.shift()[1]();
        (t < LOOSE ? loose : t < RUN ? run : hit)(g, w, h, t);
        const flash = 1 - Math.abs(t - LOOSE) / 0.12;
        if (flash > 0) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = flash; g.fillStyle = "#e9dff0"; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
      }
    });
  }
  // ---------- 3, 2, 1 ----------
  // The crew lines up on the coast road and strikes a pose on every number. On GO they jump,
  // and the car comes drifting through (see party.js).
  function countdown({ people, clock, going }) {
    const n = people.length;
    let back, beat = Math.ceil(clock()) - 1;
    const palm = (g, x, y, s, lean) => {
      g.strokeStyle = g.fillStyle = "#1a0a2b";
      g.lineCap = "round";
      g.lineWidth = s * 0.05;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + lean * s * 0.05, y - s * 0.5, x + lean * s * 0.2, y - s);
      g.stroke();
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI * (i / 8) * 1.2 + Math.PI * 0.1, tx = x + lean * s * 0.2, ty = y - s;
        g.beginPath();
        g.moveTo(tx, ty);
        g.quadraticCurveTo(tx + Math.cos(a) * s * 0.3, ty + Math.sin(a) * s * 0.3 - s * 0.06, tx + Math.cos(a) * s * 0.45, ty + Math.sin(a) * s * 0.18 + s * 0.13);
        g.quadraticCurveTo(tx + Math.cos(a) * s * 0.26, ty + Math.sin(a) * s * 0.18, tx, ty);
        g.fill();
      }
    };
    const scenery = (g, w, h) => {
      const c = w / 2, line = h * 0.6;
      g.fillStyle = linear(g, 0, 0, 0, line, ["#1d0b3e", "#6d1f74", "#d8487f", "#ffb067"]);
      g.fillRect(0, 0, w, h);
      glow(g, c, line, h * 0.6, "#ffcb72", "a0");
      g.fillStyle = "#ffe9bd";
      g.beginPath();
      g.arc(c, line, h * 0.23, Math.PI, 0);
      g.fill();
      g.fillStyle = linear(g, 0, line, 0, h * 0.68, ["#7a2b6e", "#3d1758"]); // the sea
      g.fillRect(0, line, w, h * 0.1);
      g.fillStyle = linear(g, 0, h * 0.66, 0, h, ["#341a48", "#120820"]); // the road, running away from us
      g.beginPath();
      for (const [x, y] of [[c - h * 0.12, line], [c + h * 0.12, line], [c + h * 1.5, h], [c - h * 1.5, h]]) g.lineTo(x, y);
      g.fill();
      g.fillStyle = "#1a0a2b";
      for (const side of [-1, 1]) { g.beginPath(); for (const [x, y] of [[c + side * h * 0.12, line], [c + side * (w + h), line], [c + side * (w + h * 2), h], [c + side * h * 1.5, h]]) g.lineTo(x, y); g.fill(); }
      const wide = Math.min(w * 0.44, h * 0.72);
      palm(g, c - wide, h * 0.72, h * 0.52, 1);
      palm(g, c + wide, h * 0.72, h * 0.47, -1);
      palm(g, c - wide * 0.66, h * 0.64, h * 0.26, -1);
      palm(g, c + wide * 0.62, h * 0.64, h * 0.29, 1);
    };
    const POSES = [
      () => ({ l: [0.09, 0.42], r: [-0.09, 0.42] }), // arms crossed
      (i) => (i % 2 ? { r: [0.1, 0.12], l: [-0.26, 0.5] } : { l: [-0.1, 0.12], r: [0.26, 0.5] }), // hand to the shades
      (i) => (i % 2 ? { r: [0.36, 0.1], l: [-0.22, 0.52], lean: 0.1, step: 0.07 } : { l: [-0.36, 0.1], r: [0.22, 0.52], lean: -0.1, step: 0.07 }) // pointing out
    ];
    film({
      clock, going, seconds: 6, cuts: [0], stays: true,
      paint(g, w, h, t) {
        back ||= sheet(w, h, scenery);
        const at = Math.min(3, Math.floor(t)), since = t - at, go = at === 3, c = w / 2;
        if (at > beat) { beat = at; sound.count(go); }
        const slam = Math.exp(-since * 9), push = 1 + at * 0.035 + slam * 0.05; // every number shoves the camera in
        g.translate(c + Math.sin(t * 70) * slam * h * 0.012, h * 0.62 + Math.cos(t * 63) * slam * h * 0.012);
        g.scale(push, push);
        g.translate(-c, -h * 0.62);
        g.drawImage(back, 0, 0);
        g.save(); // dashes coming at us
        for (let i = 0; i < 9; i++) {
          const k = ((i / 9 + t * 0.35) % 1) ** 2.4, y = h * (0.6 + k * 0.42), s = 0.05 + k;
          g.fillStyle = "#ffcb72c0";
          g.fillRect(c - h * 0.012 * s, y, h * 0.024 * s, h * 0.07 * s);
        }
        g.restore();
        const ring = since / 0.55;
        if (ring < 1) {
          g.globalAlpha = 1 - ring;
          g.lineWidth = h * 0.03 * (1 - ring);
          g.strokeStyle = go ? "#7dffb0" : "#fff0dc";
          g.beginPath();
          g.arc(c, h * 0.33, h * (0.15 + ease(ring) * 0.6), 0, TURN);
          g.stroke();
          g.globalAlpha = 1;
        }
        const text = go ? "GO" : String(3 - at), size = Math.min(h * (go ? 0.42 : 0.48), w * 0.62) * (1 + slam * 1.5);
        const fade = go ? 1 : 1 - clamp((since - 0.86) / 0.14);
        g.save();
        g.globalAlpha = fade * clamp(since * 12 + 0.2);
        g.translate(c, h * (go ? 0.4 : 0.375));
        g.rotate((at % 2 ? 1 : -1) * 0.05 * (1 + slam * 2));
        g.font = `${size}px Anton, Impact, sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.lineJoin = "round";
        g.lineWidth = size * 0.1;
        g.strokeStyle = "#1d0b2e";
        g.strokeText(text, size * 0.02, size * 0.03);
        const m = size * 0.42;
        g.fillStyle = linear(g, 0, -m, 0, m, go ? ["#f4fff0", "#7dffb0", "#1d9c9c"] : ["#fff3c9", "#ffb15e", "#ff4f93", "#7a2bb0"]);
        g.fillText(text, 0, 0);
        g.restore();
        // The crew, in as many rows as it takes
        const rows = Math.ceil(n / (w < h ? 4 : 8)), per = Math.ceil(n / rows);
        const tall = Math.min(h * (rows > 2 ? 0.24 : rows > 1 ? 0.27 : 0.34), (w * 0.84) / per / 0.62);
        for (let r = 0; r < rows; r++) people.slice(r * per, (r + 1) * per).forEach((p, j, row) => {
          const i = r * per + j, x = c + (j - (row.length - 1) / 2) * tall * 0.62 + (rows > 1 && r % 2 ? tall * 0.14 : 0);
          const ground = h * 0.965 - (rows - 1 - r) * tall * 0.34;
          const hop = go ? Math.abs(Math.sin(since * 7 + i * 0.5)) * 0.16 : Math.exp(-since * 7) * 0.05;
          const pose = go ? { cheer: clamp(since * 6), talk: true, step: 0.06 } : POSES[(at + (r % 2)) % 3](i);
          g.fillStyle = "#00000050";
          g.beginPath();
          g.ellipse(x, ground, tall * 0.22, tall * 0.035, 0, 0, TURN);
          g.fill();
          cast.draw(g, x, ground, tall, p, { ...pose, bob: hop }, t + i);
        });
        if (go && since < 0.12) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.7 * (1 - since / 0.12); g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
      }
    });
  }
  return { lift, chase, countdown, film };
})();
