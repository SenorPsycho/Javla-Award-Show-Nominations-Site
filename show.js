// Shared pieces of the show: scenes, the steel sign, the drift and things that fall from the sky.
const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

// ---------- Scenes ----------
const SCENES = ["opening", "welcome", "wheel", "roulette", "slots", "twist", "board", "auction", "stage", "finale"];
let scene = "opening";
function go(next) {
  const changed = scene !== next;
  scene = next;
  if (next !== "twist") casino.enter(["board", "auction", "stage", "finale"].includes(next) ? "auction" : "casino");
  for (const s of SCENES) $(s).hidden = s !== next;
  document.body.classList.toggle("in-casino", next !== "opening");
  document.body.classList.toggle("playing", next !== "opening" && next !== "welcome");
  if (!changed) return;
  $(next).querySelector("[tabindex='-1']")?.focus({ preventScroll: true });
  scrollTo(0, 0);
}
// While a car or a gun is on screen, updates from the lobby wait their turn (see party.js).
let busy = false;
function setBusy(on) {
  busy = on;
  document.body.classList.toggle("busy", on);
  if (!on) queueMicrotask(() => { if (!busy) party.catchUp(); });
}
function shoot(tile, x, y) {
  const hole = el("span", undefined, "hole");
  hole.style.left = `${x}px`;
  hole.style.top = `${y}px`;
  tile.append(hole);
  sound.shot();
}

