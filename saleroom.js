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
  const halo = (g, x, y, r, colour, alpha) => {
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, colour + alpha);
    f.addColorStop(1, colour + "00");
    g.fillStyle = f;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };

  // The golden props, about 60 units across, standing on y = 0
  const PROPS = {
    target(g, gold) {
      for (const [r, fill] of [[28, gold], [21, "#8a4d16"], [14, gold], [6, "#8a4d16"]]) { g.beginPath(); g.arc(0, -34, r, 0, TURN); g.fillStyle = fill; g.fill(); }
      g.strokeStyle = gold;
      g.lineWidth = 5;
      g.beginPath();
      for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { g.moveTo(x * 20, -34 + y * 20); g.lineTo(x * 35, -34 + y * 35); }
      g.stroke();
      box(g, -4, -8, 8, 8, 1, gold);
    },
    wheel(g, gold) {
      g.strokeStyle = gold;
      g.lineWidth = 8;
      g.beginPath();
      g.arc(0, -34, 26, 0, TURN);
      g.stroke();
      g.lineWidth = 7;
      g.beginPath();
      for (const a of [0, Math.PI, Math.PI / 2]) { g.moveTo(0, -34); g.lineTo(Math.cos(a) * 25, -34 + Math.sin(a) * 25); }
      g.stroke();
      g.beginPath();
      g.arc(0, -34, 9, 0, TURN);
      g.fillStyle = "#8a4d16";
      g.fill();
      box(g, -4, -8, 8, 8, 1, gold);
    },
    glove(g, gold) {
      box(g, -16, -18, 30, 18, 4, "#8a4d16");
      box(g, -16, -22, 30, 8, 3, gold);
      box(g, -24, -64, 44, 44, 18, gold);
      box(g, 8, -50, 20, 26, 10, gold);
      g.strokeStyle = "#8a4d16";
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(10, -47);
      g.quadraticCurveTo(6, -34, 12, -27);
      g.stroke();
    },
    crown(g, gold) {
      poly(g, [[-32, -8], [-36, -50], [-18, -32], [0, -62], [18, -32], [36, -50], [32, -8]], gold);
      for (const [x, y] of [[-36, -52], [0, -64], [36, -52]]) { g.beginPath(); g.arc(x, y, 5, 0, TURN); g.fillStyle = "#fff6cf"; g.fill(); }
      box(g, -33, -12, 66, 12, 3, "#a8651f");
      [["#ff4f93", -18], ["#7de3ff", 0], ["#ff4f93", 18]].forEach(([c, x]) => { g.beginPath(); g.arc(x, -6, 4, 0, TURN); g.fillStyle = c; g.fill(); });
    },
    bomb(g, gold, t) {
      g.beginPath();
      g.arc(-3, -27, 27, 0, TURN);
      g.fillStyle = gold;
      g.fill();
      g.save();
      g.translate(13, -49);
      g.rotate(0.65);
      box(g, -8, -8, 16, 12, 2, "#a8651f");
      g.restore();
      g.strokeStyle = "#e8d3a4";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(16, -55);
      g.quadraticCurveTo(22, -72, 33, -64);
      g.stroke();
      halo(g, 34, -65, 13 + Math.sin(t * 23) * 3, "#ffb35c", "ff");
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

  function auctioneer(g, x, swing) {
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
    g.fillStyle = "#ffcb72"; // half mask
    g.beginPath();
    g.ellipse(-4, -40, 5, 3.4, 0, 0, TURN);
    g.ellipse(4, -40, 5, 3.4, 0, 0, TURN);
    g.fill();
    g.fillStyle = "#12101c";
    for (const ex of [-4, 4]) { g.beginPath(); g.arc(ex, -40, 1.5, 0, TURN); g.fill(); }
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

  function masked(g, x, y, s, tone, raise, t) {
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
      g.font = `${s * 0.75}px Anton, Impact, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "#a01c40";
      g.fillText("?", 0, -s * 0.76);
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

  // lot: { prop, count, bidAt, soldAt, sold, people }; times are seconds on the same clock as t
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

    // Pedestal, off to the left of the auctioneer on narrow screens
    const px = half < 170 ? -half * 0.42 : -40;
    const f = g.createLinearGradient(0, -100, 0, 60);
    f.addColorStop(0, "#fff3c960");
    f.addColorStop(1, "#fff3c900");
    poly(g, [[px - 10, -100], [px + 10, -100], [px + 62, 62], [px - 62, 62]], f);
    halo(g, px, -32, 74, "#ffcb72", "66");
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
    g.save();
    g.translate(px, -7 + Math.sin(t * 1.6) * 1.2);
    g.scale(1.08, 1.08);
    prop(g, lot.prop, t);
    g.restore();
    for (let i = 0; i < 5; i++) { // glints
      const a = (t * 0.7 + i * 0.37) % 1, s = Math.sin(a * Math.PI) * 5;
      const x = px + Math.sin(i * 2.4 + Math.floor(t * 0.7 + i * 0.37)) * 34, y = -38 + Math.cos(i * 4.1) * 28;
      poly(g, [[x, y - s], [x + s * 0.2, y - s * 0.2], [x + s, y], [x + s * 0.2, y + s * 0.2], [x, y + s], [x - s * 0.2, y + s * 0.2], [x - s, y], [x - s * 0.2, y - s * 0.2]], "#ffffff");
    }

    // Auctioneer: a small tap for a bid, a full swing for the sale
    const sinceBid = t - lot.bidAt, sinceSold = t - lot.soldAt;
    let swing = 0.55 + Math.sin(t * 1.8) * 0.06;
    if (sinceBid >= 0 && sinceBid < 0.5) swing += Math.sin((sinceBid / 0.5) * Math.PI) * 0.35;
    if (sinceSold >= 0) swing = sinceSold < 0.25 ? 0.55 + sinceSold * 1.8 : sinceSold < 0.36 ? 1 - (sinceSold - 0.25) * 9 : sinceSold < 0.6 ? 0.3 * Math.sin(((sinceSold - 0.36) / 0.24) * Math.PI) : 0;
    auctioneer(g, half < 170 ? half * 0.55 : 105, Math.max(0, swing));

    // A row of masked strangers does the bidding. You and your friends sit in front of them, giving nothing away.
    const raised = 1 - sinceBid / 1.7; // 1 just after a bid, then falling
    for (const [row, y, s, tone] of [[0, 68, 11, "#2a1024"]]) {
      const gap = s * 2.5, n = Math.floor(half / gap);
      const pick = ((lot.count * 7919 + 3) % (n * 2 + 1)) - n;
      for (let i = -n; i <= n; i++) {
        const up = lot.count && i === pick && raised > 0 && raised <= 1 ? raised : 0;
        masked(g, i * gap, y + Math.sin(t * 1.3 + i * 2.1 + row) * 0.7, s, tone, up, t);
      }
    }
    const seats = lot.people, gap = Math.min(44, (half * 2 - 40) / Math.max(1, seats.length - 1));
    seats.forEach((p, i) => cast.draw(g, (i - (seats.length - 1) / 2) * gap, 143, 64, p, { back: true, seated: true, bob: Math.sin(t * 1.5 + i * 1.9) * 0.012 }, t + i));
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
  return { draw, prop };
})();
