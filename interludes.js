// The cutscenes between the games. From the wheel to roulette, the whole crew struts into a gold
// lift, rides to the high rollers' floor, and the doors open onto the table. From roulette to the
// races, a giant roulette ball breaks loose and chases them out of the casino, onto horses, and
// over the fence of the racecourse.
const interludes = (() => {
  const { linear, glow, room, sheet, fit } = casino.tools;
  const { clamp, smooth } = extraction.tools;
  const TURN = Math.PI * 2;
  const ease = (t) => 1 - (1 - t) ** 3;
  const STRUT = 6.6, RIDE = 12; // seconds: when the walk to the lift and the ride up end
  const TOP = 37; // the high rollers' floor
  const JOLT = 2.7; // seconds into the ride

  const COVERED = 1.1; // by then a cutscene that starts on top of a game must hide all of it
  const FADE = 1.3; // a title lets go of the screen this long after the next game opens

  // A big neon word. Its letters drop in one by one, then light keeps running through them.
  // since: seconds since the word started to arrive.
  function neon(g, x, y, size, text, since) {
    g.save();
    g.font = `${size}px Anton, Impact, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    const letters = [...text], widths = letters.map((l) => g.measureText(l).width + size * 0.05);
    let at = x - widths.reduce((a, b) => a + b) / 2;
    letters.forEach((letter, i) => {
      const k = clamp((since - i * 0.09) / 0.4), lx = at + widths[i] / 2;
      at += widths[i];
      if (!k) return;
      const shine = 0.5 + 0.5 * Math.sin(since * 4 - i * 0.8);
      g.save();
      g.translate(lx, y - (1 - ease(k)) * size * 1.2 + Math.sin(since * 1.8 + i * 0.6) * size * 0.015);
      g.scale(1 + Math.sin(k * Math.PI) * 0.15, 1);
      g.globalAlpha *= k;
      g.lineWidth = size * 0.17;
      g.strokeStyle = "#1d0b2e";
      g.strokeText(letter, size * 0.02, size * 0.03);
      g.globalAlpha *= 0.45 + shine * 0.4;
      g.lineWidth = size * 0.1;
      g.strokeStyle = "#ff4f93";
      g.strokeText(letter, 0, 0);
      g.globalAlpha = k;
      g.fillStyle = linear(g, 0, -size * 0.45, 0, size * 0.45, ["#ffffff", shine > 0.6 ? "#fff1b8" : "#ffdf9f", "#ffb35c"]);
      g.fillText(letter, 0, 0);
      g.restore();
    });
    g.restore();
  }

  // Runs one cutscene on the full screen canvas. paint gets the drawing tools, the size and the time.
  // cuts are the times of a quick dip to black.
  // stays: the next scene takes over the canvas when this one is cut short.
  // opened: for a film that ends on a title. Seconds since the next game opened, or null before that.
  function film({ clock, going, seconds, cuts, paint, stays, opened = () => null, done = () => {} }) {
    const canvas = document.getElementById("crash");
    const g = fit(canvas);
    const w = canvas.width, h = canvas.height;
    canvas.hidden = false;
    (function frame() {
      const t = Math.max(0, clock());
      if (stays && !going()) return;
      const out = opened();
      canvas.style.opacity = out === null ? "" : 1 - smooth(clamp(out / FADE));
      if (!going() || t >= seconds || out >= FADE) { canvas.hidden = true; canvas.style.opacity = ""; if (going()) done(); return; }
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

  function lift({ people, clock, going, opened }) {
    const n = people.length;
    const hall = {};
    const sounds = [[0.15, () => sound.whoosh()], [1.3, () => sound.power()], [STRUT + 0.2, () => sound.engine(RIDE - STRUT - 1)], [STRUT + JOLT, () => sound.brake()], [RIDE, () => sound.tick()], [RIDE + 2, () => sound.fanfare()]].filter(([at]) => at > clock() - 0.3);
    // The lift's doors across the whole screen. k: 0 open, 1 shut
    function shut(g, w, h, k) {
      if (k <= 0) return;
      const c = w / 2, out = (1 - k) * c * 1.05;
      leaf(g, -out, 0, c, h, -1);
      leaf(g, c + out, 0, c, h, 1);
    }

    // Everyone in a V, walking at the camera with the lift behind them... then into it
    function strut(g, w, h, t) {
      const u = t - COVERED, len = STRUT - COVERED, c = w / 2, k = u / len;
      const dw = Math.min(h * 0.36, w * 0.6), dh = h * 0.42, y = h * 0.7;
      // At the end the camera goes right up to the doors, until they are all there is
      const near = smooth(clamp((u - len + 0.75) / 0.72)) ** 2, fill = Math.max(w / dw, h / dh) * 1.04;
      const zoom = (1 + smooth(k) * 0.22) * (1 - near) + fill * near, eye = h * 0.5 + (y - dh / 2 - h * 0.5) * near;
      g.save();
      hall.room ||= sheet(w, h, room.casino);
      g.translate(c, h * 0.5);
      g.scale(zoom, zoom);
      g.translate(-c, -eye);
      g.drawImage(hall.room, 0, 0);
      g.fillStyle = "#2a1018";
      g.fillRect(c - dw * 0.6, y - dh * 1.16, dw * 1.2, dh * 1.16);
      g.lineWidth = h * 0.012;
      g.strokeStyle = "#ffcb72";
      g.strokeRect(c - dw * 0.6, y - dh * 1.16, dw * 1.2, dh * 1.16);
      const open = smooth(clamp((u - 0.9) / 1)) * (1 - smooth(clamp((u - len + 1.25) / 0.5))) * 0.46;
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
        return { p, i, rank, row, side: at % 2 ? -1 : 1, share: smooth(clamp(((u - 0.5) / (len - 1.75) * 1.45 - (rank + row * 1.5) * lag) / 0.95)) };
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
      g.restore();
      shut(g, w, h, 1 - smooth(clamp((u - 0.1) / 1.1)));
    }

    // Packed into the lift, trying not to look at each other, while the floors go by
    function ride(g, w, h, t) {
      const s = t - STRUT, k = clamp(s / (RIDE - STRUT - 0.6)), c = w / 2;
      const since = s - JOLT, jolt = since > 0 ? Math.exp(-since * 3.5) : 0; // halfway up, the lift hiccups
      g.save();
      g.translate(0, Math.sin(s * 31) * h * 0.0015 * (1 - k) + Math.sin(since * 34) * jolt * h * 0.018);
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
        cast.draw(g, c + (i - (row.length - 1) / 2) * gap, stand(r), size, p, { ...pose, bob: Math.max(0, Math.sin(s * 4.2 + (j % 2) * 0.4)) * 0.014 + Math.max(0, Math.sin(clamp(since / 0.45) * Math.PI)) * 0.1, ...(since > 0 && since < 1 ? { l: [-0.2, 0.2], r: [0.2, 0.2], talk: true } : null) }, t + j);
      });
      const floor = Math.max(1, Math.round(1 + (TOP - 1) * smooth(k)));
      floorSign(g, c, h * 0.085, h * 0.055, floor === TOP ? "HIGH ROLLERS" : String(floor));
      // Every floor we pass throws a band of light down over everyone
      const band = ((s * 1.15) % 1) * h * 1.6 - h * 0.3;
      g.fillStyle = linear(g, 0, band - h * 0.2, 0, band + h * 0.2, ["#ffcb7200", "#ffcb7230", "#ffcb7200"]);
      g.fillRect(0, band - h * 0.2, w, h * 0.4);
      if (since > 0 && since < 0.7) { g.fillStyle = `rgba(18, 6, 27, ${Math.sin(since * 50) > 0 ? 0.55 : 0.15})`; g.fillRect(0, -h * 0.1, w, h * 1.2); }
      g.restore();
      shut(g, w, h, Math.max(1 - smooth(clamp(s / 0.9)), smooth(clamp((t - RIDE + 0.75) / 0.7))));
    }

    // The doors open on the table. The camera rises over it until the turning wheel fills the
    // picture, and that becomes the title, which keeps moving until the host opens the table.
    function chip(g, x, y, r, colour, turn) {
      g.save();
      g.translate(x, y);
      g.rotate(turn);
      g.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(turn * 1.7)));
      for (const [k, fill] of [[1, "#12061b"], [0.92, colour], [0.62, "#fff0dc"], [0.5, colour]]) { g.beginPath(); g.arc(0, 0, r * k, 0, TURN); g.fillStyle = fill; g.fill(); }
      g.strokeStyle = "#fff0dc";
      g.lineWidth = r * 0.2;
      g.setLineDash([r * 0.34, r * 0.55]);
      g.beginPath();
      g.arc(0, 0, r * 0.78, 0, TURN);
      g.stroke();
      g.restore();
    }
    function arrive(g, w, h, t) {
      const s = t - RIDE, c = w / 2, upright = w < h;
      const open = smooth(clamp((s - 0.2) / 1.2)), rise = smooth(clamp((s - 0.9) / 2)), on = clamp((s - 1.9) / 1);
      const mix = (from, to) => from + (to - from) * rise;
      const size = mix(h * 0.62, upright ? w * 1.5 : h * 1.12), flat = mix(0.42, 1), y = h * mix(0.6, upright ? 0.36 : 0.4);
      g.fillStyle = linear(g, 0, 0, 0, h, ["#160621", "#4a1440", "#160621"]);
      g.fillRect(0, 0, w, h);
      glow(g, c, h * 0.3, h * 0.9, "#ffcb72", "50");
      g.fillStyle = "#14603f"; // the felt, which grows until it is all there is
      g.beginPath();
      g.ellipse(c, mix(h * 0.66, y), mix(h * 0.93, Math.hypot(w, h)), mix(h * 0.24, Math.hypot(w, h)), 0, 0, TURN);
      g.fill();
      g.lineWidth = h * 0.02;
      g.strokeStyle = "#7c4a2b";
      g.stroke();
      if (on) { // warm light sweeping round
        g.save();
        g.translate(c, y);
        g.rotate(t * 0.12);
        g.fillStyle = "#ffcb72";
        g.globalAlpha = 0.1 * on;
        for (let i = 0; i < 18; i += 2) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, w + h, (i / 18) * TURN, ((i + 1) / 18) * TURN); g.fill(); }
        g.restore();
      }
      glow(g, c, y, size * 0.75, "#ffb35c", "60");
      if (!hall.wheel) { hall.wheel = document.createElement("canvas"); wheels.roulette(hall.wheel, null, null, 0, 1100); }
      g.save();
      g.translate(c, y);
      g.scale(1, flat);
      g.save();
      g.rotate(s * 0.55);
      g.drawImage(hall.wheel, -size / 2, -size / 2, size, size);
      g.restore();
      const a = -s * 1.7; // the ball runs the other way
      g.fillStyle = "#ffffff";
      g.strokeStyle = "#12061b";
      g.lineWidth = size * 0.003;
      g.beginPath();
      g.arc(Math.cos(a) * size * 0.425, Math.sin(a) * size * 0.425, size * 0.014, 0, TURN);
      g.fill();
      g.stroke();
      g.restore();
      if (on) {
        const shade = g.createRadialGradient(c, y, 0, c, y, Math.hypot(w, h) * 0.62);
        shade.addColorStop(0, "#1d0b2ea0");
        shade.addColorStop(0.45, "#1d0b2e70");
        shade.addColorStop(1, "#1d0b2ef0");
        g.globalAlpha = on;
        g.fillStyle = shade;
        g.fillRect(0, 0, w, h);
        g.globalAlpha = 1;
        for (let i = 0; i < 26; i++) { // chips raining, near ones bigger and faster
          const near = 0.5 + ((i * 7) % 10) / 14, r = h * 0.021 * near, drop = ((s - 1.9) * 0.16 * near + ((i * 0.618) % 1)) % 1;
          g.globalAlpha = on * clamp(drop * 8);
          chip(g, ((i * 0.381966 + 0.05) % 1) * w + Math.sin(t + i) * h * 0.02, drop * h * 1.1 - h * 0.05, r, ["#ff4f93", "#7a2bb0", "#ffb35c", "#c9233f"][i % 4], t * (0.8 + near) + i);
        }
        g.globalAlpha = 1;

        const type = Math.min(h * 0.27, w * 0.235), ty = h * (upright ? 0.34 : 0.29);
        glow(g, c, ty, type * 2.6, "#ff4f93", Math.round(on * (70 + 20 * Math.sin(t * 2.4))).toString(16).padStart(2, "0"));
        neon(g, c, ty, type, "ROULETTE", s - 2);
        g.globalAlpha = clamp((s - 3.1) / 0.5);
        g.font = `${type * 0.24}px Anton, Impact, sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.lineJoin = "round";
        g.lineWidth = type * 0.05;
        g.strokeStyle = "#1d0b2e";
        g.strokeText("Three rounds. One table.", c, ty + type * 0.78);
        g.fillStyle = "#ffcb72";
        g.fillText("Three rounds. One table.", c, ty + type * 0.78);
        g.globalAlpha = 1;

        // The crew comes in from both sides and lines up under the sign
        const rows = Math.ceil(n / (upright ? 5 : 8)), per = Math.ceil(n / rows);
        const tall = Math.min(h * (rows > 1 ? 0.19 : 0.25), (w * (upright ? 0.94 : 0.56)) / per / 0.64);
        for (let r = 0; r < rows; r++) people.slice(r * per, (r + 1) * per).forEach((p, j, row) => {
          const i = r * per + j, off = j - (row.length - 1) / 2, k = ease(clamp((s - 2 - Math.abs(off) * 0.06) / 1.3));
          const x = c + off * tall * 0.64 + (off < 0 ? -1 : 1) * (1 - k) * w * 0.6, ground = h * 0.855 - (rows - 1 - r) * tall * 0.42;
          const wave = Math.max(0, Math.sin(t * 2 - j * 0.7)) * clamp((s - 3.3) * 2);
          g.fillStyle = "#00000060";
          g.beginPath();
          g.ellipse(x, ground, tall * 0.22, tall * 0.035, 0, 0, TURN);
          g.fill();
          cast.draw(g, x, ground, tall, p, { step: k < 0.97 ? Math.sin(t * 11 + i) * 0.11 : 0, cheer: i % 3 === 1 ? 0 : wave, bob: wave * 0.05 + 0.01 * Math.sin(t * 3 + i), ...(i % 3 === 1 ? { l: [0.09, 0.42], r: [-0.09, 0.42] } : null) }, t + i);
        });
      }
      shut(g, w, h, 1 - open);
    }

    film({
      clock, going, opened, seconds: Infinity, cuts: [],
      paint(g, w, h, t) {
        while (sounds.length && t >= sounds[0][0]) sounds.shift()[1]();
        if (t < COVERED) return shut(g, w, h, smooth(clamp((t - 0.1) / 0.85))); // over the page with the wheel on it
        (t < STRUT ? strut : t < RIDE ? ride : arrive)(g, w, h, t);
      }
    });
  }
  // ---------- The chase ----------
  // Two clocks. t is real seconds. The world goes by on its own clock, which runs along with t until
  // the fence, where it drops into slow motion and then to a stop. Everything in their way uses that one.
  const LOOSE = 3.4, TITLE = 15.3, SLOW = 12.7, CALM = 14.7, STOP = 17, LAZY = 0.55; // t
  const HURDLES = [4.7, 6], SCOOP = 7.2, DOORS = 8.9, MOUNT = 0.85, FENCE = 13; // the world's clock. MOUNT: seconds from the doors to the saddle
  const SPEED = 1.7; // screen heights a second
  const LAST = SLOW + (CALM - SLOW) * LAZY;
  const world = (t) => (t < SLOW ? t : t < CALM ? SLOW + (t - SLOW) * LAZY : LAST + LAZY * (STOP - CALM) * (1 - (1 - clamp((t - CALM) / (STOP - CALM))) ** 2) / 2);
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
  function chase({ people, clock, going, opened }) {
    const n = people.length, made = {};
    const sounds = [
      [0.1, () => sound.whoosh()], [1.5, () => sound.lever()], [LOOSE - 0.4, () => sound.whoosh()], [LOOSE, () => sound.engine(DOORS - LOOSE)], ...HURDLES.map((at) => [at + 0.25, () => sound.chips(8)]),
      [SCOOP, () => sound.whoosh()], [DOORS - 0.3, () => sound.lever()], [DOORS + 1, () => sound.gallop?.(STOP - DOORS - 1.6)], [SLOW + 0.2, () => sound.whoosh()], [CALM - 0.5, () => sound.brake()], [TITLE, () => sound.crowd(4.5)], [TITLE + 0.3, () => sound.fanfare()]
    ].filter(([at]) => at > clock() - 0.3);
    const rnd = (i, q) => Math.abs(Math.sin(i * 12.9898 + q * 78.233) * 43758.5453) % 1;

    function loose(g, w, h, t) {
      const c = w / 2, k = clamp((t - 1) / (LOOSE - 1)), size = Math.min(h * 1.15, w * 1.15);
      g.fillStyle = linear(g, 0, 0, 0, h, ["#160621", "#14603f", "#0c3a28"]);
      g.fillRect(-w * 2, -h * 2, w * 5, h * 5);
      made.wheel ||= document.createElement("canvas");
      wheels.roulette(made.wheel, null, null, 0, 900); // no ball in it: ours is the one on the loose
      const rattle = t > 1.4 ? Math.sin(t * 60) * h * 0.006 * k : 0;
      g.save();
      g.translate(c + rattle, h * 0.56);
      g.scale(1, 0.62);
      g.rotate(t * 5);
      g.drawImage(made.wheel, -size / 2, -size / 2, size, size);
      g.restore();
      const out = clamp((t - LOOSE + 1.1) / 1.05), a = t * 9; // round and round, then straight at us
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
      const lanes = w < h && n > 6 ? 5 : 3, size = Math.min(h * (n > 8 ? 0.22 : 0.27), w * 0.42, room / Math.ceil(n / lanes) / 0.62);
      return { size, y: (i) => h * (0.97 - (lanes - 1 - (i % lanes)) * (lanes > 3 ? 0.045 : 0.05)) };
    };
    const ballSize = (w, h) => Math.min(h * 0.31, w * 0.27);
    const chip = (g, x, y, r, i, t) => {
      g.save();
      g.translate(x, y);
      g.rotate(i);
      g.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(t * 5 + i)));
      for (const [k, fill] of [[1, "#12061b"], [0.84, ["#ffcb72", "#ff4f93", "#7a2bb0", "#fff0dc"][i % 4]], [0.42, "#1d0b2e50"]]) { g.beginPath(); g.arc(0, 0, r * k, 0, TURN); g.fillStyle = fill; g.fill(); }
      g.restore();
    };
    const burst = (g, h, x, y, since, count, t) => {
      for (let i = 0; i < count && since > 0; i++) {
        const fy = y - h * (0.35 + rnd(i, 4) * 0.9) * since + h * 1.3 * since * since;
        if (fy < h * 1.03) chip(g, x + (rnd(i, 2) - 0.35) * h * 1.5 * since, fy, h * 0.017, i, t);
      }
    };
    function runner(g, w, h, t, p, i, x, { size, y }) {
      const stride = t * 15 + i * 1.9;
      const flail = Math.sin(stride);
      cast.draw(g, x, y(i), size, p, {
        lean: 0.16, step: flail * 0.19, bob: Math.abs(Math.cos(stride)) * 0.05, talk: i % 2 === 0,
        l: i % 3 ? [-0.3, 0.32 + flail * 0.16] : [-0.24, -0.12 + flail * 0.05], r: i % 3 ? [0.3, 0.32 - flail * 0.16] : [0.24, -0.12 - flail * 0.05]
      }, t + i);
    }
    // Outside: the sky, the sun and the sea stand still, the rest goes by at its own pace
    const coast = (g, w, h) => {
      g.fillStyle = linear(g, 0, 0, 0, h * 0.6, ["#2a1250", "#8a2a7a", "#f0588a", "#ffb56b"]);
      g.fillRect(0, 0, w, h);
      glow(g, w * 0.66, h * 0.55, h * 0.6, "#ffcb72", "90");
      g.fillStyle = linear(g, 0, h * 0.3, 0, h * 0.6, ["#fff1b8", "#ff9a6a"]);
      g.beginPath();
      g.arc(w * 0.66, h * 0.6, h * 0.2, Math.PI, 0);
      g.fill();
      g.fillStyle = linear(g, 0, h * 0.6, 0, h * 0.72, ["#c8548a", "#5a2470"]);
      g.fillRect(0, h * 0.6, w, h * 0.13);
      g.fillStyle = "#ffdf9f";
      for (let i = 0; i < 26; i++) { g.globalAlpha = 0.2 + rnd(i, 3) * 0.4; const long = h * (0.03 + rnd(i, 1) * 0.1); g.fillRect(w * 0.66 - long / 2 + (rnd(i, 2) - 0.5) * h * 0.3, h * (0.607 + (i / 26) * 0.1), long, h * 0.0035); }
      g.globalAlpha = 1;
    };
    const palm = (g, x, y, s, t, i) => {
      const lean = (i % 2 ? 1 : -1) * 0.1, tx = x + lean * s, ty = y - s;
      g.strokeStyle = g.fillStyle = "#2a1040";
      g.lineCap = "round";
      g.lineWidth = s * 0.05;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x, y - s * 0.5, tx, ty);
      g.stroke();
      for (let j = 0; j < 8; j++) {
        const a = -Math.PI * (j / 7) * 1.2 + Math.PI * 0.1 + Math.sin(t * 1.3 + j) * 0.03, cos = Math.cos(a), sin = Math.sin(a);
        g.beginPath();
        g.moveTo(tx, ty);
        g.quadraticCurveTo(tx + cos * s * 0.3, ty + sin * s * 0.3 - s * 0.06, tx + cos * s * 0.45, ty + sin * s * 0.18 + s * 0.13);
        g.quadraticCurveTo(tx + cos * s * 0.24, ty + sin * s * 0.16, tx, ty);
        g.fill();
      }
    };
    function beach(g, w, h, shift, t) {
      g.drawImage(made.coast ||= sheet(w, h, coast), 0, 0);
      const gap = h * 1.5, far = shift * 0.55;
      for (let k = Math.floor(far / gap); k * gap - far < w + h; k++) palm(g, k * gap - far + h * 0.4, h * 0.745, h * (0.44 + rnd(k & 7, 9) * 0.1), t, k);
      g.fillStyle = linear(g, 0, h * 0.72, 0, h * 0.755, ["#f2b98a", "#c97f78"]); // sand, then the promenade
      g.fillRect(0, h * 0.722, w, h * 0.04);
      g.fillStyle = linear(g, 0, h * 0.755, 0, h, ["#5a3470", "#24102f"]);
      g.fillRect(0, h * 0.755, w, h);
      g.fillStyle = "#ffcb72";
      g.fillRect(0, h * 0.755, w, h * 0.006);
      g.fillStyle = "#ffdf9f50";
      for (let x = -(shift % (h * 0.5)) - h * 0.5; x < w; x += h * 0.5) for (const [y, k] of [[0.82, 0.8], [0.915, 1]]) { g.beginPath(); for (const [a, b] of [[0, 0], [0.2, 0], [0.19, 0.008], [-0.01, 0.008]]) g.lineTo(x + a * h * k, h * (y + b)); g.fill(); }
    }
    // The course, when there is no better picture of it
    const plain = (g, w, h) => {
      coast(g, w, h);
      g.fillStyle = linear(g, 0, h * 0.6, 0, h, ["#3f9a63", "#1c5a42"]);
      g.fillRect(0, h * 0.6, w, h);
      g.fillStyle = "#fff0dc";
      g.fillRect(0, h * 0.63, w, h * 0.007);
      for (let x = 0; x < w; x += h * 0.14) g.fillRect(x, h * 0.63, h * 0.007, h * 0.04);
    };
    const turf = (g, x, w, h, shift) => {
      if (x > w) return;
      const from = Math.max(0, x);
      g.save();
      g.beginPath();
      g.rect(from, 0, w, h);
      g.clip();
      g.fillStyle = linear(g, 0, h * 0.74, 0, h, ["#3f9a63", "#1c5a42"]);
      g.fillRect(from, h * 0.74, w, h);
      g.fillStyle = "#ffffff12"; // mown stripes
      const wide = h * 0.34;
      for (let s = -(shift % (wide * 2)) - wide * 2; s < w + h; s += wide * 2) { g.beginPath(); for (const [a, b] of [[0, 0.74], [wide, 0.74], [wide * 0.6, 1], [-wide * 0.4, 1]]) g.lineTo(s + a, h * b); g.fill(); }
      g.restore();
    };
    function fence(g, x, h) { // a hedge with a white rail, and the water behind it
      g.fillStyle = linear(g, 0, h * 0.8, 0, h * 0.99, ["#7fc9f2", "#3a78c0"]);
      g.strokeStyle = "#e8f6ff";
      g.lineWidth = h * 0.005;
      g.beginPath();
      for (const [a, b] of [[0.03, 0.8], [0.47, 0.8], [0.55, 0.985], [0.09, 0.985]]) g.lineTo(x + a * h, b * h);
      g.closePath();
      g.fill();
      g.stroke();
      const face = (fill, low, high) => { g.fillStyle = fill; g.beginPath(); for (const [a, b] of [[-0.055, 0.795], [0.045, 0.985]]) g.lineTo(x + a * h, (b - low) * h); for (const [a, b] of [[0.045, 0.985], [-0.055, 0.795]]) g.lineTo(x + a * h, (b - high) * h); g.fill(); };
      face("#17452f", 0, 0.1);
      face("#2f7d4d", 0.03, 0.1);
      face("#fff0dc", 0.1, 0.115);
      face("#fff0dc", 0.055, 0.064);
      g.fillStyle = "#fff0dc";
      for (const k of [0, 0.5, 1]) g.fillRect(x + (-0.055 + k * 0.1) * h - h * 0.006, h * (0.795 + k * 0.19 - 0.125), h * 0.012, h * 0.125);
    }
    function front(g, x, h, t, hit) { // the casino's outside wall, seen from the side, with the door thrown open
      const swing = 1 - Math.exp(-Math.max(0, t - DOORS + 0.25) * 7), wide = h * 0.34 * swing;
      const light = g.createLinearGradient(x - h * 0.8, 0, x, 0);
      light.addColorStop(0, "#ffb56b00");
      light.addColorStop(1, "#ffb56b70");
      g.fillStyle = light;
      g.fillRect(x - h * 0.8, 0, h * 0.8, h);
      g.fillStyle = linear(g, x, 0, x + h * 0.1, 0, ["#3a1450", "#c2407f", "#e86a96"]);
      g.fillRect(x, 0, h * 0.1, h * 0.755);
      g.fillStyle = "#ffcb72";
      for (const y of [0.1, 0.13, 0.16]) g.fillRect(x, h * y, h * 0.11, h * 0.008);
      if (swing > 0.02) { // one big gold leaf, swinging away from us
        const points = [[0.1 * h, 0.34 * h], [0.1 * h + wide, 0.37 * h], [0.1 * h + wide, 0.725 * h], [0.1 * h, 0.755 * h]];
        g.beginPath();
        for (const [a, b] of points) g.lineTo(x + a, b);
        g.closePath();
        g.fillStyle = gold(g, x + h * 0.1, x + h * 0.1 + wide);
        g.fill();
        g.lineWidth = h * 0.006;
        g.strokeStyle = "#5a2f1c";
        g.stroke();
      }
      for (let i = 0; i < 9; i++) { // the awning
        g.fillStyle = i % 2 ? "#fff0dc" : "#c92a55";
        g.beginPath();
        for (const [a, b] of [[i, 0], [i + 1, 0], [i * 1.12 + 1.3, 1], [i * 1.12 + 0.1, 1]]) g.lineTo(x + h * (0.1 + a * 0.05), h * (0.255 + b * 0.07));
        g.fill();
      }
      if (hit > 0) { // the ball came through as well
        g.fillStyle = "#1d0b2e";
        g.beginPath();
        for (const [a, b] of [[0, 0.3], [0.05, 0.36], [0.11, 0.33], [0.11, 0.756], [0, 0.756]]) g.lineTo(x + a * h, b * h);
        g.fill();
      }
    }

    // One long run to the right: down the hall, out of the doors, onto the horses, along the beach,
    // over the fence, and up to the grandstand.
    function run(g, w, h, t) {
      const u = world(t), s = t - LOOSE, upright = w < h, pace = SPEED * h, shift = (u - LOOSE) * pace;
      const at = (when, x = w * 0.5) => x + (when - u) * pace; // where something that is at x at that time is now
      const door = at(DOORS), rail = at(FENCE, w * 0.6), calmed = smooth(clamp((t - TITLE) / 1.9)), course = smooth(clamp((t - SLOW - 0.5) / 1.6));
      const jolt = h * 0.003 * (1 - clamp((t - DOORS) / 0.8)) * clamp(s), close = 1 + 0.1 * Math.sin(clamp((t - SCOOP + 0.3) / 1.6) * Math.PI);
      g.translate(Math.sin(t * 47) * jolt, Math.sin(t * 39) * jolt);
      g.translate(w * 0.1, h * 0.95);
      g.scale(close, close);
      g.translate(-w * 0.1, -h * 0.95);

      // ---------- Where they are ----------
      if (door < w * 1.02) {
        if (course < 1) {
          beach(g, w, h, shift, t);
          turf(g, rail, w, h, shift);
        }
        if (course) { // the stands come closer, and by the end the picture stands still
          const near = 1 + 0.14 * (1 - smooth(clamp((t - SLOW) / (STOP - SLOW))));
          g.save();
          g.globalAlpha = course;
          g.translate(w / 2, h * 0.75);
          g.scale(near, near);
          g.translate(-w / 2, -h * 0.75);
          g.drawImage(made.course ||= sheet(w, h, (q, qw, qh) => (typeof derby === "object" && derby.course ? derby.course : plain)(q, qw, qh)), 0, 0);
          g.restore();
        }
      }
      const r = ballSize(w, h), bx = -r * 1.1 + 1.7 * r * smooth(clamp(s / (DOORS - LOOSE - 0.6))), by = h * 0.94 - r;
      const through = DOORS + (w * 0.5 - bx - r) / pace; // when the ball gets to the doors
      if (door > -h * 0.7) {
        if (door > 0) {
          g.save();
          g.beginPath();
          g.rect(-w * 0.2, -h * 0.2, door + w * 0.2, h * 1.4);
          g.clip();
          hallway(g, w, h, shift);
          g.restore();
        }
        front(g, door, h, t, u - through);
      }
      for (const when of [5.4, 7.6]) { // the way to the races
        const x = at(when);
        if (x < -h || x > w + h * 0.1) continue;
        g.textAlign = "left";
        g.textBaseline = "middle";
        g.font = `${h * 0.095}px Anton, Impact, sans-serif`;
        const wide = g.measureText("RACES").width;
        g.fillStyle = "#12061d";
        g.strokeStyle = "#ffcb72";
        g.lineWidth = h * 0.007;
        g.beginPath();
        g.roundRect(x, h * 0.1, wide + h * 0.22, h * 0.15, h * 0.02);
        g.fill();
        g.stroke();
        g.fillStyle = "#ff8fbb";
        g.fillText("RACES", x + h * 0.035, h * 0.18);
        g.fillStyle = "#ffcb72";
        g.beginPath();
        for (const [a, b] of [[0, -0.012], [0.06, -0.012], [0.06, -0.035], [0.12, 0], [0.06, 0.035], [0.06, 0.012], [0, 0.012]]) g.lineTo(x + wide + h * (0.065 + a), h * (0.177 + b));
        g.fill();
      }
      if (rail < w * 1.2 && rail > -h * 0.8) fence(g, rail, h);

      for (const when of HURDLES) { // stacks of chips in the way: they jump, the ball doesn't
        const x = at(when, w * 0.6), smash = when + (w * 0.6 - bx - r) / pace;
        if (u < smash && x < w * 1.2) for (let q = 0; q < 3; q++) for (let k = 0; k < 4 + (q % 2) * 2; k++) {
          g.fillStyle = (k + q) % 2 ? "#fff0dc" : ["#ff4f93", "#ffcb72", "#7a2bb0"][q];
          g.strokeStyle = "#12061b";
          g.lineWidth = h * 0.003;
          g.beginPath();
          g.ellipse(x + (q - 1) * h * 0.062, h * (0.935 - k * 0.014), h * 0.031, h * 0.011, 0, 0, TURN);
          g.fill();
          g.stroke();
        }
        burst(g, h, bx + r, h * 0.9, u - smash, 34, t);
      }

      const since = t - TITLE - 0.3, size = Math.min(h * 0.22, w * 0.2), y = h * (upright ? 0.24 : 0.185);
      if (calmed) {
        g.fillStyle = linear(g, 0, 0, 0, h * 0.55, ["#12061ba0", "#12061b00"]); // makes the sky dark enough to read it on
        g.globalAlpha = calmed;
        g.fillRect(-w, -h * 0.2, w * 3, h * 0.75);
        glow(g, w / 2, y, h * 0.55, "#ff4f93", "70");
        g.globalAlpha = 1;
      }

      // ---------- The crew ----------
      const from = r * 1.35 + w * 0.05, room = w * 0.95 - from, pack = crowd(w, h, room), lanes = upright && n > 6 ? 5 : 3;
      const steed = Math.min(h * (n > 8 ? 0.27 : 0.33), w * 0.45, room / Math.ceil(n / lanes) / (upright ? 0.85 : 1.05)); // how tall a horse with its rider is
      const rows = Math.ceil(n / (upright ? 3 : n > 10 ? 5 : 6)), per = Math.ceil(n / rows);
      const tall = Math.min(h * (rows > 2 ? 0.215 : rows > 1 ? 0.25 : 0.33), (w * (upright ? 0.96 : 0.9)) / per / 1.18), deep = Math.min(tall * 0.42, h * 0.075);
      const spot = (i) => {
        const row = Math.floor(i / per), many = Math.min(per, n - row * per);
        const runX = from + ((i + 0.5) / n) * room + Math.sin(t * 1.7 + i * 2.3) * pack.size * 0.1 * (1 - calmed), titleX = w / 2 + ((i % per) - (many - 1) / 2) * tall * 1.16;
        return { x: runX + (titleX - runX) * calmed, y: pack.y(i) + (h * 0.865 - (rows - 1 - row) * deep - pack.y(i)) * calmed, size: steed + (tall - steed) * calmed };
      };
      const shade = (x, y, size) => { g.fillStyle = "#00000038"; g.beginPath(); g.ellipse(x, y, size * 0.5, size * 0.045, 0, 0, TURN); g.fill(); };
      const onBall = (i) => n > 1 && i === 0 && u > SCOOP;
      const draw = (p, i) => {
        const { x, y, size } = spot(i), up = DOORS + (w * 0.5 - x) / pace + MOUNT + (i % 3) * 0.08; // when this one is in the saddle
        const waits = x + Math.max(0, up - u) * pace, rides = u >= up, near = clamp((u - up) / 0.35);
        if (waits < w + size) {
          const k = (rail + h * 0.25 - x) / (h * 0.62), leap = Math.abs(k) < 1 ? Math.cos(k * Math.PI / 2) : 0, gait = near * (1 - smooth(clamp((t - CALM) / (STOP - CALM))));
          const wave = Math.max(0, Math.sin(t * 2.2 - i * 0.6)) * clamp((t - TITLE - 1.6) * 1.5);
          shade(waits, y, size);
          horses.draw(g, waits, y, size, i % 6, {
            rider: rides ? p : null, gait, stride: u * 15 + i * 1.3, up: (leap * h * 0.19) / size,
lean: leap ? -0.28 * Math.sin(k * Math.PI) : 0, cheer: rides ? Math.max(wave, leap > 0.3 ? leap * 0.6 * (i % 2) : 0) : 0, look: 0
          }, t + i);
        }
        if (rides) return;
        let px = x, py = y, body = pack.size;
        for (const j of HURDLES) { const k = (at(j, w * 0.6) - x) / (h * 0.34); if (Math.abs(k) < 1) py = y - Math.cos(k * Math.PI / 2) * h * 0.13; }
        if (onBall(i)) { // too slow: the ball picks them up, and they have to run on top of it
          const k = smooth(clamp((u - SCOOP) / 0.5));
          px += (Math.max(bx, body * 0.3) - px) * k;
          py += (by - r * 0.97 - py) * k - Math.sin(k * Math.PI) * h * 0.1;
          body *= 1 - 0.25 * k;
        }
        const jump = clamp((u - up + 0.5) / 0.5); // into the saddle
        if (jump) { px += (waits - px) * smooth(jump); py += (y - size * 0.3 - py) * jump - Math.sin(jump * Math.PI) * h * 0.13; body += (size * 0.62 - body) * jump; }
        if (jump) cast.draw(g, px, py, body, p, { l: [-0.3, -0.05], r: [0.3, -0.05], step: 0.15, talk: true }, t + i);
        else runner(g, w, h, t, p, i, px, { size: body, y: () => py });
      };
      const order = people.map((p, i) => [p, i]).sort(([, a], [, b]) => spot(a).y - spot(b).y), last = onBall(0) && u < DOORS + 2;
      for (const [p, i] of order) if (!last || i) draw(p, i);

      // The ball can't jump. It bumps into the hedge, hops over, and flops into the water
      const bump = FENCE + (w * 0.6 - h * 0.06 - bx - r) / pace, after = (u - bump) / LAZY;
      if (after < 0) marble(g, bx, by, r, s * 5.2);
      else if (after < 2.4) {
        const k = clamp(after / 0.8), sunk = clamp((after - 0.8) / 0.5);
        g.save();
        if (k === 1) { g.beginPath(); g.rect(-w, -h, w * 3, h * 1.965); g.clip(); }
        marble(g, rail - h * 0.06 - r + (h * 0.4 + r) * k, by - Math.sin(k * Math.PI) * h * 0.13 + smooth(sunk) * r * 1.1, r, s * 5.2 - after);
        g.restore();
        const wet = (after - 0.75) * 0.9;
        for (let i = 0; i < 46 && wet > 0 && wet < 1.5; i++) { // splash
          const fy = h * 0.95 - h * (0.3 + rnd(i, 4) * 0.8) * wet + h * 1.3 * wet * wet;
          if (fy > h * 0.97) continue;
          g.beginPath();
          g.arc(rail + h * 0.34 + (rnd(i, 2) - 0.5) * h * 1.1 * wet, fy, h * (0.005 + rnd(i, 6) * 0.01), 0, TURN);
          g.fillStyle = i % 3 ? "#bfe6ff" : "#ffffff";
          g.fill();
        }
      }
      if (last) draw(people[0], 0);
      for (let i = 0; i < 26; i++) { // plaster off the wall, as the ball comes through it
        const q = u - through, fy = h * 0.55 - h * (0.1 + rnd(i, 4) * 0.7) * q + h * 1.3 * q * q;
        if (q <= 0 || fy > h) continue;
        g.save();
        g.translate(door + h * 0.05 + (rnd(i, 2) + 0.2) * h * 1.6 * q, fy);
        g.rotate(q * 5 + i);
        g.fillStyle = ["#e86a96", "#c2407f", "#ffcb72"][i % 3];
        g.fillRect(-h * 0.012, -h * 0.008, h * 0.024, h * 0.016);
        g.restore();
      }

      // ---------- THE DERBY ----------
      if (!calmed) return;
      neon(g, w / 2, y, size, "THE DERBY", since);
      g.globalAlpha = clamp((since - 1.1) / 0.5);
      g.font = `${size * 0.26}px Anton, Impact, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineJoin = "round";
      g.lineWidth = size * 0.055;
      g.strokeStyle = "#1d0b2e";
      g.strokeText("One race. Six horses.", w / 2, y + size * 0.84);
      g.fillStyle = "#ffcb72";
      g.fillText("One race. Six horses.", w / 2, y + size * 0.84);
      for (let i = 0; i < 26; i++) { // old betting slips, drifting down
        const fall = (rnd(i, 5) + (t - TITLE) * (0.05 + rnd(i, 6) * 0.05)) % 1;
        g.save();
        g.globalAlpha = calmed * clamp((0.9 - fall) * 8) * clamp(fall * 10);
        g.translate(rnd(i, 7) * w + Math.sin(t * 0.8 + i) * h * 0.03, fall * h);
        g.rotate(Math.sin(t + i) * 0.8);
        g.scale(1, 0.3 + 0.7 * Math.abs(Math.cos(t * 1.4 + i)));
        g.fillStyle = ["#fff0dc", "#ffdf9f", "#ffb3cf"][i % 3];
        g.fillRect(-h * 0.007, -h * 0.011, h * 0.014, h * 0.022);
        g.restore();
      }
      g.globalAlpha = 1;
    }

    film({
      clock, going, opened, seconds: Infinity, cuts: [],
      paint(g, w, h, t) {
        while (sounds.length && t >= sounds[0][0]) sounds.shift()[1]();
        g.save();
        if (t < 1) { // the roulette wheel comes up out of the floor and swallows the table
          const k = smooth(t / 0.95), y = h * (1.3 - 0.74 * k), r = Math.max(1, Math.hypot(w, h) * 0.72 * k);
          g.fillStyle = "#ffcb72";
          g.beginPath();
          g.arc(w / 2, y, r + h * 0.012, 0, TURN);
          g.fill();
          g.beginPath();
          g.arc(w / 2, y, r, 0, TURN);
          g.clip();
          g.translate(0, y - h * 0.56);
          g.translate(w / 2, h * 0.56);
          g.scale(0.4 + 0.6 * k, 0.4 + 0.6 * k);
          g.translate(-w / 2, -h * 0.56);
        }
        (t < LOOSE ? loose : run)(g, w, h, t);
        g.restore();
        const veil = smooth(1 - clamp(Math.abs(t - LOOSE) / 0.35)); // the ball fills the picture, and behind it is the hall
        if (veil > 0) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = veil; g.fillStyle = "#85759a"; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
      }
    });
  }
  // ---------- 3, 2, 1 ----------
  // The crew lines up on the coast road and strikes a pose on every number. On GO they jump,
  // and the car comes drifting through (see party.js).
  function countdown({ people, host, clock, going }) {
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
        // The host stands on the left, a bit closer, counting down. The players are in as many rows as it takes
        const mid = c + w * 0.08;
        const rows = Math.ceil(n / (w < h ? 4 : 8)), per = Math.ceil(n / rows);
        const tall = Math.min(h * (rows > 2 ? 0.24 : rows > 1 ? 0.27 : 0.34), (w * 0.7) / per / 0.62);
        for (let r = 0; r < rows; r++) people.slice(r * per, (r + 1) * per).forEach((p, j, row) => {
          const i = r * per + j, x = mid + (j - (row.length - 1) / 2) * tall * 0.62 + (rows > 1 && r % 2 ? tall * 0.14 : 0);
          const ground = h * 0.965 - (rows - 1 - r) * tall * 0.34;
          const hop = go ? Math.abs(Math.sin(since * 7 + i * 0.5)) * 0.16 : Math.exp(-since * 7) * 0.05;
          const pose = go ? { cheer: clamp(since * 6), talk: true, step: 0.06 } : POSES[(at + (r % 2)) % 3](i);
          g.fillStyle = "#00000050";
          g.beginPath();
          g.ellipse(x, ground, tall * 0.22, tall * 0.035, 0, 0, TURN);
          g.fill();
          cast.draw(g, x, ground, tall, p, { ...pose, bob: hop }, t + i);
        });
        if (host) {
          const size = Math.min(h * 0.36, w * 0.34), x = Math.max(size * 0.36, mid - Math.min(w * 0.4, per * tall * 0.31 + size * 0.45)), ground = h * 0.985;
          g.fillStyle = "#00000050";
          g.beginPath();
          g.ellipse(x, ground, size * 0.22, size * 0.035, 0, 0, TURN);
          g.fill();
          cast.host(g, x, ground, size, host, { talk: since < 0.6, l: go ? [-0.3, -0.02] : [-0.26, 0.02 + 0.1 * clamp(since * 4)], bob: go ? Math.abs(Math.sin(since * 7)) * 0.1 : Math.exp(-since * 7) * 0.04 }, t);
        }
        if (go && since < 0.12) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.7 * (1 - since / 0.12); g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
      }
    });
  }
  return { lift, chase, countdown, film, COVERED, tools: { neon } };
})();