// ---------- The steel sign ----------
// The winner's name in bullet holes. The name is drawn small on a hidden canvas,
// and every pixel of it becomes one hole in the steel sign.
function cells(text) {
  const narrow = innerWidth < 720;
  const cols = narrow ? 84 : 132;
  const rows = narrow ? 44 : 32;
  const small = document.createElement("canvas");
  small.width = cols;
  small.height = rows;
  const g = small.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  const words = text.split(/\s+/).filter(Boolean);
  let layouts = [[text]];
  for (let i = 1; i < words.length; i++) layouts.push([words.slice(0, i).join(" "), words.slice(i).join(" ")]);
  // Use whichever one or two line layout allows the largest letters.
  let best = { size: 0 };
  for (const lines of text ? layouts : []) {
    for (let size = 34; size > best.size; size--) {
      g.font = `700 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`;
      const boxes = lines.map((l) => g.measureText(l));
      const heights = boxes.map((m) => m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
      const tall = heights.reduce((a, b) => a + b, 0) + (lines.length - 1) * 3;
      if (Math.max(...boxes.map((m) => m.width)) <= cols - 4 && tall <= rows - 4) {
        best = { size, lines, boxes, heights, tall };
        break;
      }
    }
  }
  if (best.size) {
    g.font = `700 ${best.size}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    let y = (rows - best.tall) / 2;
    best.lines.forEach((line, i) => {
      g.fillText(line, cols / 2, Math.round(y + best.boxes[i].actualBoundingBoxAscent));
      y += best.heights[i] + 3;
    });
  }
  const px = g.getImageData(0, 0, cols, rows).data;
  const holes = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (px[(y * cols + x) * 4 + 3] > 110) holes.push({ x, y, spray: x + Math.random() * cols * 0.22 });
  }
  return { cols, rows, holes };
}
function blankSign({ cols, rows, holes }) {
  const canvas = $("matrix");
  const step = Math.max(4, Math.round((canvas.clientWidth * Math.min(devicePixelRatio, 2)) / cols));
  const w = (canvas.width = cols * step);
  const h = (canvas.height = rows * step);
  const g = canvas.getContext("2d");
  const steel = g.createLinearGradient(0, 0, w, h);
  steel.addColorStop(0, "#4b3a63");
  steel.addColorStop(0.45, "#2c1d42");
  steel.addColorStop(1, "#3d2a56");
  g.fillStyle = steel;
  g.fillRect(0, 0, w, h);
  g.lineWidth = step * 0.5;
  g.strokeStyle = "#ff4f93";
  g.strokeRect(step * 0.8, step * 0.8, w - step * 1.6, h - step * 1.6);
  return { g, step, h, holes };
}
function punch({ g, step, h }, holes) {
  const light = g.createLinearGradient(0, h * 0.15, 0, h * 0.85);
  light.addColorStop(0, "#fff3c9");
  light.addColorStop(0.5, "#ffb15e");
  light.addColorStop(1, "#ff6a9f");
  for (const [radius, fill] of [[0.52, "#160820"], [0.4, light]]) {
    g.beginPath();
    for (const { x, y } of holes) {
      g.moveTo((x + 0.5 + radius) * step, (y + 0.5) * step);
      g.arc((x + 0.5) * step, (y + 0.5) * step, radius * step, 0, 7);
    }
    g.fillStyle = fill;
    g.fill();
  }
}
function paint(name) {
  const plate = blankSign(cells(name || ""));
  punch(plate, plate.holes);
  if (name) return;
  const { g, h } = plate;
  g.fillStyle = "#ffffff30";
  g.font = `${h * 0.62}px Anton, Impact, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("? ? ?", g.canvas.width / 2, h * 0.52);
}
// Sprays across the sign, slightly out of order, until the name is shot through it.
async function shootName(name) {
  const plate = blankSign(cells(name));
  if (calm.matches) return punch(plate, plate.holes);
  plate.holes.sort((a, b) => a.spray - b.spray);
  const burst = Math.ceil(plate.holes.length / 34);
  $("plate").classList.add("firing");
  sound.duck();
  for (let i = 0; i < plate.holes.length; i += burst) {
    punch(plate, plate.holes.slice(i, i + burst));
    sound.shot();
    await wait(85);
  }
  $("plate").classList.remove("firing");
  await wait(350);
}

// ---------- Drift ----------
// A car slides across the screen from above and its tyre smoke hides the scene change.
const puff = document.createElement("canvas");
puff.width = puff.height = 128;
{
  const g = puff.getContext("2d");
  const soft = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  soft.addColorStop(0, "#ffe6eeff");
  soft.addColorStop(0.55, "#f3b9d3d0");
  soft.addColorStop(1, "#f3b9d300");
  g.fillStyle = soft;
  g.fillRect(0, 0, 128, 128);
}
function driftTo(change, staysBusy = false) {
  if (calm.matches) { setBusy(false); change(); return; }
  setBusy(true);
  sound.screech();
  const canvas = $("drift");
  const g = canvas.getContext("2d");
  const w = (canvas.width = innerWidth);
  const h = (canvas.height = innerHeight);
  const scale = Math.min(1.5, Math.max(0.75, w / 1000));
  const spot = (t) => ({
    x: -0.25 * w + 1.5 * w * t,
    y: h * (0.78 - 0.55 * Math.sin(Math.min(1, t) * Math.PI * 0.62)),
    turn: -0.95 + 1.5 * t
  });
  const tracks = [];
  const smoke = [];
  let swapped = false;
  let last = 0;
  const start = performance.now();
  requestAnimationFrame(function frame(now) {
    const t = Math.max(0, (now - start) / 1000);
    for (; last < Math.min(t, 1); last += 0.022) {
      const p = spot(last);
      tracks.push(p);
      smoke.push({ x: p.x - Math.cos(p.turn) * 80 * scale, y: p.y - Math.sin(p.turn) * 80 * scale + (Math.random() - 0.5) * h * 0.7, born: last });
    }
    g.clearRect(0, 0, w, h);
    g.fillStyle = `rgba(16,5,26,${0.75 * Math.max(0, 1 - t / 1.3)})`;
    for (const p of tracks) for (const side of [-24, 24]) {
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.turn);
      g.fillRect(-74 * scale, side * scale - 6 * scale, 40 * scale, 12 * scale);
      g.restore();
    }
    const big = Math.max(w, h) * 0.75;
    for (const s of smoke) {
      const age = t - s.born;
      const r = big * (1 - Math.exp(-3.2 * age));
      g.globalAlpha = Math.max(0, Math.min(1, 1.5 - Math.max(age, t - 0.55) * 1.5));
      g.drawImage(puff, s.x - r / 2, s.y - r / 2, r, r);
    }
    g.globalAlpha = 1;
    if (t < 1.05) drawCar(g, spot(t), scale);
    if (!swapped && t > 0.85) {
      swapped = true;
      if (!staysBusy) setBusy(false);
      change();
    }
    if (t < 2) requestAnimationFrame(frame);
    else g.clearRect(0, 0, w, h);
  });
}
function drawCar(g, { x, y, turn }, scale) {
  const box = (colour, left, top, width, height, round) => {
    g.fillStyle = colour;
    g.beginPath();
    g.roundRect(left, top, width, height, round);
    g.fill();
  };
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.scale(scale, scale);
  for (const wx of [-70, 42]) for (const wy of [-45, 33]) box("#12061b", wx, wy, 34, 12, 4);
  box("#f0337f", -100, -40, 200, 80, [16, 34, 34, 16]);
  box("#ff7fb0", 38, -30, 50, 60, [4, 24, 24, 4]);
  box("#2b1043", -58, -32, 96, 64, 14);
  box("#ff5c99", -40, -27, 48, 54, 8);
  box("#8c1259", -108, -42, 14, 84, 4);
  box("#fff3c4", 84, -32, 10, 14, 4);
  box("#fff3c4", 84, 18, 10, 14, 4);
  g.restore();
}

// ---------- Falling cash and chips ----------
// Drops things over the whole screen. draw(g, thing, t) paints one around 0,0.
function rain({ count, seconds, delay, showing = () => true }, make, draw) {
  if (calm.matches) return;
  const canvas = $("cash");
  const g = canvas.getContext("2d");
  const w = (canvas.width = innerWidth);
  const h = (canvas.height = innerHeight);
  const things = Array.from({ length: Math.round(count) }, (_, i) => ({
    x: Math.random() * w, late: Math.random() * delay, fall: h * (0.35 + Math.random() * 0.3), sway: Math.random() * 7, ...make(i)
  }));
  const start = performance.now();
  const mine = (rain.now = {}); // a new shower replaces the last one
  requestAnimationFrame(function frame(now) {
    if (rain.now !== mine) return;
    const t = Math.max(0, (now - start) / 1000);
    g.clearRect(0, 0, w, h);
    if (t > seconds || !showing()) return;
    for (const b of things) {
      const y = b.fall * (t - b.late) - b.size;
      if (y < -b.size || y > h + b.size) continue;
      g.save();
      g.translate(b.x + Math.sin(t * 2 + b.sway) * 40, y);
      g.rotate(b.sway + b.spin * t);
      g.scale(1, Math.cos(t * 3 + b.sway));
      draw(g, b);
      g.restore();
    }
    requestAnimationFrame(frame);
  });
}
function cash() {
  rain({ count: 90, seconds: 6.5, delay: 2.6 }, () => ({ size: 44 + Math.random() * 26, spin: (Math.random() - 0.5) * 3 }), (g, { size }) => {
    g.fillStyle = "#8fd0a0";
    g.fillRect(-size / 2, -size / 4, size, size / 2);
    g.strokeStyle = "#1f6b46";
    g.lineWidth = 2;
    g.strokeRect(-size / 2 + 3, -size / 4 + 3, size - 6, size / 2 - 6);
    g.fillStyle = "#1f6b46";
    g.beginPath();
    g.arc(0, 0, size * 0.13, 0, 7);
    g.fill();
  });
}
// A losing spin: the colour drains out of the wheel while police lights sweep the room.
let bust;
function busted() {
  sound.siren();
  clearTimeout(bust);
  document.body.classList.add("busted");
  bust = setTimeout(() => document.body.classList.remove("busted"), 3200);
}
// The bigger the prize, the heavier the rain.
function chipRain(prize) {
  sound.win();
  sound.chips(Math.min(38, 14 + prize / 60));
  const faces = [["#c9233f", "#fff0dc"], ["#7a2bb0", "#fff0dc"], ["#1f8a5b", "#fff0dc"], ["#1a0c24", "#ffcb72"], ["#ffb35c", "#1d0b2e"]].map(([body, trim]) => {
    const face = document.createElement("canvas"); // drawn once, then stamped
    face.width = face.height = 160;
    const g = face.getContext("2d");
    const disc = (r, colour) => { g.beginPath(); g.arc(80, 80, r, 0, 7); g.fillStyle = colour; g.fill(); };
    disc(78, "#12061b");
    disc(75, body);
    g.strokeStyle = trim;
    g.lineWidth = 17;
    for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(80, 80, 66, i * Math.PI / 4 - 0.17, i * Math.PI / 4 + 0.17); g.stroke(); }
    disc(50, trim);
    disc(46, body);
    g.fillStyle = trim;
    g.font = "58px Anton, Impact, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("J", 80, 84);
    return face;
  });
  const small = innerWidth < 720 ? 0.65 : 1;
  rain({ count: Math.min(220, 50 + prize / 7) * small, seconds: 3.4, delay: 1.5, showing: () => scene === "wheel" },
    (i) => ({ face: faces[i % 5], size: (46 + Math.random() * 44) * (small + 0.1), spin: (Math.random() - 0.5) * 5, fall: innerHeight * (0.65 + Math.random() * 0.5) }),
    (g, { face, size }) => g.drawImage(face, -size / 2, -size / 2, size, size));
}

document.fonts.load('700 20px "Barlow Condensed"');
document.fonts.load("20px Anton");
