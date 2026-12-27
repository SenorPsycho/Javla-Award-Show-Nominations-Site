const $ = (id) => document.getElementById(id);
const KEY = "javla-show-2026";
const calm = matchMedia("(prefers-reduced-motion: reduce)");

// ---------- Saved show ----------
let saveWorks = true;
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(saved) && saved.length) return saved;
  } catch { /* unreadable or blocked storage: start fresh */ }
  return DEFAULT_CATEGORIES.map((c) => ({ ...c, winner: "", revealed: false }));
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(show)); saveWorks = true; }
  catch { saveWorks = false; }
}
let show = load();
let current = 0;
let busy = false;

// ---------- Sound ----------
let audio = null;
let soundOn = true;
function tone(freq, at, length, volume = 0.12, type = "square") {
  if (!soundOn) return;
  audio ??= new AudioContext();
  audio.resume();
  const t = audio.currentTime + at;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + length);
}
function noise(length, volume, filter, from, to) {
  if (!soundOn) return;
  audio ??= new AudioContext();
  audio.resume();
  const t = audio.currentTime;
  const buffer = audio.createBuffer(1, audio.sampleRate * length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource();
  const band = audio.createBiquadFilter();
  const gain = audio.createGain();
  source.buffer = buffer;
  band.type = filter;
  band.Q.value = filter === "bandpass" ? 9 : 1;
  band.frequency.setValueAtTime(from, t);
  band.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  source.connect(band).connect(gain).connect(audio.destination);
  source.start(t);
}
const blip = () => tone(880, 0, 0.07, 0.05);
const shot = () => { noise(0.22, 0.5, "lowpass", 5000, 180); tone(95, 0, 0.12, 0.25, "sine"); };
const screech = () => { noise(1.3, 0.55, "bandpass", 1500, 850); noise(1.2, 0.3, "bandpass", 2300, 1300); };
function fanfare() {
  [110, 110, 131, 147].forEach((f, i) => tone(f, i * 0.17, 0.2, 0.16, "sawtooth"));
  [220, 330, 440, 554].forEach((f) => tone(f, 0.7, 1.8, 0.06, "sawtooth"));
}

// ---------- Scenes ----------
const focusOn = { board: "boardTitle", stage: "catName", finale: "finaleTitle" };
function go(scene) {
  for (const s of ["opening", "board", "stage", "finale"]) $(s).hidden = s !== scene;
  document.body.classList.toggle("playing", scene !== "opening");
  if (scene === "board") drawBoard();
  $(focusOn[scene])?.focus({ preventScroll: true });
  scrollTo(0, 0);
  progress();
}
function progress() {
  const done = show.filter((c) => c.revealed).length;
  $("progress").textContent = `${done} of ${show.length} revealed` + (saveWorks ? "" : " (not saved in this browser)");
  // Wanted level: five stars once every winner is out.
  $("stars").replaceChildren(...[1, 2, 3, 4, 5].map((n) => el("span", "★", done && n <= Math.max(1, Math.floor((done / show.length) * 5)) ? "on" : "")));
}
function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

// ---------- Category board ----------
function columns() {
  const w = innerWidth;
  return w < 520 ? 2 : w < 900 ? 3 : show.length > 15 ? 6 : show.length > 12 ? 5 : 4;
}
function drawBoard() {
  $("tiles").style.setProperty("--cols", columns());
  $("tiles").replaceChildren(...show.map((c, i) => {
    const li = el("li");
    const b = el("button", undefined, "tile" + (c.revealed ? " done" : ""));
    b.type = "button";
    if (c.revealed) b.append(el("span", c.name), el("b", c.winner));
    else {
      b.append(el("span", i + 1, "num"));
      b.setAttribute("aria-label", `Category ${i + 1}`);
    }
    b.onclick = async (e) => {
      if (busy) return;
      const box = b.getBoundingClientRect();
      shoot(b, e.detail ? e.clientX - box.left : box.width * 0.7, e.detail ? e.clientY - box.top : box.height * 0.35);
      setBusy(true);
      await wait(280);
      driftTo(() => open(i));
    };
    li.append(b);
    return li;
  }));
  const allDone = show.every((c) => c.revealed);
  $("spinBtn").hidden = allDone;
  $("finaleBtn").hidden = !allDone;
}
function shoot(tile, x, y) {
  const hole = el("span", undefined, "hole");
  hole.style.left = `${x}px`;
  hole.style.top = `${y}px`;
  tile.append(hole);
  shot();
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function spin() {
  const left = show.map((c, i) => i).filter((i) => !show[i].revealed);
  if (busy || !left.length) return;
  setBusy(true);
  const buttons = [...document.querySelectorAll(".tile")];
  const pick = left[Math.floor(Math.random() * left.length)];
  if (!calm.matches && left.length > 1) {
    let last = pick;
    for (let i = 0; i < 16; i++) {
      const others = left.filter((x) => x !== last);
      last = others[Math.floor(Math.random() * others.length)];
      buttons[last].classList.add("lit");
      blip();
      await wait(70 + i * i * 1.1);
      buttons[last].classList.remove("lit");
    }
  }
  buttons[pick].classList.add("lit");
  const { width, height } = buttons[pick].getBoundingClientRect();
  for (const [x, y] of [[0.2, 0.3], [0.78, 0.28], [0.7, 0.75]]) {
    shoot(buttons[pick], width * x, height * y);
    await wait(140);
  }
  await wait(450);
  driftTo(() => open(pick));
}
// Everything that could change the scene is locked while lights are running.
function setBusy(on) {
  busy = on;
  for (const id of ["startBtn", "spinBtn", "finaleBtn", "revealBtn", "backBtn", "setupBtn"]) $(id).disabled = on;
}

// ---------- Winner reveal ----------
function open(i) {
  current = i;
  const c = show[i];
  $("catName").textContent = c.name;
  $("catDesc").textContent = c.description;
  $("catDesc").hidden = !c.description;
  $("announce").textContent = "";
  $("missing").hidden = !!c.winner;
  $("passed").hidden = !c.revealed;
  $("revealBtn").hidden = c.revealed;
  $("revealBtn").textContent = c.winner ? "Reveal the winner" : "Add the winner";
  go("stage");
  paint(c);
}
async function reveal() {
  const c = show[current];
  if (busy) return;
  if (!c.winner) return openSetup(current);
  setBusy(true);
  const sign = blankSign(cells(c.winner));
  if (!calm.matches) {
    // Spray across the sign, slightly out of order, until the name is shot through it.
    sign.holes.sort((a, b) => a.spray - b.spray);
    const burst = Math.ceil(sign.holes.length / 34);
    $("plate").classList.add("firing");
    for (let i = 0; i < sign.holes.length; i += burst) {
      punch(sign, sign.holes.slice(i, i + burst));
      shot();
      await wait(85);
    }
    $("plate").classList.remove("firing");
    await wait(350);
  } else punch(sign, sign.holes);
  c.revealed = true;
  save();
  fanfare();
  cash();
  $("passed").hidden = false;
  $("announce").textContent = `The winner is ${c.winner}`;
  setBusy(false);
  $("revealBtn").hidden = true;
  $("backBtn").focus();
  progress();
}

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
function paint(c) {
  const sign = blankSign(cells(c.revealed ? c.winner : ""));
  punch(sign, sign.holes);
  if (c.revealed) return;
  const { g, h } = sign;
  g.fillStyle = "#ffffff30";
  g.font = `${h * 0.62}px Anton, Impact, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("? ? ?", g.canvas.width / 2, h * 0.52);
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
function driftTo(change) {
  if (calm.matches) { setBusy(false); change(); return; }
  setBusy(true);
  screech();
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
      setBusy(false);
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

// ---------- Cash ----------
function cash() {
  if (calm.matches) return;
  const canvas = $("cash");
  const g = canvas.getContext("2d");
  const w = (canvas.width = innerWidth);
  const h = (canvas.height = innerHeight);
  const bills = Array.from({ length: 90 }, () => ({
    x: Math.random() * w, y: -Math.random() * h * 1.1, fall: h * (0.35 + Math.random() * 0.3),
    sway: Math.random() * 7, size: 44 + Math.random() * 26, spin: (Math.random() - 0.5) * 3
  }));
  const start = performance.now();
  requestAnimationFrame(function frame(now) {
    const t = Math.max(0, (now - start) / 1000);
    g.clearRect(0, 0, w, h);
    if (t > 6.5) return;
    for (const b of bills) {
      g.save();
      g.translate(b.x + Math.sin(t * 2 + b.sway) * 40, b.y + b.fall * t);
      g.rotate(b.sway + b.spin * t);
      g.scale(1, Math.cos(t * 3 + b.sway));
      g.fillStyle = "#8fd0a0";
      g.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2);
      g.strokeStyle = "#1f6b46";
      g.lineWidth = 2;
      g.strokeRect(-b.size / 2 + 3, -b.size / 4 + 3, b.size - 6, b.size / 2 - 6);
      g.fillStyle = "#1f6b46";
      g.beginPath();
      g.arc(0, 0, b.size * 0.13, 0, 7);
      g.fill();
      g.restore();
    }
    requestAnimationFrame(frame);
  });
}

// ---------- Finale ----------
function finale() {
  $("winners").replaceChildren(...show.map((c) => {
    const li = el("li");
    li.append(el("span", c.name), el("b", c.winner));
    return li;
  }));
  go("finale");
  fanfare();
  cash();
}

// ---------- Host setup ----------
function editRow(c) {
  const row = el("div", undefined, "edit");
  row.revealed = c.revealed;
  row.oldWinner = c.winner;
  for (const [key, label, max] of [["name", "Category", 60], ["description", "Description", 120], ["winner", "Winner", 24]]) {
    const wrap = el("label", label);
    const input = el("input");
    input.name = key;
    input.value = c[key];
    input.maxLength = max;
    input.required = key === "name";
    input.pattern = key === "name" ? ".*\\S.*" : ".*";
    input.autocomplete = "off";
    wrap.append(input);
    row.append(wrap);
  }
  const remove = el("button", "Remove", "small");
  remove.type = "button";
  remove.onclick = () => { if ($("rows").children.length > 1) row.remove(); };
  row.append(remove);
  return row;
}
function openSetup(focusIndex) {
  $("rows").replaceChildren(...show.map(editRow));
  $("setup").showModal();
  if (Number.isInteger(focusIndex)) $("rows").children[focusIndex].querySelector("[name=winner]").focus();
}
$("setupForm").onsubmit = () => {
  show = [...$("rows").children].map((row) => {
    const value = (name) => row.querySelector(`[name=${name}]`).value.trim();
    const winner = value("winner");
    return { name: value("name"), description: value("description"), winner, revealed: !!winner && row.revealed && winner === row.oldWinner };
  });
  save();
  if (!$("stage").hidden && show[current]) open(current);
  else if ($("opening").hidden) go("board");
  progress();
};
$("addBtn").onclick = () => {
  const row = editRow({ name: "", description: "", winner: "", revealed: false });
  $("rows").append(row);
  row.querySelector("input").focus();
};
$("resetBtn").onclick = () => {
  for (const row of $("rows").children) row.revealed = false;
  $("resetBtn").textContent = "Winners will hide when you save";
};
$("setup").onclose = () => { $("resetBtn").textContent = "Hide all winners again"; };
$("cancelBtn").onclick = () => $("setup").close();

// ---------- Controls ----------
$("startBtn").onclick = () => driftTo(() => go("board"));
$("spinBtn").onclick = spin;
$("revealBtn").onclick = reveal;
$("backBtn").onclick = () => go("board");
$("finaleBtn").onclick = finale;
$("finaleBack").onclick = () => go("board");
$("setupBtn").onclick = () => openSetup();
$("soundBtn").onclick = () => {
  soundOn = !soundOn;
  $("soundBtn").textContent = soundOn ? "Sound on" : "Sound off";
  $("soundBtn").setAttribute("aria-pressed", soundOn);
};
addEventListener("resize", () => {
  $("tiles").style.setProperty("--cols", columns());
  if (!$("stage").hidden && !busy) paint(show[current]);
});
document.fonts.load('700 20px "Barlow Condensed"');
document.fonts.load('20px Anton');
progress();
