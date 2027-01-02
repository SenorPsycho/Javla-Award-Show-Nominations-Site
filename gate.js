// The stop before the wheel: a stage with velvet curtains and a painted sunset, and the prize wheel
// waiting under a satin cloth. The cloth comes off when the host presses the button.
// Kept calm on purpose: everything sways slowly and nothing blinks.
const gate = (() => {
  const TURN = Math.PI * 2;
  const UNVEIL = 2.3; // seconds
  const { glow, sheet, linear } = casino.tools;
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const smooth = (v) => v * v * (3 - 2 * v);
  const GOLD = ["#8a4d16", "#ffdf9f", "#b9772a", "#fff1b8", "#a8651f"];
  const shape = (g, points, colour) => {
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    g.closePath();
    g.fillStyle = colour;
    g.fill();
  };
  // Where things stand. Upright screens get a smaller wheel, with the signs above it.
  const plan = (w, h) => (w < h
    ? { r: Math.min(w * 0.34, h * 0.165), y: h * 0.47, floor: h * 0.655, lip: h * 0.77 }
    : { r: h * 0.235, y: h * 0.42, floor: h * 0.675, lip: h * 0.81 });

  // The painted backdrop: a striped sun going down over the sea, between palms
  function backdrop(g, w, h) {
    const { r, y, floor } = plan(w, h), c = w / 2, sea = floor - h * 0.1, sun = r * 1.5;
    g.fillStyle = linear(g, 0, 0, 0, sea, ["#1d0b3e", "#5a1f70", "#c43f7e", "#ff9a66"]);
    g.fillRect(0, 0, w, h);
    glow(g, c, y, sun * 1.9, "#ffcb72", "70");
    g.save();
    g.beginPath();
    g.rect(0, 0, w, sea);
    g.clip();
    g.fillStyle = linear(g, 0, y - sun, 0, sea, ["#fff1b8", "#ffcb72", "#ff6f8f"]);
    g.beginPath();
    g.arc(c, y + r * 0.1, sun, 0, TURN);
    g.fill();
    g.fillStyle = "#d94f80";
    for (let i = 0; i < 6; i++) g.fillRect(0, y + r * (0.05 + i * 0.2), w, r * (0.015 + i * 0.014));
    g.restore();
    g.fillStyle = linear(g, 0, sea, 0, floor, ["#8a2f7c", "#3b1658"]);
    g.fillRect(0, sea, w, floor - sea);
    g.fillStyle = "#ffcb7260"; // the sun on the water
    for (let i = 0; i < 6; i++) { const wide = sun * (1.5 - i * 0.16); g.fillRect(c - wide / 2, sea + (floor - sea) * (0.1 + i * 0.15), wide, h * 0.004); }
    g.strokeStyle = g.fillStyle = "#1d0b2e";
    g.lineCap = "round";
    for (const [x, tall, lean] of [[c - r * 1.75, r * 1.9, 1], [c - r * 2.25, r * 1.35, -1], [c + r * 1.8, r * 1.7, -1], [c + r * 2.3, r * 2, 1]]) {
      const tx = x + lean * tall * 0.14, ty = floor - tall;
      g.lineWidth = tall * 0.035;
      g.beginPath();
      g.moveTo(x, floor);
      g.quadraticCurveTo(x - lean * tall * 0.03, floor - tall * 0.5, tx, ty);
      g.stroke();
      for (let i = 0; i < 8; i++) {
        const a = Math.PI * (0.12 - (i / 7) * 1.24), far = tall * 0.38;
        g.beginPath();
        g.moveTo(tx, ty);
        g.quadraticCurveTo(tx + Math.cos(a) * far * 0.6, ty + Math.sin(a) * far * 0.6 - far * 0.18, tx + Math.cos(a) * far, ty + Math.sin(a) * far * 0.5 + far * 0.3);
        g.quadraticCurveTo(tx + Math.cos(a) * far * 0.5, ty + Math.sin(a) * far * 0.4, tx, ty);
        g.fill();
      }
    }
  }
  // The stage itself: boards, a carved gold edge, the front the button hangs on, and the dark house floor
  function boards(g, w, h) {
    const { floor, lip } = plan(w, h), c = w / 2, edge = h * 0.014, back = floor - h * 0.022;
    g.fillStyle = linear(g, 0, back, 0, floor, ["#54244f", "#8f4560"]);
    g.fillRect(0, back, w, floor - back);
    g.strokeStyle = "#2b0f2e80";
    g.lineWidth = Math.max(1, h * 0.002);
    for (let i = -16; i <= 16; i++) { g.beginPath(); g.moveTo(c + i * w * 0.045, back); g.lineTo(c + i * w * 0.052, floor); g.stroke(); }
    g.fillStyle = linear(g, 0, floor, 0, lip, ["#4a1440", "#2a0c2c"]);
    g.fillRect(0, floor, w, lip - floor);
    const bay = h * 0.14; // panels, each with a small gold wheel carved into it
    for (let i = -Math.ceil(w / bay / 2); i <= w / bay / 2; i++) {
      const x = c + i * bay, top = floor + h * 0.032, tall = lip - floor - h * 0.05, r = tall * 0.3;
      g.lineWidth = h * 0.0025;
      g.strokeStyle = "#d99a4e90";
      g.strokeRect(x - bay * 0.43, top, bay * 0.86, tall);
      g.beginPath();
      g.arc(x, top + tall / 2, r, 0, TURN);
      for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI; g.moveTo(x - Math.cos(a) * r, top + tall / 2 - Math.sin(a) * r); g.lineTo(x + Math.cos(a) * r, top + tall / 2 + Math.sin(a) * r); }
      g.stroke();
    }
    g.fillStyle = linear(g, 0, floor, 0, floor + edge, ["#fff1b8", "#d99a4e", "#7a3a1c"]);
    g.fillRect(0, floor, w, edge);
    g.fillStyle = linear(g, 0, lip, 0, h, ["#1a0826", "#3b1240"]);
    g.fillRect(0, lip, w, h - lip);
  }
  // One side curtain, hanging in folds. It is drawn once and then swayed in strips.
  function velvet(g, w, h) {
    const folds = Math.max(4, Math.round(w / (h * 0.06))), fold = w / folds;
    for (let i = 0; i < folds; i++) {
      g.fillStyle = linear(g, i * fold, 0, (i + 1) * fold, 0, ["#3d0a2c", "#a81c50", "#d6336c", "#8a1746", "#3d0a2c"]);
      g.fillRect(i * fold, 0, fold + 1, h);
    }
    g.fillStyle = linear(g, 0, 0, 0, h, ["#12061bb0", "#12061b30", "#12061b10", "#12061b70"]);
    g.fillRect(0, 0, w, h);
  }
  // Both curtains. open: 0 when they meet in the middle, 1 when they hang at the sides.
  // away: they come from outside the screen instead.
  function curtains(g, w, h, drape, open, t, low, away) {
    const dw = drape.width, strips = 24, sw = dw / strips, half = w / 2, wide = away ? half * (1 - open) : half + (dw - half) * open;
    if (wide < 1) return;
    for (const side of [-1, 1]) for (let i = 0; i < strips; i++) {
      const k = i / strips, x = k * wide + Math.sin(t * 0.7 + k * 4) * h * 0.003 * k;
      g.save();
      if (side > 0) { g.translate(w, 0); g.scale(-1, 1); }
      g.drawImage(drape, i * sw, 0, sw, drape.height, x, 0, wide / strips + h * 0.006, low);
      g.restore();
    }
    for (const x of [wide, w - wide]) { // a gold rope down the inner edge of each
      g.fillStyle = linear(g, x - h * 0.006, 0, x + h * 0.006, 0, GOLD);
      g.fillRect(x - h * 0.005, 0, h * 0.01, low);
    }
  }
  // The swags across the top, with a gold fringe
  function swags(g, w, h) {
    const count = Math.max(3, Math.round(w / (h * 0.34)) | 1), wide = w / count, drop = Math.min(h * 0.11, wide * 0.6);
    for (let i = 0; i < count; i++) {
      const x = i * wide, curve = (top, low) => { g.beginPath(); g.moveTo(x - wide * 0.04, top); g.quadraticCurveTo(x + wide / 2, low, x + wide * 1.04, top); };
      curve(h * 0.07, drop * 1.9 + h * 0.03);
      g.lineTo(x + wide * 1.04, 0);
      g.lineTo(x - wide * 0.04, 0);
      g.fillStyle = linear(g, 0, 0, 0, drop + h * 0.04, ["#3d0a2c", "#8a1746", "#c42a60", "#7a1440"]);
      g.fill();
      g.lineWidth = h * 0.003;
      for (const k of [0.25, 0.5, 0.75]) { curve(h * 0.07 * k, (drop * 1.9 + h * 0.03) * k); g.strokeStyle = "#3d0a2c90"; g.stroke(); }
      curve(h * 0.07, drop * 1.9 + h * 0.03);
      g.lineWidth = h * 0.011;
      g.strokeStyle = "#d99a4e";
      g.stroke();
      g.lineWidth = h * 0.003;
      g.strokeStyle = "#fff1b8";
      g.stroke();
    }
    for (let i = 0; i <= count; i++) { // a tassel where two swags meet
      const x = i * wide, y = h * 0.075;
      g.fillStyle = linear(g, x - h * 0.012, 0, x + h * 0.012, 0, GOLD);
      g.beginPath();
      g.arc(x, y, h * 0.014, 0, TURN);
      g.fill();
      shape(g, [[x - h * 0.008, y + h * 0.01], [x + h * 0.008, y + h * 0.01], [x + h * 0.015, y + h * 0.065], [x - h * 0.015, y + h * 0.065]], linear(g, x - h * 0.014, 0, x + h * 0.014, 0, GOLD));
    }
  }

  // The satin cloth. off: 0 while it hangs over the wheel, 1 when it has been whipped away.
  function cloth(g, x, y, r, hem, t, off) {
    const lift = off * off * r * 4.6, wide = r * (1.2 - off * 0.55), sway = (k) => Math.sin(t * 0.9 + k * 5) * r * 0.014 * (1 + off * 8);
    const top = y - r * 1.07, low = hem - off * r * 0.5, waves = 9;
    g.save();
    g.translate(off * r * 1.4, -lift);
    g.rotate(off * 0.5);
    const edge = Array.from({ length: waves * 12 + 1 }, (_, i) => { const k = i / (waves * 12); return [x + (k * 2 - 1) * wide + sway(k), low + Math.cos(k * waves * TURN) * r * 0.035 + Math.sin(k * Math.PI) * r * 0.05]; });
    const outline = () => {
      g.beginPath();
      g.moveTo(...edge[0]);
      g.bezierCurveTo(x - r * 1.1, y + r * 0.35, x - r * 1.16, top + r * 0.02, x, top);
      g.bezierCurveTo(x + r * 1.16, top + r * 0.02, x + r * 1.1, y + r * 0.35, ...edge.at(-1));
      for (const p of [...edge].reverse()) g.lineTo(...p);
    };
    outline();
    g.fillStyle = linear(g, x - wide, 0, x + wide, 0, ["#2b0f4a", "#6a2aa0", "#8f45c4", "#5a2390", "#2b0f4a"]);
    g.fill();
    g.save();
    g.clip();
    for (let i = 0; i < waves * 2; i++) { // folds, falling from the top of the wheel
      const k = (i + 0.5) / (waves * 2), bx = x + (k * 2 - 1) * wide + sway(k), tx = x + (k * 2 - 1) * r * 0.8, ty = y - Math.sqrt(Math.max(0, 1 - ((k * 2 - 1) * 0.8) ** 2)) * r * 0.45;
      g.beginPath();
      g.moveTo(tx, ty);
      g.quadraticCurveTo(tx + (bx - tx) * 0.3, y + r * 0.5, bx - r * 0.045, low + r * 0.1);
      g.lineTo(bx + r * 0.045, low + r * 0.1);
      g.quadraticCurveTo(tx + (bx - tx) * 0.3 + r * 0.02, y + r * 0.5, tx, ty);
      g.fillStyle = i % 2 ? "#1d0b2e70" : "#d9a6ff48";
      g.fill();
    }
    glow(g, x - r * 0.35, y - r * 0.6, r * 0.85, "#f0c8ff", "50"); // light on the shoulder
    g.restore();
    g.beginPath(); // a gold hem
    for (const [px, py] of edge) g.lineTo(px, py - r * 0.035);
    g.lineWidth = r * 0.05;
    g.lineJoin = "round";
    g.strokeStyle = "#ffcb72";
    g.stroke();
    // Embroidered on the front: a wheel with a question mark
    g.translate(x, y + r * 0.02);
    g.strokeStyle = g.fillStyle = "#ffcb72";
    g.lineWidth = r * 0.022;
    for (const at of [0.5, 0.58]) { g.beginPath(); g.arc(0, 0, r * at, 0, TURN); g.stroke(); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TURN; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42); g.lineTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5); g.stroke(); }
    g.font = `${r * 0.62}px Anton, Impact, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("?", 0, r * 0.03);
    g.restore();
  }

  let pulled = null; // when the host had the cloth taken off
  const unveil = () => { pulled = performance.now(); sound.whoosh(); setTimeout(sound.fanfare, 450); };

  // clock: seconds since the gate came up
  function play({ canvas, people, host, clock, going }) {
    let g, w, h, back, front, drape, top, prize;
    pulled = null;
    function size() {
      g = casino.tools.fit(canvas);
      w = canvas.width;
      h = canvas.height;
      const { r, lip } = plan(w, h);
      back = sheet(w, h, backdrop);
      front = sheet(w, h, (g) => boards(g, w, h));
      drape = sheet(Math.round(w < h ? w * 0.085 : Math.max(h * 0.12, w / 2 - h * 0.55)), Math.round(lip), velvet);
      top = sheet(w, h, swags);
      prize = wheels.face(Math.round(r * 2));
    }

    function paint(t, off) {
      const { r, y, floor, lip } = plan(w, h), c = w / 2;
      const gone = clamp(off / 0.9), shown = smooth(clamp((off - 0.35) / 0.8));
      g.clearRect(0, 0, w, h);
      g.drawImage(back, 0, 0);
      g.drawImage(front, 0, 0);

      // The wheel on its stand. Only the feet show until the cloth is gone.
      g.fillStyle = "#12061b70";
      g.beginPath();
      g.ellipse(c, floor - h * 0.006, r * 1.1, h * 0.012, 0, 0, TURN);
      g.fill();
      for (const side of [-1, 1]) {
        shape(g, [[c + side * r * 0.1, y], [c + side * r * 0.24, y], [c + side * r * 0.86, floor - h * 0.016], [c + side * r * 0.66, floor - h * 0.016]], linear(g, c + side * r * 0.1, 0, c + side * r * 0.86, 0, GOLD));
        g.fillStyle = "#1d0b2e";
        g.beginPath();
        g.arc(c + side * r * 0.76, floor - h * 0.012, h * 0.011, 0, TURN);
        g.fill();
      }
      if (off > 0) {
        glow(g, c, y, r * 2.1, "#fff1b8", Math.round(shown * 130).toString(16).padStart(2, "0"));
        g.fillStyle = "#1d0b2e";
        g.beginPath();
        g.arc(c, y, r * 1.06, 0, TURN);
        g.fill();
        g.save();
        g.translate(c, y);
        g.rotate(off * 0.5);
        g.drawImage(prize, -r, -r, r * 2, r * 2);
        g.restore();
      }
      if (gone < 1) cloth(g, c, y, r, floor - h * 0.035, t, gone);

      // Two soft spotlights, drifting over the stage
      for (const side of [-1, 1]) {
        const from = c + side * r * 2.6, to = c + Math.sin(t * 0.25 + side) * r * 0.3 * (1 - shown);
        g.globalAlpha = 0.16;
        shape(g, [[from - h * 0.01, 0], [from + h * 0.01, 0], [to + r * 1.15, floor], [to - r * 1.15, floor]], linear(g, 0, 0, 0, floor, ["#fff1b8", "#ffdf9f60", "#ffdf9f00"]));
        g.globalAlpha = 1;
      }

      // The curtains part as the scene comes up, and breathe a little after that
      curtains(g, w, h, drape, smooth(clamp(t / 1.8)), t, floor + h * 0.005);
      g.drawImage(top, 0, 0);

      // The host is on stage next to it, and throws an arm out when it is uncovered
      if (host) {
        const tall = Math.min(r * 0.8, h * 0.24), x = Math.min(w - tall * 0.3, c + r * 1.3 + tall * 0.3); // low enough for the rule above them
        const talk = !off && t > 1.8 && Math.sin(t * 0.9) > -0.2;
        cast.host(g, x, floor + h * 0.004, tall, host, { talk, l: off ? [-0.38, 0.08] : [-0.34, 0.3 + 0.02 * Math.sin(t * 2.5)], bob: 0.008 * Math.sin(t * 2) + 0.05 * shown * Math.abs(Math.sin(t * 6)) }, t);
      }

      // The players are the audience: backs to us, and now and then someone turns round
      const n = people.length, rows = Math.ceil(n / (w < h ? 5 : 15)), per = Math.ceil(n / rows);
      const tall = Math.min(h * (rows > 2 ? 0.115 : rows > 1 ? 0.13 : 0.15), (w * 0.94) / per / 0.62);
      const turning = Math.floor(t / 2.6) * 7 % n, beat = (t % 2.6) / 2.6;
      for (let r = 0; r < rows; r++) people.slice(r * per, (r + 1) * per).forEach((p, j, row) => {
        const i = r * per + j, x = c + (j - (row.length - 1) / 2) * tall * 0.72;
        const fy = h * 0.985 - (rows - 1 - r) * tall * 0.36;
        const facing = !off && i === turning && beat > 0.15 && beat < 0.85;
        const cheer = off ? shown : facing ? Math.sin(((beat - 0.15) / 0.7) * Math.PI) * 0.8 : 0;
        cast.draw(g, x, fy, tall, p, { back: !facing, cheer, bob: 0.008 * Math.sin(t * 1.6 + i) + (off ? Math.abs(Math.sin(t * 6 + i)) * 0.06 * shown : 0) }, t + i);
      });
    }

    size();
    addEventListener("resize", size);
    let still = null;
    (function frame() {
      if (!going()) return removeEventListener("resize", size);
      const view = calm.matches && `${w} ${h}`; // without motion, only draw what changed
      if (!view) paint(Math.max(0, clock()), pulled === null ? 0 : (performance.now() - pulled) / 1000);
      else if (view !== still) { still = view; paint(3, 0); }
      requestAnimationFrame(frame);
    })();
  }
  return { play, unveil, UNVEIL, tools: { velvet, curtains, swags, cloth } };
})();
