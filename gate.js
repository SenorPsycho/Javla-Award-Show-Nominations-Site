// The stop at the casino door: big wheels turning on both sides, loose ones rolling across the floor,
// the crew waiting in front, and a marquee of lights running around the host's button.
const gate = (() => {
  const TURN = Math.PI * 2;
  const { glow, sheet } = casino.tools;
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const ease = (t) => 1 - (1 - t) ** 3;

  function tyre(g, size) { // off the pink car
    const r = size / 2;
    g.translate(r, r);
    const disc = (radius, colour) => { g.fillStyle = colour; g.beginPath(); g.arc(0, 0, r * radius, 0, TURN); g.fill(); };
    disc(0.98, "#12061b");
    disc(0.9, "#2c1a3a");
    disc(0.68, "#ff4f93");
    disc(0.6, "#3b1658");
    g.strokeStyle = "#ffcb72";
    g.lineWidth = r * 0.13;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos((i / 5) * TURN) * r * 0.6, Math.sin((i / 5) * TURN) * r * 0.6);
      g.stroke();
    }
    disc(0.17, "#fff0dc");
  }

  // clock: seconds since the gate came up. button: the host's button once it is there, or null.
  function play({ canvas, people, clock, going, button }) {
    let g, w, h, prize, table, tire, opened = null;
    function size() {
      g = casino.tools.fit(canvas);
      w = canvas.width;
      h = canvas.height;
      prize = wheels.face(Math.round(bigWheel().r * 2));
      const small = Math.round(h * 0.15);
      table = document.createElement("canvas");
      wheels.roulette(table, null, null, 0, small);
      tire = sheet(small, small, tyre);
    }
    const bigWheel = () => (w < h ? { x: w * 0.05, y: h * 0.23, r: w * 0.34 } : { x: w * 0.04, y: h * 0.46, r: h * 0.34 });
    const spun = (image, x, y, r, angle) => {
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      g.drawImage(image, -r, -r, r * 2, r * 2);
      g.restore();
    };
    const bulb = (x, y, r, on) => {
      if (on) { g.fillStyle = "#ffcb7240"; g.beginPath(); g.arc(x, y, r * 2.3, 0, TURN); g.fill(); }
      g.fillStyle = on ? "#fff6dd" : "#a8406f";
      g.beginPath();
      g.arc(x, y, r, 0, TURN);
      g.fill();
    };

    function paint(t) {
      const box = button();
      if (box && opened === null) opened = t;
      const lit = box ? clamp((t - opened) / 0.5) : 0;
      const ratio = w / innerWidth;
      const mid = box ? (box.top + box.height / 2) * ratio : h * 0.68;
      g.clearRect(0, 0, w, h);

      // Light fanning out from where the button is, like the slices of a wheel
      const reach = Math.hypot(w, h);
      g.save();
      g.translate(w / 2, mid);
      g.rotate(t * 0.09);
      for (let i = 0; i < 20; i += 2) {
        g.fillStyle = i % 4 ? "#ffb35c" : "#ff4f93";
        g.globalAlpha = 0.07 + 0.08 * lit;
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, reach, (i / 20) * TURN, ((i + 1) / 20) * TURN);
        g.fill();
      }
      g.restore();

      // The big wheels roll in from the sides and keep turning
      const big = bigWheel(), come = ease(clamp(t / 1.1));
      for (const side of [-1, 1]) {
        const x = side < 0 ? big.x - (1 - come) * big.r * 2 : w - big.x + (1 - come) * big.r * 2;
        glow(g, x, big.y, big.r * 1.5, "#ff4f93", "48");
        g.fillStyle = "#1d0b2e";
        g.beginPath();
        g.arc(x, big.y, big.r * 1.09, 0, TURN);
        g.fill();
        spun(prize, x, big.y, big.r, -side * (t * 0.45 - (1 - come) * 4));
        for (let i = 0; i < 28; i++) bulb(x + Math.cos((i / 28) * TURN) * big.r * 1.04, big.y + Math.sin((i / 28) * TURN) * big.r * 1.04, big.r * 0.018, (i * -side + Math.floor(t * 7) + 280) % 4 < 2);
      }

      // Loose wheels rolling across the floor
      const roll = h * 0.058, ground = h * 0.8, lap = w + roll * 6;
      for (let i = 0; i < 4; i++) {
        const way = i % 2 ? -1 : 1, gone = (t * h * (0.17 + i * 0.03) + (i * lap) / 4) % lap;
        const x = way > 0 ? gone - roll * 3 : w + roll * 3 - gone;
        const hop = Math.abs(Math.sin(t * 2.6 + i * 2)) * roll * 0.35;
        g.fillStyle = "#00000060";
        g.beginPath();
        g.ellipse(x, ground, roll * 0.8, roll * 0.13, 0, 0, TURN);
        g.fill();
        spun([table, tire, prize, tire][i], x, ground - roll - hop, roll, (way * gone) / roll);
      }

      const bw = (box?.width || 0) * ratio, bh = (box?.height || 0) * ratio, x = w / 2, unit = bh * 0.1;
      const around = (out) => { g.beginPath(); g.roundRect(x - bw / 2 - out, mid - bh / 2 - out, bw + out * 2, bh + out * 2, unit + out); };
      if (box) { // a warm glow, and rings pushing outwards
        glow(g, x, mid, bw * (0.95 + 0.06 * Math.sin(t * 4)), "#ffb35c", "70");
        for (let i = 0; i < 3; i++) {
          const k = (t * 0.55 + i / 3) % 1;
          g.globalAlpha = (1 - k) * 0.7 * lit;
          g.lineWidth = unit * 0.7 * (1 - k) + 1;
          g.strokeStyle = i % 2 ? "#ffcb72" : "#ff4f93";
          around(unit * 3 + k * bh * 1.5);
          g.stroke();
        }
        g.globalAlpha = 1;
      }

      // The crew, looking up at the lights
      const n = people.length, rows = Math.ceil(n / (w < h ? 5 : 15)), per = Math.ceil(n / rows);
      const tall = Math.min(h * (rows > 2 ? 0.13 : rows > 1 ? 0.15 : 0.18), (w * 0.94) / per / 0.62);
      for (let r = 0; r < rows; r++) people.slice(r * per, (r + 1) * per).forEach((p, j, row) => {
        const i = r * per + j, x = w / 2 + (j - (row.length - 1) / 2) * tall * 0.66;
        const y = h * 0.975 - (rows - 1 - r) * tall * 0.36;
        const wave = Math.max(0, Math.sin(t * 1.7 - i * 0.55)); // arms go up one after the other
        g.fillStyle = "#00000060";
        g.beginPath();
        g.ellipse(x, y, tall * 0.22, tall * 0.035, 0, 0, TURN);
        g.fill();
        cast.draw(g, x, y, tall, p, { bob: wave * 0.05 * lit + 0.01 * Math.sin(t * 3 + i), cheer: wave * lit }, t + i);
      });

      // Around the button: a dark sign with a row of running bulbs
      if (!box) return;
      g.globalAlpha = lit;
      around(unit * 3.6);
      g.fillStyle = "#1d0b2e";
      g.fill();
      g.lineWidth = unit * 0.4;
      g.strokeStyle = "#ff4f93";
      g.stroke();
      const out = unit * 2, tw = bw + out * 2, th = bh + out * 2, length = (tw + th) * 2;
      const count = Math.round(length / (unit * 3.4) / 3) * 3;
      for (let i = 0; i < count; i++) {
        let d = (i / count) * length, px, py;
        if (d < tw) [px, py] = [d, 0];
        else if ((d -= tw) < th) [px, py] = [tw, d];
        else if ((d -= th) < tw) [px, py] = [tw - d, th];
        else [px, py] = [0, th - (d - tw)];
        bulb(x - tw / 2 + px, mid - th / 2 + py, unit * 0.62, (count + i - (Math.floor(t * 9) % 3)) % 3 === 0);
      }
      g.globalAlpha = 1;
    }

    size();
    addEventListener("resize", size);
    let still = null;
    (function frame() {
      if (!going()) return removeEventListener("resize", size);
      const view = calm.matches && `${w} ${h} ${!!button()}`; // without motion, only draw what changed
      if (!view) paint(Math.max(0, clock()));
      else if (view !== still) { still = view; opened = 0; paint(3); }
      requestAnimationFrame(frame);
    })();
  }
  return { play };
})();
