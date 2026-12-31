// The multiplayer show: joining a lobby, then drawing whatever the game says is happening.
const party = (() => {
  const { RULES, debtOf, spendable, sum } = JavlaGame;
  const SEAT = "javla-seat";
  let link = null, state = null, waiting = null, early = 0;
  let chip = RULES.chips[1];
  let raise = RULES.chips[1];


  const now = () => Date.now() + early; // the lobby server's clock
  const signed = (n) => (n < 0 ? "\u2212" : "") + Math.abs(n);
  const change = (n) => (n > 0 ? "+" : "") + signed(n);
  const player = (id) => state.players.find((p) => p.id === id);
  const me = () => player(state.you);
  const hosting = () => state.host === state.you;
  const hostName = () => player(state.host)?.name || "the host";
  const send = (action, more) => link.send({ do: action, ...more });
  const show = (id, on) => { $(id).hidden = !on; };
  const mark = (p) => p.name + (p.id === state.you ? " (you)" : "");

  let toastTimer;
  function toast(text) {
    $("toast").textContent = text;
    show("toast", true);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => show("toast", false), 4500);
  }

  // ---------- Getting in ----------
  const seat = () => { try { return JSON.parse(localStorage.getItem(SEAT)) || {}; } catch { return {}; } };
  const keepSeat = (value) => { try { localStorage.setItem(SEAT, JSON.stringify(value)); } catch { /* they will just join as new */ } };

  function openForm() {
    show("startBtn", false);
    show("room", false);
    show("joinForm", true);
    $("nameInput").value ||= seat().name || "";
    $("nameInput").focus();
  }
  function leave(message) {
    link?.leave();
    link = waiting = null;
    if (!state) return message && toast(message); // never got in, so there is nothing to leave
    state = null;
    show("scores", false);
    go("opening");
    openForm();
    header();
    if (message) toast(message);
  }
  const events = {
    state: receive,
    refused(text) {
      toast(text);
      if (!state) { link.leave(); link = null; openForm(); }
    },
    gone: leave,
    down() { if (state) toast("Connection lost. Reconnecting\u2026"); }
  };
  function enter(name, back) {
    link?.leave();
    link = net.live({ name, back, token: seat().token }, { ...events, token: (token) => keepSeat({ token, name }) });
  }
  const typedName = () => { const ok = $("nameInput").reportValidity(); return ok && $("nameInput").value.trim(); };

  $("startBtn").onclick = openForm;
  $("joinForm").onsubmit = (e) => {
    e.preventDefault();
    const name = typedName();
    if (name) enter(name);
  };
  $("botsBtn").onclick = () => {
    const name = typedName();
    link?.leave();
    if (name) link = net.practice(name, events);
  };
  $("inviteBtn").onclick = async () => {
    const address = location.origin + location.pathname;
    try { await navigator.clipboard.writeText(address); toast("Link copied. Send it to your friends."); }
    catch { prompt("Copy this link:", address); }
  };

  // ---------- Updates from the game ----------
  function receive(next) {
    early = next.now - Date.now();
    waiting = next;
    const { name } = next.players.find((p) => p.id === next.you);
    if (next.code !== "BOTS" && seat().name !== name) keepSeat({ ...seat(), name });
    if (!busy) catchUp();
  }
  function catchUp() {
    if (!waiting || busy) return;
    const before = state;
    state = waiting;
    waiting = null;
    if (before && state.news && state.news.n !== before.news?.n) {
      const { by, on, power } = state.news;
      const whose = by === on ? "their own" : `${on}'s`;
      toast(power === "clear" ? `${by} cleared ${whose} debt.` : `${by} stole ${on}'s bid!`);
      sound.power();
    }
    if (before?.phase === "lobby" && state.phase === "welcome") {
      if (calm.matches) return draw(before);
      const arrive = () => { draw(before); setBusy(false); };
      return driftTo(() => casino.crash(arrive), true);
    }
    if (before?.phase === "board" && state.phase === "auction" && scene === "board") return driveTo(state.award.index, before);
    draw(before);
  }
  // Everyone sees the chosen target get shot before the car takes them to the auction.
  async function driveTo(index, before) {
    setBusy(true);
    const tile = document.querySelectorAll(".tile")[index];
    tile.classList.add("lit");
    const { width, height } = tile.getBoundingClientRect();
    for (const [x, y] of [[0.2, 0.3], [0.78, 0.28], [0.7, 0.75]]) {
      shoot(tile, width * x, height * y);
      await wait(140);
    }
    await wait(300);
    driftTo(() => draw(before));
  }

  const SCENE_OF = { lobby: "opening", sold: "auction", reveal: "stage" };
  function draw(before) {
    go(SCENE_OF[state.phase] || state.phase);
    header();
    scores();
    ({ lobby, welcome, wheel, roulette, slots, twist, board, auction, sold: auction, reveal, finale })[state.phase](before);
  }
  function header() {
    $("progress").textContent = !state ? "" : state.code === "BOTS" ? "Practice with bots" : `${state.players.filter((p) => p.online).length} here`;
  }

  // ---------- Points and power-ups ----------
  function scores() {
    const { phase } = state;
    show("scores", !["lobby", "welcome", "twist", "finale"].includes(phase));
    const status = (p) => {
      if (!p.online) return "offline";
      if (phase === "wheel" && state.wheel.order[state.wheel.turn] === p.id) return "spinning";
      if (phase === "roulette") {
        const { results, locked, stakes } = state.roulette;
        if (results) return p.id in results ? change(results[p.id]) : "sat out";
        if (locked.includes(p.id)) return stakes[p.id] ? `bet ${stakes[p.id]}` : "sat out";
        return "betting";
      }
      if (phase === "slots") {
        return playing(p).toLowerCase();
      }
      return "";
    };
    $("tally").replaceChildren(...[...state.players].sort((a, b) => b.points - a.points).map((p) => {
      const li = el("li", undefined, [p.id === state.you && "me", !p.online && "away", debtOf(p) && "owes"].filter(Boolean).join(" "));
      const name = el("span", p.name, "who");
      if (phase === "roulette") name.prepend(pin(p), " ");
      if (p.mystery) { const badge = el("b", "?", "badge"); badge.title = "Holds a surprise"; name.append(" ", badge); }
      li.append(name, el("span", status(p), "doing"), el("b", signed(p.points), "points"));
      return li;
    }));
    const { power } = state;
    const secret = !power && me().mystery;
    show("powerCard", power || secret);
    $("powerName").textContent = secret ? "You have a surprise." : power === "clear" ? "Clear debt." : "Steal a bid.";
    $("powerText").textContent = secret ? "It'll be revealed at the end." : power === "clear" ? "Wipe out one person's debt, or your own." : "During an auction, take someone's whole bid as your own.";
    show("powerBtn", power === "clear");
    $("powerBtn").disabled = !state.players.some(debtOf) || phase === "reveal";
    show("takeHostBtn", !player(state.host)?.online);
    show("restartBtn", hosting());
  }
  $("takeHostBtn").onclick = $("lobbyHostBtn").onclick = () => send("takeHost");
  $("restartBtn").onclick = () => $("restartDialog").showModal();
  $("restartForm").onsubmit = () => send("again");
  $("keepBtn").onclick = () => $("restartDialog").close();
  $("powerBtn").onclick = () => {
    $("debtors").replaceChildren(...state.players.filter(debtOf).map((p) => {
      const li = el("li", mark(p));
      const b = el("button", `Clear ${debtOf(p)}`, "small");
      b.onclick = () => send("clearDebt", { id: p.id });
      li.append(b);
      return li;
    }));
    $("debtDialog").showModal();
  };

  // ---------- Lobby ----------
  function lobby() {
    show("startBtn", false);
    show("joinForm", false);
    show("room", true);
    const bots = state.code === "BOTS";
    $("roomTitle").textContent = bots ? "Lobby with bots" : "The lobby";
    show("inviteBtn", !bots);
    $("roomPlayers").replaceChildren(...state.players.map((p) => {
      const li = el("li", undefined, p.online ? "" : "away");
      li.append(el("span", mark(p), "name"));
      if (p.id === state.you) {
        const b = el("button", "Rename", "link");
        b.onclick = () => {
          $("renameInput").value = p.name;
          $("renameDialog").showModal();
          $("renameInput").select();
        };
        li.append(b);
      }
      if (p.id === state.host) li.append(el("span", "host", "tag"));
      else if (hosting() && !bots) {
        for (const [text, action] of [["Make host", "giveHost"], ["Remove", "remove"]]) {
          const b = el("button", text, "link");
          b.setAttribute("aria-label", `${text}: ${p.name}`);
          b.disabled = action === "giveHost" && !p.online;
          b.onclick = () => send(action, { id: p.id });
          li.append(b);
        }
      }
      return li;
    }));
    const here = state.players.filter((p) => p.online).length;
    show("goBtn", hosting());
    $("goBtn").disabled = here < RULES.minPlayers;
    $("roomWait").textContent = !hosting() ? `Waiting for ${hostName()} to start.` : here < RULES.minPlayers ? "You need at least one more person." : `${here} of ${RULES.maxPlayers} seats taken.`;
    show("lobbyHostBtn", !player(state.host)?.online);
  }
  $("goBtn").onclick = () => send("start");
  $("leaveBtn").onclick = () => {
    $("nameInput").value = me().name;
    if (state.code !== "BOTS") {
      send("leave");
      keepSeat({ name: me().name });
    }
    leave();
  };
  $("renameForm").onsubmit = () => send("rename", { name: $("renameInput").value });
  $("renameCancelBtn").onclick = () => $("renameDialog").close();

  // ---------- Welcome cutscene ----------
  // Seconds after the show starts. The drive and the crash take the first four.
  const BEATS = [4.2, 8.4, 12.8];
  function welcome() {
    $("rollCall").replaceChildren(...state.players.map((p, i) => {
      const li = el("li", p.name);
      li.style.animationDelay = `${i * 0.16}s`;
      return li;
    }));
    show("skipBtn", hosting());
    const beats = [...document.querySelectorAll("#welcome .beat")];
    let playing = -1;
    const started = state.since;
    (function frame() {
      if (scene !== "welcome" || state?.since !== started) return;
      const t = (now() - started) / 1000;
      const beat = Math.max(0, BEATS.findLastIndex((at) => t >= at));
      if (beat !== playing) {
        playing = beat;
        beats.forEach((b, i) => { b.hidden = i !== beat; });
        if (beat) sound.shot(); else sound.power();
      }
      requestAnimationFrame(frame);
    })();
  }
  $("skipBtn").onclick = () => send("skip");

  // ---------- The twist ----------
  // Seconds after it starts. Between the first two, a helicopter takes everyone to the auction house.
  const LIFT = 3.2;
  const TWISTS = [0, LIFT + extraction.SECONDS, LIFT + extraction.SECONDS + 4];
  function twist() {
    const { power } = state;
    $("twistPower").textContent = !power ? "" : power === "clear" ? "And your surprise: you can clear one person's debt, or your own." : "And your surprise: you can steal someone's whole bid, once.";
    const beats = [...document.querySelectorAll("#twist .beat")];
    let playing = -1, lifted = calm.matches;
    const started = state.since;
    const going = () => scene === "twist" && state?.since === started;
    const clock = () => (now() - started) / 1000 - LIFT;
    const people = state.players.map((p) => ({ name: p.name, colour: colourOf(p) }));
    (function frame() {
      if (!going()) return;
      if (!lifted && clock() >= 0) {
        lifted = true;
        if (clock() < extraction.SECONDS - 0.5) extraction.play({ people, clock, going, done: () => casino.enter("auction") });
      }
      casino.enter(clock() < extraction.SECONDS ? "casino" : "auction");
      const beat = Math.max(0, TWISTS.findLastIndex((at) => (now() - started) / 1000 >= at));
      if (beat !== playing) {
        playing = beat;
        beats.forEach((b, i) => { b.hidden = i !== beat; });
        if (beat === 1) sound.gavel();
        (beat === 1 ? sound.fanfare : sound.shot)();
      }
      requestAnimationFrame(frame);
    })();
  }

  // ---------- Prize wheel ----------
  let spinning = false;
  let held = 0, grip = null; // the wheel in your hand: how far it is turned, and the drag doing it
  function wheel(before) {
    const { order, turn, spin } = state.wheel;
    const p = player(order[turn]);
    const mine = p.id === state.you;
    const prize = spin && RULES.wheel[spin.slice];
    if (spin?.landed) {
      $("wheelTitle").textContent = `${p.name}: ${prize === "?" ? "a surprise" : change(prize)}`;
      $("wheelNote").textContent = prize !== "?" ? "" : `${mine ? "You" : p.name} got a surprise. It'll be revealed at the end.`;
      if (prize < 0) $("wheelNote").textContent = `Busted. The cops took ${-prize}.`;
      if (before?.wheel?.spin && !before.wheel.spin.landed) {
        if (prize === "?") sound.power();
        else if (prize > 0) chipRain(prize);
        else busted();
      }
    } else {
      $("wheelTitle").textContent = mine ? (spin ? "Come on\u2026" : "Your spin") : spin ? `${p.name} is spinning` : `${p.name} is up`;
      const left = order.length - turn - 1;
      $("wheelNote").textContent = (mine && !spin ? "Swipe the wheel or use the button. " : "") + (left ? `${left} more to spin after ${mine ? "you" : p.name}.` : "Last spin.");
    }
    const cover = hosting() && !p.online;
    if (spin) grip = null;
    else if (!grip) held = 0;
    $("wheelCanvas").classList.toggle("grab", !spin && (mine || cover));
    show("spinBtn", !spin && (mine || cover));
    $("spinBtn").textContent = mine ? "Spin the wheel" : `Spin for ${p.name}`;
    if (!spinning) (function frame() {
      spinning = scene === "wheel" && !!state?.wheel && wheels.prize($("wheelCanvas"), state.wheel, now(), held);
      if (spinning) requestAnimationFrame(frame);
    })();
  }
  $("spinBtn").onclick = () => send("spin");

  // Grab the wheel and flick it. The lobby server still picks where it stops.
  const FLICK = 1.2; // radians a second at release; anything slower lets go of the wheel
  const reach = (e) => {
    const box = $("wheelCanvas").getBoundingClientRect();
    return Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2);
  };
  const turned = () => wheels.prize($("wheelCanvas"), state.wheel, now(), held);
  $("wheelCanvas").onpointerdown = (e) => {
    if (busy || grip || e.button || !$("wheelCanvas").classList.contains("grab")) return;
    $("wheelCanvas").setPointerCapture(e.pointerId);
    grip = { id: e.pointerId, angle: reach(e), trail: [[e.timeStamp, held]] };
  };
  $("wheelCanvas").onpointermove = (e) => {
    if (grip?.id !== e.pointerId) return;
    const angle = reach(e);
    held += Math.atan2(Math.sin(angle - grip.angle), Math.cos(angle - grip.angle)); // the short way round
    grip.angle = angle;
    grip.trail.push([e.timeStamp, held]);
    turned();
  };
  $("wheelCanvas").onpointerup = $("wheelCanvas").onpointercancel = (e) => {
    if (grip?.id !== e.pointerId) return;
    const recent = grip.trail.filter(([at]) => e.timeStamp - at < 120);
    const [at, from] = recent[0] || [0, held];
    const speed = recent.length > 1 ? (held - from) / Math.max(0.016, (e.timeStamp - at) / 1000) : 0;
    const flicked = e.type === "pointerup" && Math.abs(speed) >= FLICK;
    if (flicked) send("spin", { way: Math.sign(speed) });
    const loose = grip = { id: null }; // it keeps rolling until the server answers, or eases back
    let last = performance.now();
    const until = last + 1500;
    (function roll(time) {
      if (grip !== loose || scene !== "wheel" || !state?.wheel) return;
      const step = Math.min(0.05, Math.max(0, (time - last) / 1000));
      last = time;
      if (flicked && time < until) held += Math.sign(speed) * Math.min(12, Math.abs(speed)) * step;
      else held *= Math.exp(-9 * step);
      if (Math.abs(held) < 0.005) { held = 0; grip = null; }
      turned();
      if (grip) requestAnimationFrame(roll);
    })(last);
  };

  // ---------- Roulette ----------
  const OUTSIDE = [["first", "1\u201312"], ["second", "13\u201324"], ["third", "25\u201336"], ["low", "1\u201318"], ["even", "Even"], ["red", "Red"], ["black", "Black"], ["odd", "Odd"], ["high", "19\u201336"]];
  for (const [spot, label] of [["0", "0"], ...Array.from({ length: 36 }, (_, i) => [String(i + 1), String(i + 1)]), ...OUTSIDE]) {
    const number = /^\d+$/.test(spot);
    const b = el("button", label, `spot ${number ? wheels.colourOf(+spot) : spot} ${number ? (spot === "0" ? "zero" : "number") : OUTSIDE.findIndex(([s]) => s === spot) < 3 ? "dozen" : "even-money"}`);
    b.type = "button";
    b.dataset.spot = spot;
    b.onclick = () => { send("bet", { spot, amount: chip }); sound.chip(); };
    $("cloth").append(b);
  }
  for (const value of RULES.chips) {
    const b = el("button", value, "chip");
    b.type = "button";
    b.onclick = () => { chip = value; roulette(state); };
    $("chips").append(b);
  }
  // One table for the whole room: your chips are gold, everyone else has a colour of their own.
  const COLOURS = ["#4fc3f7", "#ff7043", "#81c784", "#ba9bff", "#f48fb1", "#4db6ac", "#dce775", "#ff8a80", "#90a4ae", "#7986cb", "#a1887f", "#aed581", "#e57cd8", "#80deea", "#ffab91"];
  const colourOf = (p) => (p.id === state.you ? "#ffcb72" : COLOURS[((Number(p.id.slice(1)) || 1) - 1) % COLOURS.length]);
  const pin = (p) => {
    const dot = el("i", [...p.name][0].toUpperCase(), "pin");
    dot.style.background = colourOf(p);
    return dot;
  };
  function betClock() {
    const ends = scene === "roulette" && state?.roulette?.ends;
    if (!ends) { $("betClock").textContent = ""; return; }
    const left = Math.max(0, Math.ceil((ends - now()) / 1000));
    $("betClock").textContent = `${left}s to bet`;
    $("betClock").classList.toggle("hurry", left <= 10);
  }
  setInterval(betClock, 250);
  let rolling = false;
  function roulette(before) {
    const { round, history, spin, results, locked, bets } = state.roulette;
    const mine = bets[state.you] || {};
    betClock();
    const stake = sum(mine);
    const isLocked = locked.includes(state.you);
    const room = me().points + RULES.maxDebt - stake;
    $("roundTitle").textContent = `Round ${round} of ${RULES.rounds}`;
    $("history").replaceChildren(...history.map((n) => el("li", n, wheels.colourOf(n))));
    const open = !spin && !isLocked;
    for (const b of $("cloth").children) {
      const amount = mine[b.dataset.spot];
      b.disabled = !open || room < chip;
      b.classList.toggle("hit", !!spin?.landed && JavlaGame.SPOTS[b.dataset.spot][0](spin.number));
      b.querySelectorAll(".stake, .pins").forEach((old) => old.remove());
      if (amount) b.append(el("span", amount, "stake"));
      const others = state.players.filter((p) => p.id !== state.you && bets[p.id]?.[b.dataset.spot]);
      b.title = others.map((p) => `${p.name}: ${bets[p.id][b.dataset.spot]}`).join(", ");
      if (!others.length) continue;
      const pins = el("span", undefined, "pins");
      const most = others.length > 3 ? 2 : 3;
      pins.append(...others.slice(0, most).map(pin));
      if (others.length > most) pins.append(el("i", `+${others.length - most}`, "pin more"));
      b.append(pins);
    }
    for (const b of $("chips").children) {
      b.setAttribute("aria-pressed", +b.textContent === chip);
      b.disabled = !open;
    }
    let note;
    if (spin?.landed) {
      const n = spin.number;
      const won = results[state.you];
      note = `${n} ${n ? wheels.colourOf(n) : ""}. ${won === undefined ? "You sat this one out." : won > 0 ? `You won ${won}.` : won < 0 ? `You lost ${-won}.` : "You broke even."}`;
      if (before?.roulette?.spin && !before.roulette.spin.landed && won) (won > 0 ? sound.win : sound.lose)();
    } else if (spin) note = "No more bets.";
    else if (isLocked) {
      const left = state.players.filter((p) => p.online && !locked.includes(p.id));
      note = `Waiting for ${left.length === 1 ? left[0].name : `${left.length} people`}.`;
    } else note = stake > spendable(me()) ? `You've bet ${stake}. Lose and you'll be in debt.` : room < RULES.chips[0] && !stake ? `You're too deep in debt to bet.` : `You can bet up to ${Math.max(0, room)} more.`;
    $("roundNote").textContent = note;
    show("lockBtn", open);
    $("lockBtn").textContent = stake ? `Lock in ${stake}` : "Sit this one out";
    show("clearBtn", open && stake);
    show("closeBetsBtn", hosting() && !spin && isLocked);
    if (!rolling) (function frame() {
      const r = scene === "roulette" && state?.roulette;
      rolling = !!r && wheels.roulette($("rouletteCanvas"), r.spin, r.history.at(-1) ?? null, now());
      if (rolling) requestAnimationFrame(frame);
    })();
  }
  $("lockBtn").onclick = () => send("lock");
  $("clearBtn").onclick = () => send("clearBets");
  $("closeBetsBtn").onclick = () => send("closeBets");

  // ---------- Slot machine ----------
  for (const value of RULES.chips) {
    const b = el("button", `+${value}`, "chip");
    b.type = "button";
    b.setAttribute("aria-label", `Add ${value}`);
    b.onclick = () => { send("stake", { amount: value }); sound.chip(); };
    $("slotChips").append(b);
  }
  for (const [i, { name, three, two }] of [...JavlaGame.SYMBOLS.entries()].reverse()) {
    const li = el("li");
    const icon = el("canvas");
    icon.width = icon.height = 96;
    document.fonts.load("44px Anton").finally(() => {
      const g = icon.getContext("2d");
      g.translate(48, 48);
      g.scale(1.9, 1.9);
      wheels.symbol(g, i);
    });
    icon.setAttribute("role", "img");
    icon.setAttribute("aria-label", name);
    li.append(icon, el("span", `Three: ${three}\u00d7`), el("span", two === undefined ? "Two: nothing" : two ? `Two: ${two}\u00d7` : "Two: money back"));
    $("pays").append(li);
  }
  // What someone is up to at their machine
  function playing(p) {
    const { stakes, locked, spins, results, closed } = state.slots;
    if (p.id in results) return results[p.id] ? change(results[p.id]) : "Money back";
    if (spins[p.id]) return `Bet ${stakes[p.id]}`;
    if (closed || locked.includes(p.id)) return "Sat out";
    if (!p.online) return "Offline";
    return stakes[p.id] ? `Betting ${stakes[p.id]}` : "Choosing";
  }
  const machines = new Map(); // player id: what their machine shows
  function machineOf(p) {
    let m = machines.get(p.id);
    if (!m) {
      const mine = p.id === state.you;
      const start = Number(p.id.slice(1)) || 0;
      const reels = mine ? [4, 4, 4] : [start % 5, (start + 2) % 5, (start * 3 + 1) % 5];
      m = { reels, last: reels, hand: null, aloud: mine, canvas: mine ? $("slotCanvas") : el("canvas") };
      if (!mine) {
        m.li = el("li");
        m.name = el("b");
        m.doing = el("span");
        m.canvas.setAttribute("aria-hidden", "true");
        m.li.append(m.canvas, m.name, m.doing);
      }
      machines.set(p.id, m);
    }
    return m;
  }
  const narrow = matchMedia("(max-width: 900px)");
  let seating = "";
  // Your machine stands in the middle, with everyone else's to the left and right of it.
  function seatMachines(others) {
    const key = [narrow.matches, ...others.map((p) => p.id)].join();
    if (key === seating) return;
    seating = key;
    const right = narrow.matches ? [] : others.filter((_, i) => i % 2);
    const left = others.filter((p) => !right.includes(p));
    for (const [row, people] of [[$("leftRow"), left], [$("rightRow"), right]]) {
      row.replaceChildren(...people.map((p) => machineOf(p).li));
      row.style.setProperty("--across", left.length > 2 ? 2 : 1);
      row.style.setProperty("--down", Math.max(2, Math.ceil(left.length / (left.length > 2 ? 2 : 1))));
    }
  }
  let machinesRun = false;
  function runMachines() {
    for (const m of machines.values()) m.still = false;
    if (!machinesRun) (function frame() {
      machinesRun = false;
      if (scene !== "slots" || !state?.slots) return;
      for (const m of machines.values()) {
        if (m.still) continue;
        m.still = !wheels.slots(m.canvas, m, now()) && !m.held;
        machinesRun ||= !m.still;
      }
      if (machinesRun) requestAnimationFrame(frame);
    })();
  }
  const redrawMachines = () => { if (scene === "slots" && state?.slots) { seatMachines(state.players.filter((p) => p.id !== state.you)); runMachines(); } };
  addEventListener("resize", redrawMachines);
  document.fonts.load("25px Anton").finally(redrawMachines);

  function slots(before) {
    const { round, stakes, locked, spins, reels, results, closed } = state.slots;
    const you = state.you;
    const stake = stakes[you] || 0;
    const open = !closed && !locked.includes(you);
    const limit = JavlaGame.slotLimit(me());
    $("slotRound").textContent = `Slots: round ${round} of ${RULES.slotRounds}`;
    [...$("slotChips").children].forEach((b, i) => { b.disabled = !open || stake + RULES.chips[i] > limit; });

    if (machines.you !== you) { machines.clear(); machines.you = you; seating = ""; } // a different game
    const others = state.players.filter((p) => p.id !== you);
    for (const id of machines.keys()) if (!player(id)) machines.delete(id);
    seatMachines(others);
    for (const p of state.players) {
      const m = machineOf(p);
      const spin = spins[p.id] || null;
      if (spin && m.spin?.at !== spin.at) Object.assign(m, { last: m.reels, reels: reels[p.id] });
      m.spin = spin;
      m.won = results[p.id] ?? 0;
      const doing = playing(p);
      m.screen = (m.won > 0 ? `WIN ${m.won}` : p.id === you && doing === "Choosing" ? "PLACE YOUR BET" : doing).toUpperCase();
      if (!m.li) continue;
      m.name.textContent = p.name;
      m.doing.textContent = doing;
      m.li.className = !p.online ? "away" : m.won > 0 ? "won" : m.won < 0 ? "lost" : "";
    }

    const waiting = state.players.filter((p) => !closed && p.online && !locked.includes(p.id));
    const wait = !waiting.length ? "" : ` Waiting for ${waiting.length === 1 ? waiting[0].name : `${waiting.length} people`}.`;
    let note;
    if (you in results) {
      const won = results[you];
      note = `You ${won > 0 ? `won ${won}` : won < 0 ? `lost ${-won}` : "got the money back"}.${wait}`;
      if (before?.slots?.spins[you] && !(you in before.slots.results) && won) (won > 0 ? sound.win : sound.lose)();
    } else if (spins[you]) note = `${stake} on the line\u2026`;
    else if (!open) note = `You sat this one out.${wait}`;
    else if (stake > spendable(me())) note = `Pull the lever or use the button. Lose and you'll be ${debtOf(me()) ? "deeper " : ""}in debt.`;
    else note = stake ? "Pull the lever or use the button." : `Put chips in. You can bet up to ${limit}.`;
    $("slotNote").textContent = note;
    show("pullBtn", open);
    $("pullBtn").textContent = stake ? `Bet ${stake} and pull` : "Sit this one out";
    show("clearStakeBtn", open && stake);
    show("closeSlotsBtn", hosting() && !open && waiting.length);
    $("lever").classList.toggle("grab", open);
    runMachines();
  }
  $("pullBtn").onclick = () => send("pull");

  // Drag the lever down. It catches near the bottom, and springs back when you let go.
  let haul = null;
  const mineNow = () => machines.get(state?.you);
  $("lever").onpointerdown = (e) => {
    const m = mineNow();
    if (busy || haul || e.button || !m || !$("lever").classList.contains("grab")) return;
    $("lever").setPointerCapture(e.pointerId);
    haul = { id: e.pointerId, y: e.clientY, from: m.hand || 0 };
    m.held = true;
    runMachines();
  };
  $("lever").onpointermove = (e) => {
    const m = mineNow();
    if (haul?.id !== e.pointerId || !m) return;
    const travel = ($("slotCanvas").clientWidth / 200) * (wheels.LEVER.down - wheels.LEVER.up);
    m.hand = Math.min(1, Math.max(0, haul.from + (e.clientY - haul.y) / travel));
    if (m.hand < 0.85 || haul.done || state?.phase !== "slots") return;
    haul.done = true;
    sound.lever();
    if (state.slots.stakes[state.you]) { send("pull"); return; }
    $("slotNote").textContent = "It's empty. Put some chips in first, or sit this one out.";
  };
  $("lever").onpointerup = $("lever").onpointercancel = (e) => {
    if (haul?.id !== e.pointerId) return;
    haul = null;
    const m = mineNow();
    if (!m) return;
    const from = m.hand || 0, start = performance.now();
    (function back() {
      if (haul) return; // grabbed again on the way up
      const t = Math.min(1, (performance.now() - start) / 350);
      m.hand = from * (1 - t) ** 3;
      if (t < 1) return requestAnimationFrame(back);
      const ran = m.spin ? now() - m.spin.at : Infinity;
      if (ran < 1000) return setTimeout(back, 1000 - ran); // the pull was yours: don't replay it
      m.hand = null;
      m.held = false;
    })();
  };
  $("clearStakeBtn").onclick = () => send("clearStake");
  $("closeSlotsBtn").onclick = () => send("closeSlots");

  // ---------- Board ----------
  const columns = () => (innerWidth < 720 ? 2 : Math.min(5, state.categories.length));
  function board() {
    const left = state.categories.filter((c) => !c.result).length;
    $("boardTitle").textContent = hosting() ? "Shoot an award to start the bidding" : `${hostName()} is picking the next award`;
    $("tiles").style.setProperty("--cols", columns());
    $("tiles").replaceChildren(...state.categories.map((c, i) => {
      const li = el("li");
      const b = el("button", undefined, "tile" + (c.result ? " done" : ""));
      b.type = "button";
      if (c.result) b.append(el("span", c.name), el("b", c.result.winner || "Nobody"));
      else {
        b.append(el("span", i + 1, "num"));
        b.setAttribute("aria-label", `Award ${i + 1}`);
      }
      b.disabled = !!c.result || !hosting();
      b.onclick = () => send("pick", { index: i });
      li.append(b);
      return li;
    }));
    show("randomBtn", hosting() && left > 1);
  }
  $("randomBtn").onclick = () => send("pick", { index: "random" });

  // ---------- The auction ----------
  let rows = new Map(), timing = false, heard = 0;
  for (const value of [...RULES.chips, "All"]) {
    const b = el("button", value, "chip");
    b.type = "button";
    b.onclick = () => { raise = value; auction(state); };
    $("bidChips").append(b);
  }
  const raiseNow = () => (raise === "All" ? spendable(me()) : raise);
  // Rows stay in place while bids fly in, so nobody's tap lands on the wrong person.
  function bidRow(p) {
    const li = el("li", undefined, "result");
    const who = el("span", mark(p), "who"), owes = el("small"), total = el("b"), bid = el("button", "", "small"), take = el("button", "Steal", "small");
    who.append(owes);
    bid.onclick = () => send("bid", { on: p.id, amount: raiseNow() });
    take.setAttribute("aria-label", `Steal the bid on ${p.name}`);
    take.onclick = () => send("steal", { id: p.id });
    li.append(who, total, bid, take);
    return { li, owes, total, bid, take };
  }
  function auction(before) {
    const { index, totals, last } = state.award;
    const { name, description } = state.categories[index];
    const open = state.phase === "auction";
    const have = spendable(me());
    $("lotName").textContent = name;
    $("lotDesc").textContent = description;
    const order = [me(), ...state.players.filter((p) => p !== me())];
    const ids = order.map((p) => p.id).join();
    if ($("bids").dataset.ids !== ids) {
      rows = new Map(order.map((p) => [p.id, bidRow(p)]));
      $("bids").replaceChildren(...[...rows.values()].map((r) => r.li));
      $("bids").dataset.ids = ids;
    }
    const top = Math.max(0, ...Object.values(totals));
    for (const p of order) {
      const r = rows.get(p.id), total = totals[p.id] || 0, debt = debtOf(p);
      r.li.style.setProperty("--share", top ? total / top : 0);
      r.li.classList.toggle("lead", !!top && total === top);
      r.owes.textContent = !debt ? "" : total >= debt ? `${debt} debt covered` : `needs ${debt - total} more to clear debt`;
      r.total.textContent = total || "";
      r.bid.hidden = !open || !have;
      r.bid.disabled = raiseNow() > have;
      r.bid.textContent = `Bid ${raiseNow()}`;
      r.bid.setAttribute("aria-label", `Bid ${raiseNow()} for ${p.name}`);
      r.take.hidden = state.power !== "steal" || p.id === state.you || !total;
    }
    for (const b of $("bidChips").children) b.setAttribute("aria-pressed", String(b.textContent === String(raise)));
    show("bidChips", open && have);
    show("closeAuctionBtn", open && hosting());
    show("decideBtn", !open && hosting());
    $("lotNote").textContent = open ? (last ? `${last.by} put ${last.amount} on ${last.on === last.by ? "themselves" : last.on}.` : "Who opens the bidding?")
      : !top ? "Nobody made a bid." : hosting() ? "Give people a moment to use a surprise." : `${hostName()} reveals who gets it.`;
    $("purse").textContent = !open ? "" : have ? `You have ${have} to bid.` : debtOf(me()) ? "You're in debt, so you can't bid. Someone else can bid for you." : "You have nothing left to bid.";
    if (last && before?.award?.index === index && last.n !== before.award.last?.n) sound.chip();
    if (before?.phase === "auction" && !open) sound.gavel();
    if (!timing) (function frame() {
      timing = scene === "auction" && !!state?.award;
      if (!timing) return;
      const left = state.award.ends && Math.max(0, Math.ceil((state.award.ends - now()) / 1000));
      $("clock").textContent = !state.award.ends ? "Sold!" : left > 6 ? left : left > 3 ? "Going once" : "Going twice";
      $("clock").classList.toggle("hurry", !!state.award.ends && left <= 6);
      if (left !== heard && left && left <= 6) sound.tick();
      heard = left;
      requestAnimationFrame(frame);
    })();
  }
  $("closeAuctionBtn").onclick = () => send("closeAuction");
  $("decideBtn").onclick = () => send("decide");

  // ---------- The winner ----------
  async function reveal(before) {
    const { index } = state.award;
    const { name, result } = state.categories[index];
    const winner = result.winner || "Nobody";
    $("catName").textContent = name;
    const finish = () => {

      $("passed").textContent = result.winner ? "Mission passed" : "Mission failed";
      show("passed", true);
      const lines = result.ranking.filter((r) => r.debt && (r.left || r.name === result.winner))
        .map((r) => r.left ? `${r.name} had ${r.bid} but still owes ${r.left}, so they can't win.` : `That also clears ${r.name}'s debt of ${r.debt}.`);
      if (result.winner) lines.unshift(`Sold to ${result.winner} for ${result.bid}.`);
      else lines.unshift(result.ranking.length ? "Everyone with a bid is still in debt." : "Nobody made a bid.");
      if (result.ranking.length > (result.winner ? 1 : 0)) lines.push("Losing bids go back to the people who made them.");
      $("verdict").replaceChildren(...lines.map((l) => el("li", l)));
      show("backBtn", hosting());
      $("backBtn").textContent = state.categories.every((c) => c.result) ? "Show all winners" : "Back to the board";
    };
    if (before?.phase !== "sold") { paint(winner); finish(); return; }
    show("passed", false);
    show("backBtn", false);
    $("verdict").replaceChildren();
    setBusy(true);
    await shootName(winner);
    if (result.winner) { sound.fanfare(); cash(); } else sound.lose();
    finish();
    setBusy(false);
  }
  $("backBtn").onclick = () => send("toBoard");

  function finale(before) {
    $("winners").replaceChildren(...state.categories.map((c) => {
      const li = el("li");
      li.append(el("span", c.name), el("b", c.result.winner || "Nobody"));
      return li;
    }));
    show("againBtn", hosting());
    if (before?.phase === "reveal") { sound.fanfare(); cash(); }
  }
  $("againBtn").onclick = () => send("again");

  addEventListener("resize", () => {
    if (!state || busy) return;
    if (scene === "stage") paint(state.categories[state.award.index].result.winner || "Nobody");
    else if (["wheel", "roulette", "slots", "board"].includes(scene)) ({ wheel, roulette, slots, board })[scene](state);
  });

  // Someone who was already in goes straight back to their seat.
  header();
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  if (seat().token) enter(seat().name, true);
  return { catchUp };
})();
