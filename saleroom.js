// The sale itself: the award on its pedestal, the auctioneer, and a masked crowd. When someone
// bids, a paddle goes up at a random seat, so the crowd never gives the bidder away.
// Everything is 200 units tall, around 0,0.
const saleroom = (() => {
  const TURN = Math.PI * 2;
  const paint = (g, x0, y0, x1, y1, ...colours) => {
    const f = g.createLinearGradient(x0, y0, x1, y1);
    colours.forEach((c, i) => f.addColorStop(i / (colours.length - 1), c));
    return f;
  };
  const GOLD = (g, r) => paint(g, -r, -r, r, r, "#fff6cf", "#ffcb72", "#b9772a", "#ffdf9f", "#a8651f");
  const box = (g, x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };
  const poly = (g, points, fill) => { g.beginPath(); for (const p of points) g.lineTo(...p); g.closePath(); g.fillStyle = fill; g.fill(); };
  const dot = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, TURN); g.fillStyle = fill; g.fill(); };
  const halo = (g, x, y, r, colour, alpha) => {
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, colour + alpha);
    f.addColorStop(1, colour + "00");
    g.fillStyle = f;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };

  // The golden props, about 60 units across, standing on y = 0
  const PROPS = {
    controller(g, gold) {
      box(g, -34, -46, 68, 28, 14, gold);
      for (const s of [-1, 1]) { g.save(); g.translate(s * 26, -26); g.rotate(-s * 0.35); box(g, -9, -8, 18, 32, 9, gold); g.restore(); }
      box(g, -26, -36, 14, 5, 1, "#8a4d16");
      box(g, -21.5, -40.5, 5, 14, 1, "#8a4d16");
      for (const [x, y, c] of [[14, -34, "#7de3ff"], [24, -34, "#ff4f93"], [19, -39, "#7dffb0"], [19, -29, "#fff6cf"]]) dot(g, x, y, 3, c);
      for (const x of [-7, 7]) dot(g, x, -24, 5, "#8a4d16");
    },
    chair(g, gold) { // still warm, nobody in it
      box(g, -17, -76, 34, 46, 11, gold);
      box(g, -10, -69, 20, 9, 4, "#8a4d16");
      box(g, -4, -56, 8, 22, 3, "#8a4d16");
      box(g, -22, -33, 44, 11, 5, gold);
      for (const s of [-1, 1]) { box(g, s * 23 - 4, -48, 8, 5, 2, "#8a4d16"); box(g, s * 23 - 2, -45, 4, 16, 1, gold); }
      box(g, -3, -23, 6, 16, 1, "#a8651f");
      poly(g, [[-24, -5], [0, -12], [24, -5], [24, -1], [-24, -1]], gold);
      for (const x of [-21, 0, 21]) dot(g, x, -2, 4, "#8a4d16");
    },
    cow(g, gold) {
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(s * 14, -58); g.quadraticCurveTo(s * 30, -60, s * 27, -76); g.quadraticCurveTo(s * 20, -67, s * 9, -66);
        g.fillStyle = "#fff6cf";
        g.fill();
        g.beginPath();
        g.ellipse(s * 29, -48, 12, 6, s * 0.35, 0, TURN);
        g.fillStyle = "#a8651f";
        g.fill();
      }
      box(g, -20, -64, 40, 52, 17, gold);
      box(g, 3, -60, 14, 17, 7, "#8a4d16");
      box(g, -23, -28, 46, 25, 12, "#fff0cf");
      for (const s of [-1, 1]) { dot(g, s * 9, -45, 4, "#2a1a14"); dot(g, s * 9, -17, 3.2, "#8a4d16"); }
      g.strokeStyle = "#43a866"; // a mouthful of grass
      g.lineWidth = 3;
      g.beginPath();
      for (const [x, y] of [[22, -12], [27, -7], [24, -2]]) { g.moveTo(6, -7); g.lineTo(x, y); }
      g.stroke();
    },
    crown(g, gold) {
      poly(g, [[-32, -8], [-36, -50], [-18, -32], [0, -62], [18, -32], [36, -50], [32, -8]], gold);
      for (const [x, y] of [[-36, -52], [0, -64], [36, -52]]) { g.beginPath(); g.arc(x, y, 5, 0, TURN); g.fillStyle = "#fff6cf"; g.fill(); }
      box(g, -33, -12, 66, 12, 3, "#a8651f");
      [["#ff4f93", -18], ["#7de3ff", 0], ["#ff4f93", 18]].forEach(([c, x]) => { g.beginPath(); g.arc(x, -6, 4, 0, TURN); g.fillStyle = c; g.fill(); });
    },
    stopwatch(g, gold, t) {
      box(g, -5, -68, 10, 12, 2, "#a8651f");
      box(g, -9, -73, 18, 7, 3, gold);
      dot(g, 0, -30, 29, gold);
      dot(g, 0, -30, 22, "#fff8ea");
      g.strokeStyle = "#8a4d16";
      g.lineWidth = 2.5;
      g.beginPath();
      for (let i = 0; i < 12; i++) { const a = (i * TURN) / 12; g.moveTo(Math.cos(a) * 17, -30 + Math.sin(a) * 17); g.lineTo(Math.cos(a) * 20, -30 + Math.sin(a) * 20); }
      g.stroke();
      const a = Math.floor(t * 2) * (TURN / 12) - TURN / 4; // the last second
      g.strokeStyle = "#c92a55";
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(0, -30);
      g.lineTo(Math.cos(a) * 16, -30 + Math.sin(a) * 16);
      g.stroke();
      dot(g, 0, -30, 3.5, "#c92a55");
    },
    duo(g, gold) {
      for (const s of [-1, 1]) {
        dot(g, s * 21, -56, 10, gold);
        box(g, s * 21 - 11, -45, 22, 31, 8, gold);
        box(g, s * 21 - 9, -18, 7, 18, 2, gold);
        box(g, s * 21 + 2, -18, 7, 18, 2, gold);
        box(g, s * 21 - 7, -59, 14, 4, 1, "#8a4d16");
      }
      g.strokeStyle = "#a8651f"; // a high five
      g.lineWidth = 6;
      g.lineCap = "round";
      g.beginPath();
      for (const s of [-1, 1]) { g.moveTo(s * 14, -40); g.lineTo(s * 3, -70); }
      g.stroke();
      halo(g, 0, -73, 12, "#fff6cf", "ff");
    },
    laugh(g, gold) {
      dot(g, 0, -33, 32, gold);
      g.strokeStyle = "#5a2f1c";
      g.lineWidth = 4;
      g.lineCap = "round";
      g.beginPath();
      for (const s of [-1, 1]) { g.moveTo(s * 19, -46); g.lineTo(s * 8, -41); g.lineTo(s * 19, -36); }
      g.stroke();
      g.beginPath();
      g.arc(0, -29, 17, 0, Math.PI);
      g.closePath();
      g.fillStyle = "#5a2f1c";
      g.fill();
      box(g, -13, -29, 26, 5, 1, "#fff8ea");
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 28, -31, 5, 8, -s * 0.5, 0, TURN); g.fillStyle = "#7de3ff"; g.fill(); }
    },
    barbell(g, gold) {
      box(g, -3, -38, 6, 34, 2, "#8a4d16"); // the stand
      box(g, -15, -6, 30, 6, 2, "#a8651f");
      box(g, -46, -43, 92, 6, 3, "#cfc3d8");
      for (const s of [-1, 1]) for (const [x, tall, c] of [[21, 62, gold], [30, 46, "#a8651f"], [38, 30, gold]]) box(g, s * x - 4, -40 - tall / 2, 8, tall, 3, c);
    },
    star(g, gold) {
      g.beginPath();
      for (let k = 0; k < 10; k++) { const a = (k * TURN) / 10, r = k % 2 ? 14 : 34; g.lineTo(Math.sin(a) * r, -36 - Math.cos(a) * r); }
      g.closePath();
      g.fillStyle = gold;
      g.fill();
      box(g, -4, -12, 8, 12, 1, gold);
    }
  };
  function prop(g, name, t = 0) { (PROPS[name] || PROPS.star)(g, GOLD(g, 40), t); }

  // The award on its marble pedestal, standing on y = 74. Without a name the pedestal is empty.
  function pedestal(g, px, name, t, grow = 1) {
    g.fillStyle = "#00000060";
    g.beginPath();
    g.ellipse(px, 74, 48, 7, 0, 0, TURN);
    g.fill();
    box(g, px - 26, 6, 52, 64, 2, paint(g, px - 26, 0, px + 26, 0, "#8f879e", "#fff8ea", "#cfc5cf", "#7d7590"));
    g.strokeStyle = "#7d759060";
    g.lineWidth = 2;
    g.beginPath();
    for (let x = -18; x <= 18; x += 9) { g.moveTo(px + x, 12); g.lineTo(px + x, 64); }
    g.stroke();
    box(g, px - 33, 0, 66, 8, 2, "#fff8ea");
    box(g, px - 33, 66, 66, 9, 2, "#d9cdd0");
    box(g, px - 28, -7, 56, 9, 4, "#a01c40");
    if (!name) return;
    g.save();
    g.translate(px, -7 + Math.sin(t * 1.6) * 1.2);
    g.scale(1.08 * grow, 1.08 * grow);
    prop(g, name, t);
    g.restore();
  }

  // talking: his mouth moves. point: his free hand goes out to the room, 0 to 1.
  function auctioneer(g, x, swing, { t = 0, talking = false, point = 0 } = {}) {
    g.save();
    g.translate(x, 0);
    box(g, -13, -28, 26, 50, 8, "#12101c"); // tailcoat
    poly(g, [[-6, -28], [6, -28], [0, -4]], "#fff8ea");
    poly(g, [[-6, -26], [0, -23], [-6, -20]], "#c92a55");
    poly(g, [[6, -26], [0, -23], [6, -20]], "#c92a55");
    g.beginPath();
    g.arc(0, -39, 10, 0, TURN);
    g.fillStyle = "#e8b48f";
    g.fill();
    box(g, -10, -51, 20, 7, 3, "#2a1a14");
    for (const [hx, hy] of [[-10, -46], [10, -46], [-6, -51.5], [0, -52.5], [6, -51.5]]) dot(g, hx, hy, 3.2, "#2a1a14"); // curls
    g.fillStyle = "#ffcb72"; // half mask
    g.beginPath();
    g.ellipse(-4, -40, 5, 3.4, 0, 0, TURN);
    g.ellipse(4, -40, 5, 3.4, 0, 0, TURN);
    g.fill();
    g.fillStyle = "#12101c";
    for (const ex of [-4, 4]) { g.beginPath(); g.arc(ex, -40, 1.5, 0, TURN); g.fill(); }
    g.beginPath(); // his mouth
    g.ellipse(0, -33.5, 2.6, talking ? 0.8 + 1.7 * Math.abs(Math.sin(t * 13)) : 0.6, 0, 0, TURN);
    g.fillStyle = "#5a1c24";
    g.fill();
    box(g, -2.1, -37.6, 4.2, 2.9, 0.7, "#1a0f0c"); // a toothbrush moustache, like Chaplin's
    g.save(); // his free arm
    g.translate(11, -20);
    g.rotate(1.25 - point * 1.5 + (talking ? Math.sin(t * 5) * 0.12 : 0));
    box(g, -3, -4, 27, 8, 4, "#12101c");
    dot(g, 26, 0, 4, "#e8b48f");
    g.restore();
    // The arm with the gavel. swing: 1 is raised, 0 is on the block
    g.save();
    g.translate(-11, -20);
    g.rotate(-0.1 + swing * 1.15);
    box(g, -25, -4, 27, 8, 4, "#12101c");
    g.beginPath();
    g.arc(-26, 0, 4, 0, TURN);
    g.fillStyle = "#e8b48f";
    g.fill();
    box(g, -46, -1.5, 20, 3, 1, "#8a4d16");
    box(g, -53, -8, 9, 16, 2, "#5a2f1c");
    box(g, -53, -5, 9, 2, 0, "#ffcb72");
    g.restore();
    // His desk
    box(g, -62, -8, 26, 5, 2, "#7c4a2b");
    poly(g, [[-66, -3], [26, -3], [20, 78], [-60, 78]], paint(g, -60, 0, 24, 0, "#3a1c10", "#7c4a2b", "#4b2414"));
    box(g, -70, -5, 100, 7, 2, "#a8693c");
    g.strokeStyle = "#ffcb72";
    g.lineWidth = 1.5;
    g.beginPath();
    g.roundRect(-52, 12, 64, 54, 3);
    g.stroke();
    g.font = "26px Anton, Impact, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#ffcb72";
    g.fillText("J", -20, 41);
    g.restore();
  }

  function masked(g, x, y, s, tone, raise, t, price) {
    if (raise > 0) {
      const lift = Math.sin(Math.min(1, raise * 4) * Math.PI / 2) * Math.min(1, (1 - raise) * 5);
      g.save();
      g.translate(x + s * 0.72, y - lift * s * 1.75);
      g.rotate(Math.sin(t * 9) * 0.06);
      box(g, -s * 0.1, 0, s * 0.2, s * 1.6, s * 0.1, tone);
      box(g, -s * 0.04, -s * 0.35, s * 0.08, s * 0.5, 0, "#8a4d16");
      g.beginPath();
      g.arc(0, -s * 0.8, s * 0.55, 0, TURN);
      g.fillStyle = "#fff0dc";
      g.fill();
      g.lineWidth = s * 0.09;
      g.strokeStyle = "#ffcb72";
      g.stroke();
      g.font = `${s * (String(price).length > 3 ? 0.44 : 0.56)}px Anton, Impact, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "#a01c40";
      g.fillText(price, 0, -s * 0.77);
      g.restore();
    }
    g.fillStyle = tone;
    g.beginPath();
    g.roundRect(x - s * 0.95, y + s * 0.35, s * 1.9, s * 2, s * 0.7);
    g.fill();
    g.beginPath();
    g.arc(x, y, s * 0.55, 0, TURN);
    g.fill();
    g.strokeStyle = "#ffcb72a0"; // the ribbon of the mask, tied at the back
    g.lineWidth = s * 0.1;
    g.beginPath();
    g.moveTo(x - s * 0.53, y - s * 0.06);
    g.lineTo(x + s * 0.53, y - s * 0.06);
    g.moveTo(x, y - s * 0.06);
    g.lineTo(x - s * 0.2, y + s * 0.3);
    g.moveTo(x, y - s * 0.06);
    g.lineTo(x + s * 0.2, y + s * 0.3);
    g.stroke();
  }

  // lot: { prop, count, amount, bids, says, call, saidAt, bidAt, soldAt, sold, people }; times are seconds on the same clock as t
  function draw(canvas, lot, t) {
    const ratio = Math.min(devicePixelRatio, 2);
    const w = Math.round(canvas.clientWidth * ratio) || 600, h = Math.round(canvas.clientHeight * ratio) || 300;
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    const g = canvas.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    const half = (w / h) * 100;
    g.translate(w / 2, h / 2);
    g.scale(h / 200, h / 200);

    const sinceBid = t - lot.bidAt, sinceSold = t - lot.soldAt, sinceSaid = t - lot.saidAt;
    const pop = sinceBid >= 0 && sinceBid < 0.45 ? Math.sin((sinceBid / 0.45) * Math.PI) : 0;
    // Pedestal, off to the left of the auctioneer on narrow screens
    const px = half < 170 ? -half * 0.42 : -40;
    const f = g.createLinearGradient(0, -100, 0, 60);
    f.addColorStop(0, "#fff3c960");
    f.addColorStop(1, "#fff3c900");
    poly(g, [[px - 10, -100], [px + 10, -100], [px + 62, 62], [px - 62, 62]], f);
    halo(g, px, -32, 74, "#ffcb72", "66");
    pedestal(g, px, lot.prop, t, 1 + 0.12 * pop);
    for (let i = 0; i < 5; i++) { // glints
      const a = (t * 0.7 + i * 0.37) % 1, s = Math.sin(a * Math.PI) * 5;
      const x = px + Math.sin(i * 2.4 + Math.floor(t * 0.7 + i * 0.37)) * 34, y = -38 + Math.cos(i * 4.1) * 28;
      poly(g, [[x, y - s], [x + s * 0.2, y - s * 0.2], [x + s, y], [x + s * 0.2, y + s * 0.2], [x, y + s], [x - s * 0.2, y + s * 0.2], [x - s, y], [x - s * 0.2, y - s * 0.2]], "#ffffff");
    }

    // Auctioneer: a small tap for a bid, a full swing for the sale
    let swing = 0.55 + Math.sin(t * 1.8) * 0.06;
    if (sinceBid >= 0 && sinceBid < 0.5) swing += Math.sin((sinceBid / 0.5) * Math.PI) * 0.35;
    if (lot.call && sinceSaid < 0.5 && sinceSold < 0) swing += Math.sin((sinceSaid / 0.5) * Math.PI) * 0.4; // going once, going twice
    if (sinceSold >= 0) swing = sinceSold < 0.25 ? 0.55 + sinceSold * 1.8 : sinceSold < 0.36 ? 1 - (sinceSold - 0.25) * 9 : sinceSold < 0.6 ? 0.3 * Math.sin(((sinceSold - 0.36) / 0.24) * Math.PI) : 0;
    const ax = half < 170 ? half * 0.55 : 105;
    auctioneer(g, ax, Math.max(0, swing), { t, talking: sinceSaid < 1.3, point: sinceSold > 0 ? 0 : Math.max(0, 1 - Math.abs(sinceBid - 0.5) / 0.6) });
    if (lot.says) { // what he's calling
      const k = Math.min(1, Math.max(0, sinceSaid) * 6), size = half < 170 ? 11 : 13;
      g.font = `700 ${size}px "Barlow Condensed", sans-serif`;
      const wide = g.measureText(lot.says).width + 18, left = Math.min(half - wide - 4, half < 170 ? ax - wide / 2 : ax + 22), y = half < 170 ? -93 : -78;
      g.save();
      g.translate(left + 10, y + 24);
      g.scale(0.7 + 0.3 * k, 0.7 + 0.3 * k);
      g.globalAlpha = k;
      poly(g, half < 170 ? [[wide / 2 - 16, -4], [wide / 2 - 4, -4], [wide / 2 - 10, 7]] : [[-2, -14], [-2, -2], [-16, 8]], "#fff6dd");
      box(g, -10, -24, wide, 24, 9, lot.call ? "#ffcb72" : "#fff6dd");
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.fillStyle = "#1d0b2e";
      g.fillText(lot.says, -1, -11.5);
      g.restore();
    }
    if (half > 215 && lot.bids.length) { // the board with the last bids, newest on top
      const bx = -half + 66;
      box(g, bx - 46, -84, 92, 118, 5, "#1d0b2ef0");
      g.lineWidth = 2;
      g.strokeStyle = "#d99a4e";
      g.stroke();
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "#ffcb72";
      g.font = "13px Anton, Impact, sans-serif";
      g.fillText("BIDS", bx, -72);
      g.save();
      g.beginPath();
      g.rect(bx - 44, -62, 88, 94);
      g.clip();
      const slide = 1 - Math.min(1, Math.max(0, sinceBid) * 4);
      lot.bids.slice(0, 5).forEach((bid, i) => {
        g.globalAlpha = i ? 0.75 - i * 0.14 : 1 - slide * 0.5;
        g.fillStyle = i ? "#fff0dc" : "#7dffb0";
        g.font = `${i ? 15 : 21}px Anton, Impact, sans-serif`;
        g.fillText(bid, bx, (i ? -29 + i * 18 : -47) - slide * (i ? 18 : 26));
      });
      g.restore();
    }

    // A row of masked strangers does the bidding. You and your friends sit in front of them, giving nothing away.
    const raised = 1 - sinceBid / 1.7; // 1 just after a bid, then falling
    for (const [row, y, s, tone] of [[0, 68, 11, "#2a1024"]]) {
      const gap = s * 2.5, n = Math.floor(half / gap);
      const pick = ((lot.count * 7919 + 3) % (n * 2 + 1)) - n;
      for (let i = -n; i <= n; i++) {
        const up = lot.count && i === pick && raised > 0 && raised <= 1 ? raised : 0;
        masked(g, i * gap, y + Math.sin(t * 1.3 + i * 2.1 + row) * 0.7, s, tone, up, t, lot.amount);
      }
    }
    const seats = lot.people, gap = Math.min(44, (half * 2 - 40) / Math.max(1, seats.length - 1));
    seats.forEach((p, i) => cast.draw(g, (i - (seats.length - 1) / 2) * gap, 143, 64, p, { back: true, seated: true, bob: Math.sin(t * 1.5 + i * 1.9) * 0.012 }, t + i));
    if (sinceBid >= 0.15 && sinceBid < 1.1 && lot.count) { // the points fly from the paddle to the award
      const n = Math.floor(half / 27.5), from = (((lot.count * 7919 + 3) % (n * 2 + 1)) - n) * 27.5;
      for (let i = 0; i < 7; i++) {
        const k = (sinceBid - 0.15 - i * 0.05) / 0.6;
        if (k <= 0 || k >= 1) continue;
        const x = from + (px - from) * k, y = 50 - 55 * k - Math.sin(k * Math.PI) * (34 + i * 4);
        g.save();
        g.translate(x, y);
        g.scale(Math.abs(Math.cos(k * 9 + i)) * 0.8 + 0.2, 1);
        dot(g, 0, 0, 4.6, "#8a4d16");
        dot(g, 0, 0, 3.8, "#ffcb72");
        g.restore();
      }
    }
    if (lot.sold && sinceSold > 0.34 && sinceSold < 3.4) for (let i = 0; i < 46; i++) { // gold paper when the hammer falls
      const s = sinceSold - 0.34, a = i * 2.399, far = 50 + ((i * 13) % 10) * 9, reach = (1 - Math.exp(-s * 3)) * far;
      g.save();
      g.globalAlpha = Math.min(1, (3.06 - s) * 1.5);
      g.translate(px + Math.cos(a) * reach * 1.5, -34 + Math.sin(a) * reach * 0.8 + s * s * 11);
      g.rotate(s * (3 + (i % 4)));
      g.scale(1, Math.abs(Math.cos(s * 5 + i)));
      box(g, -2.4, -1.6, 4.8, 3.2, 0, ["#ffcb72", "#fff1b8", "#ff4f93", "#7a2bb0"][i % 4]);
      g.restore();
    }
    if (sinceSold > 0.34) {
      const k = 1 + Math.max(0, 1 - (sinceSold - 0.34) * 6) * 1.6;
      g.save();
      g.translate(px, -30);
      g.rotate(-0.2);
      g.scale(k, k);
      g.globalAlpha = Math.min(1, (sinceSold - 0.34) * 8);
      box(g, -56, -20, 112, 40, 5, "#a01c40");
      g.strokeStyle = "#fff0dc";
      g.lineWidth = 3;
      g.strokeRect(-51, -15, 102, 30);
      g.font = "25px Anton, Impact, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "#fff0dc";
      g.fillText(lot.sold ? "SOLD" : "NO SALE", 0, 1.5);
      g.restore();
    }
  }
  return { draw, prop, auctioneer, pedestal };
})();
