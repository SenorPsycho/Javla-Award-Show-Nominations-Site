// The multiplayer show: joining a lobby, then drawing whatever the game says is happening.
const party = (() => {
  const { RULES, debtOf, spendable, sum } = JavlaGame;
  const SEAT = "javla-seat";
  let link = null, state = null, waiting = null, early = 0;
  let chip = RULES.chips[1];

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

  // Pick a colour and a hat, with your character trying them on
  function picker(box) {
    const look = { colour: 0, hat: 0 };
    let taken = [];
    const doll = el("canvas"), said = el("p", undefined, "look-name");
    doll.setAttribute("aria-hidden", "true");
    const group = (label, className) => { const d = el("div", undefined, className); d.setAttribute("role", "group"); d.setAttribute("aria-label", label); return d; };
    const swatches = group("Colour", "swatches"), hats = group("Hat", "hats");
    const option = (to, key, i, label) => {
      const b = el("button");
      b.type = "button";
      b.title = label;
      b.setAttribute("aria-label", label);
      b.onclick = () => { look[key] = i; paintLook(); };
      to.append(b);
      return b;
    };
    cast.COLOURS.forEach(({ label, value }, i) => { option(swatches, "colour", i, label).style.background = value; });
    cast.HATS.forEach((label, i) => option(hats, "hat", i, label).append(cast.hatIcon(el("canvas"), i)));
    const paintLook = () => {
      cast.portrait(doll, look, 112, 150);
      said.textContent = `${cast.COLOURS[look.colour].label}, ${cast.HATS[look.hat].toLowerCase()}`;
      [...swatches.children].forEach((b, i) => { b.setAttribute("aria-pressed", i === look.colour); b.disabled = taken.includes(i); });
      [...hats.children].forEach((b, i) => b.setAttribute("aria-pressed", i === look.hat));
    };
    box.className = "look";
    const side = el("div", undefined, "look-side");
    side.append(swatches, hats);
    const left = el("div", undefined, "look-doll");
    left.append(doll, said);
    box.append(left, side);
    return {
      look,
      set({ colour, hat }, others = []) { Object.assign(look, { colour, hat }); taken = others; paintLook(); },
      take(others) { taken = others; paintLook(); }
    };
  }
  const joinLook = picker($("joinLook")), newLook = picker($("newLook"));
  const lookOf = ({ colour, hat }) => ({ colour, hat });
  {
    const { look } = seat(), any = () => Math.floor(Math.random() * RULES.looks);
    joinLook.set(look && cast.COLOURS[look.colour] && cast.HATS[look.hat] ? look : { colour: any(), hat: any() });
  }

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
    show("onward", false);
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
    link = net.live({ name, back, look: lookOf(joinLook.look), token: seat().token }, { ...events, token: (token) => keepSeat({ ...seat(), token, name }) });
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
    if (name) link = net.practice(name, lookOf(joinLook.look), events);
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
    const { name, ...mine } = next.players.find((p) => p.id === next.you);
    const look = lookOf(mine);
    if (!state && next.phase === "lobby" && look.colour !== joinLook.look.colour) toast(`Someone already has ${cast.COLOURS[joinLook.look.colour].label.toLowerCase()}, so you got ${cast.COLOURS[look.colour].label.toLowerCase()}. You can still change it.`);
    joinLook.set(look);
    if (next.code !== "BOTS") keepSeat({ ...seat(), name, look });
    if (!busy) catchUp();
  }
  function catchUp() {
    if (!waiting || busy) return;
    if (state && TITLES[waiting.phase]?.after === state.phase && curtain !== waiting.since && !calm.matches) return coverUp();
    if (state?.phase === "welcome" && waiting.phase === "wheel" && !calm.matches && !unveiled) { // the cloth comes off first
      unveiled = true;
      setBusy(true);
      show("onward", false);
      gate.unveil();
      setTimeout(() => setBusy(false), gate.UNVEIL * 1000);
      return;
    }
    unveiled = false;
    const before = state;
    state = waiting;
    waiting = null;
    if (before && state.news && state.news.n !== before.news?.n) {
      const { on, power } = state.news;
      toast(power === "clear" ? `Somebody wiped out ${on}'s debt.` : "Somebody just stole the top bid!");
      sound.power();
    }
    if (before?.phase === "lobby" && state.phase === "welcome") {
      if (calm.matches) return draw(before);
      const arrive = () => { draw(before); setBusy(false); };
      const go = state.since, left = go - now();
      let counting = left > 0;
      const drive = () => driftTo(() => { counting = false; casino.crash(arrive); }, true);
      if (!counting) return drive();
      setBusy(true);
      interludes.countdown({ people: state.players, clock: () => (now() - go + JavlaGame.TIMES.countdown) / 1000, going: () => counting });
      setTimeout(drive, left);
      return;
    }
    draw(before);
  }
  // The cutscenes that end on a title. The title stays up until the host opens the next game.
  const TITLES = {
    lift: { after: "wheel", game: "roulette", enters: JavlaGame.TIMES.tableIn, title: "Roulette" },
    chase: { after: "roulette", game: "slots", enters: JavlaGame.TIMES.machinesIn, title: "Slots" }
  };
  // Seconds since the host opened a game that comes in with an entrance
  const sinceOpened = (name, enters) => (state?.[name]?.round === 1 ? (now() - state[name].opens + enters) / 1000 : null);
  // The cutscene starts on top of the last game. Only once it hides everything does the page behind it change.
  let curtain = null, unveiled = false;
  function coverUp() {
    setBusy(true);
    curtain = waiting.since;
    show("onward", false);
    titled(waiting);
    setTimeout(() => setBusy(false), Math.max(0, curtain + interludes.COVERED * 1000 - now()));
  }
  function titled({ phase, since, players }) {
    if (playingSince === since) return;
    playingSince = since;
    const { game, enters } = TITLES[phase];
    const opened = () => sinceOpened(game, enters);
    interludes[phase]({ people: players, clock: () => (now() - since) / 1000, opened, going: () => busy || (state?.phase === phase && state.since === since) || opened() !== null });
  }
  const SCENE_OF = { lobby: "opening", present: "auction", sold: "auction", reveal: "stage", lift: "interlude", chase: "interlude" };
  const ONWARD = { welcome: "Bring out the wheel", wheel: "To the roulette table", lift: "Open the table", chase: "Switch on the machines", roulette: "To the slot machines", slots: "Continue the show", sold: "Call the limo", twist: "Start the auction", present: "Open the bidding", gala: "Bring out the envelopes" };
  function draw(before) {
    go(SCENE_OF[state.phase] || state.phase);
    header();
    scores();
    for (const b of document.querySelectorAll(".take-host")) b.hidden = !!player(state.host)?.online;
    for (const b of document.querySelectorAll(".restart")) b.hidden = !hosting();
    ({ lobby, welcome, wheel, roulette, slots, twist, present: auction, auction, sold: auction, limo: ride, gala, reveal, finale, lift: interlude, chase: interlude, moment, goodbye: farewell })[state.phase](before);
    show("onward", state.ready);
    if (!state.ready) return;
    const atGate = state.phase === "welcome"; // here everyone sees the button, but only the host can press it
    $("onward").classList.toggle("gate", atGate);
    show("onwardBtn", hosting() || atGate);
    $("onwardBtn").disabled = !hosting();
    $("onwardBtn").textContent = state.phase === "wheel" && !state.wheel.open ? "Start the spins" : ONWARD[state.phase];
    $("onwardWait").textContent = hosting() ? "" : atGate ? `Only ${hostName()} can press it.` : `Waiting for ${hostName()} to move the show on.`;
  }
  function header() {
    $("progress").textContent = !state ? "" : state.code === "BOTS" ? "Practice with bots" : `${state.players.filter((p) => p.online).length} here`;
  }

  // ---------- Points and power-ups ----------
  function scores() {
    const { phase } = state;
    show("scores", ["wheel", "roulette", "slots"].includes(phase));
    const status = (p) => {
      if (!p.online) return "offline";
      if (phase === "wheel" && state.wheel.order[state.wheel.turn] === p.id) return state.wheel.open ? "spinning" : "goes first";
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
    show("powerCard", me().mystery);
  }
  $("lobbyHostBtn").onclick = () => send("takeHost");
  for (const b of document.querySelectorAll(".take-host")) b.onclick = () => send("takeHost");
  for (const b of document.querySelectorAll(".restart")) b.onclick = () => $("restartDialog").showModal();
  $("restartForm").onsubmit = () => send("again");
  $("keepBtn").onclick = () => $("restartDialog").close();
  $("powerBtn").onclick = () => {
    if (state.power === "steal") return send("steal");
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
  const coloursTaken = () => state.players.filter((p) => p.id !== state.you).map((p) => p.colour);
  function lobby() {
    show("startBtn", false);
    show("joinForm", false);
    show("room", true);
    const bots = state.code === "BOTS";
    $("roomTitle").textContent = bots ? "Lobby with bots" : "The lobby";
    show("inviteBtn", !bots);
    $("roomPlayers").replaceChildren(...state.players.map((p) => {
      const li = el("li", undefined, p.online ? "" : "away");
      const doll = cast.portrait(el("canvas"), p, 40, 50);
      doll.setAttribute("aria-hidden", "true");
      li.append(doll, el("span", mark(p), "name"));
      if (p.id === state.you) {
        const b = el("button", "Change look", "link");
        b.onclick = () => {
          $("renameInput").value = p.name;
          newLook.set(p, coloursTaken());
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
    if ($("renameDialog").open) newLook.take(coloursTaken());
    const here = state.players.filter((p) => p.online).length;
    $("goBtn").disabled = !hosting() || here < RULES.minPlayers;
    $("roomWait").textContent = !hosting() ? `Only ${hostName()} can start the show. ${here} of ${RULES.maxPlayers} seats taken.` : here < RULES.minPlayers ? "You need at least one more person." : `${here} of ${RULES.maxPlayers} seats taken.`;
    show("lobbyHostBtn", !player(state.host)?.online);
  }
  $("goBtn").onclick = () => send("start");
  $("leaveBtn").onclick = () => {
    $("nameInput").value = me().name;
    if (state.code !== "BOTS") {
      send("leave");
      keepSeat({ name: me().name, look: lookOf(me()) });
    }
    leave();
  };
  $("renameForm").onsubmit = () => {
    const { name, colour, hat } = me(), typed = $("renameInput").value.trim();
    if (typed !== name) send("rename", { name: typed });
    if (newLook.look.colour !== colour || newLook.look.hat !== hat) send("dress", lookOf(newLook.look));
  };
  $("renameCancelBtn").onclick = () => $("renameDialog").close();

  // ---------- Welcome cutscene ----------
  // Seconds after the show starts. The drive and the crash take the first four.
  const BEATS = [4.2, 8.4, 12.8];
  let welcomed = null;
  function welcome() {
    if (welcomed === state.since) return; // already running
    welcomed = state.since;
    $("rollCall").replaceChildren(...state.players.map((p, i) => {
      const li = el("li");
      li.append(cast.portrait(el("canvas"), p, 92, 116), p.name);
      li.style.animationDelay = `${i * 0.16}s`;
      return li;
    }));
    const beats = [...document.querySelectorAll("#welcome .beat")];
    let playing = -1;
    const started = state.since;
    const going = () => scene === "welcome" && state?.since === started;
    $("welcome").classList.remove("gate");
    (function frame() {
      if (!going()) { welcomed = null; return; }
      const t = (now() - started) / 1000;
      const beat = Math.max(0, BEATS.findLastIndex((at) => t >= at));
      if (beat !== playing) {
        playing = beat;
        beats.forEach((b, i) => { b.hidden = i !== beat; });
        if (beat) sound.shot(); else sound.power();
        if (beat === 2) {
          $("welcome").classList.add("gate");
          gate.play({ canvas: $("gateCanvas"), people: state.players, clock: () => (now() - started) / 1000 - BEATS[2], going });
        }
      }
      requestAnimationFrame(frame);
    })();
  }

  // ---------- The twist ----------
  // Seconds after it starts. Between the first two, a helicopter takes everyone to the auction house.
  const LIFT = 3.2;
  const TWISTS = [0, LIFT + extraction.SECONDS, LIFT + extraction.SECONDS + 4];
  let twisted = null;
  function twist() {
    if (twisted === state.since) return; // already running
    twisted = state.since;
    const { power } = state;
    $("twistPower").textContent = !power ? "" : power === "clear" ? "And your surprise: you can clear one person's debt, or your own." : "And your surprise: you can steal the top bid, once. They still pay for it.";
    const beats = [...document.querySelectorAll("#twist .beat")];
    let playing = -1, lifted = calm.matches;
    const started = state.since;
    const going = () => scene === "twist" && state?.since === started;
    const clock = () => (now() - started) / 1000 - LIFT;
    const people = state.players;
    (function frame() {
      if (!going()) { twisted = null; return; }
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
        if (beat < 2) (beat === 1 ? sound.fanfare : sound.shot)();
        else showcase.title({ canvas: $("saleTitle"), people, clock: () => (now() - started) / 1000 - TWISTS[2], going });
      }
      requestAnimationFrame(frame);
    })();
  }

  // ---------- Cutscenes between the games ----------
  $("onwardBtn").onclick = () => send("onward");
  let playingSince = null;
  function interlude() {
    const { phase, since } = state;
    $("interludeTitle").textContent = state.ready ? TITLES[phase].title : phase === "chase" ? "Run!" : "Going up";
    $("interludeText").textContent = phase === "lift" ? "Next stop: the high rollers' floor." : "The roulette ball got loose. Everyone to the slots!";
    if (calm.matches) return;
    titled(state);
  }

  // Seconds after it starts: two titles, then the curtains open on a countdown and the clip
  const REEL = [0, 3.4, 7];
  const video = $("momentVideo");
  let watching = null;
  function loadClip() { // ahead of time, so nobody waits for it
    if (JAVLA_MOMENT.video && !video.src) video.src = JAVLA_MOMENT.video;
  }
  function moment() {
    loadClip();
    show("skipMomentBtn", hosting());
    if (watching === state.since) return;
    const started = watching = state.since;
    const intro = JavlaGame.TIMES.momentIntro / 1000;
    const beats = [...document.querySelectorAll("#moment .beat")];
    let at = -1, count = null, tried = false;
    video.muted = false;
    crew.audience(() => scene === "moment" && state);
    (function frame() {
      if (scene !== "moment" || state?.since !== started) { video.pause(); sound.quiet(false); show("unmuteBtn", false); return; }
      const t = (now() - started) / 1000;
      const beat = Math.max(0, REEL.findLastIndex((s) => t >= s));
      if (beat !== at) {
        at = beat;
        beats.forEach((b, i) => { b.hidden = i !== beat; });
        if (beat < 2) sound.shot(); else sound.quiet(true);
      }
      const left = Math.ceil(intro - t), text = beat === 2 && left > 0 ? String(Math.min(3, left)) : "";
      if (text !== count) { $("countdown").textContent = count = text; if (text) sound.tick(); }
      if (t >= intro && !video.ended) {
        if (Math.abs(video.currentTime - (t - intro)) > 0.7 && t - intro < (video.duration || 0)) video.currentTime = t - intro; // everyone sees the same moment
        if (video.paused && !tried) {
          tried = true;
          video.play().catch(() => { video.muted = true; show("unmuteBtn", true); return video.play(); }).catch(() => {}); // the browser wants a click before it makes sound
        }
      }
      setTimeout(frame, 60);
    })();
  }
  $("unmuteBtn").onclick = () => { video.muted = false; video.play(); show("unmuteBtn", false); };
  $("skipMomentBtn").onclick = () => send("skipMoment");

  // The goodbye: thank-yous, everyone's way home, and the coast road where it all began
  const WORDS = [0, 4.6, 11, 14.4];
  let leaving = null;
  function farewell() {
    show("againBtn", hosting());
    if (leaving === state.since) return;
    const started = leaving = state.since;
    const clock = () => (now() - started) / 1000;
    const going = () => scene === "goodbye" && state?.since === started;
    const beats = [...document.querySelectorAll("#goodbye .beat")];
    const people = state.players, trip = calm.matches ? 0 : goodbye.lasts(people.length);
    let at = -1, off = calm.matches;
    (function frame() {
      if (!going()) { leaving = null; return; }
      const t = clock(), out = t - WORDS[3];
      if (!off && out >= 0) {
        off = true;
        goodbye.play({ people, since: started, clock: () => clock() - WORDS[3], going, done() {} });
      }
      const beat = out >= trip ? 3 : Math.min(2, WORDS.findLastIndex((s) => t >= s));
      document.body.classList.toggle("in-casino", beat < 3);
      if (beat !== at) {
        at = beat;
        beats.forEach((b, i) => { b.hidden = i !== beat; });
        if (beat === 0 || beat === 3) { sound.fanfare(); cash(); }
        if (beat === 0) sound.crowd(5);
      }
      requestAnimationFrame(frame);
    })();
  }

  // ---------- Prize wheel ----------
  let spinning = false;
  let held = 0, grip = null; // the wheel in your hand: how far it is turned, and the drag doing it
  function wheel(before) {
    const { order, turn, spin, open } = state.wheel;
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
    } else if (!open) {
      $("wheelTitle").textContent = "The prize wheel";
      $("wheelNote").textContent = `One spin each. ${mine ? "You go" : `${p.name} goes`} first.`;
    } else {
      $("wheelTitle").textContent = mine ? (spin ? "Come on\u2026" : "Your spin") : spin ? `${p.name} is spinning` : `${p.name} is up`;
      const left = order.length - turn - 1;
      $("wheelNote").textContent = (mine && !spin ? "Swipe the wheel or use the button. " : "") + (left ? `${left} more to spin after ${mine ? "you" : p.name}.` : "Last spin.");
    }
    const cover = hosting() && !p.online;
    if (spin) grip = null;
    else if (!grip) held = 0;
    $("wheelCanvas").classList.toggle("grab", open && !spin && (mine || cover));
    show("spinBtn", open && !spin && (mine || cover));
    $("spinBtn").textContent = mine ? "Spin the wheel" : `Spin for ${p.name}`;
    if (!spinning) (function frame() {
      spinning = scene === "wheel" && !!state?.wheel && wheels.prize($("wheelCanvas"), state.wheel, now(), held);
      if (spinning) requestAnimationFrame(frame);
    })();
    crew.wheel(() => state?.wheel && {
      order: state.wheel.order.map(player), turn: state.wheel.turn, spin: state.wheel.spin, held, clock: now,
      prize: state.wheel.spin && RULES.wheel[state.wheel.spin.slice]
    });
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
  // One table for the whole room: everyone's chips are the colour of their suit.
  const pin = (p) => {
    const dot = el("i", [...p.name][0].toUpperCase(), "pin");
    dot.style.background = cast.COLOURS[p.colour].value;
    if ([0, 6, 8, 9, 12, 14].includes(p.colour)) dot.style.color = "#fff";
    return dot;
  };
  function betClock() {
    const ends = scene === "roulette" && now() >= state?.roulette?.opens && state.roulette.ends;
    if (!ends) { $("betClock").textContent = ""; return; }
    const left = Math.max(0, Math.ceil((ends - now()) / 1000));
    $("betClock").textContent = `${left}s to bet`;
    $("betClock").classList.toggle("hurry", left <= 10);
  }
  setInterval(betClock, 250);
  // While a game's first round is still coming in, its buttons wait
  let entrance;
  function entering(name, opens, redraw) {
    const left = opens - now();
    $(name).classList.toggle("entering", left > 0);
    clearTimeout(entrance);
    if (left > 0) entrance = setTimeout(() => state?.[name] && redraw(state), left + 30);
  }
  let rolling = false;
  function roulette(before) {
    const { round, history, spin, results, locked, bets, opens } = state.roulette;
    entering("roulette", opens, roulette);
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
      note = `${n}${n ? ` ${wheels.colourOf(n)}` : ""}. ${won === undefined ? "You sat this one out." : won > 0 ? `You won ${won}.` : won < 0 ? `You lost ${-won}.` : "You broke even."}`;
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
    crew.bets(before?.roulette, state.roulette);
    crew.roulette(() => state?.roulette && { ...state.roulette, players: state.players, you: state.you, age: sinceOpened("roulette", JavlaGame.TIMES.tableIn) ?? Infinity });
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
    others.forEach((p, i) => { machineOf(p).place = i; machineOf(p).li.style.setProperty("--place", i); });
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
        if (m.still || !m.who) continue;
        const age = calm.matches ? null : sinceOpened("slots", JavlaGame.TIMES.machinesIn);
        const late = m.aloud ? 0 : 0.3 + m.place * 0.09; // one after the other
        m.intro = age !== null && age < 5 ? { lit: Math.max(0, Math.min(1, (age - 1.5 - late) / 0.6)), walk: Math.max(0, Math.min(1, (age - 2.3 - late) / 1.1)) } : null;
        m.still = !wheels.slots(m.canvas, m, now()) && !m.held && !m.intro;
        machinesRun ||= !m.still;
      }
      if (machinesRun) requestAnimationFrame(frame);
    })();
  }
  const redrawMachines = () => { if (scene === "slots" && state?.slots) { seatMachines(state.players.filter((p) => p.id !== state.you)); runMachines(); } };
  addEventListener("resize", redrawMachines);
  document.fonts.load("25px Anton").finally(redrawMachines);

  function slots(before) {
    const { round, stakes, locked, spins, reels, results, closed, opens } = state.slots;
    entering("slots", opens, slots);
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
      m.who = p;
      m.mood = p.online && !closed && !locked.includes(p.id) ? "in" : "out";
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
    const travel = ($("slotCanvas").clientWidth / wheels.SLOT.wide) * (wheels.LEVER.down - wheels.LEVER.up);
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

  // ---------- The auction ----------
  // Bids are anonymous: the lobby server only tells the highest bidder that it's them.
  let selling = false, heard = 0;
  const lot = { prop: "", count: 0, amount: 0, bids: [], says: "", call: 0, saidAt: -9, bidAt: -9, soldAt: Infinity, sold: false, people: [] };
  function call(says, step = 0) { if (lot.says !== says) Object.assign(lot, { says, call: step, saidAt: seconds() }); }
  const seconds = () => performance.now() / 1000;
  const raises = [...RULES.chips, "All in"].map((step) => {
    const b = el("button", undefined, "raise");
    b.type = "button";
    b.append(el("b"), el("small", typeof step === "number" ? `+${step}` : step));
    b.onclick = () => send("bid", { on: $("bidFor").value, amount: +b.dataset.amount });
    $("raises").append(b);
    return { b, step };
  });
  $("bidFor").onchange = () => auction(state);

  function auction(before) {
    const { index, amount, count, mine, paying } = state.award;
    const { name, description, prop, penalty } = state.categories[index];
    const open = state.phase === "auction", presenting = state.phase === "present";
    const same = before?.award?.index === index;
    const have = spendable(me()) + paying; // what is in the top bid can go into a higher one
    const debt = debtOf(me());
    $("lotCount").textContent = `Lot ${index + 1} of ${state.categories.length}`;
    $("lotName").textContent = name;
    $("lotDesc").textContent = description;
    show("lotPenalty", penalty);
    $("lotPenalty").textContent = `Penalty: whoever wins this has to ${penalty} at the award show.`;

    const people = [me(), ...state.players.filter((p) => p !== me())];
    const options = people.map((p) => `${p.id === state.you ? "myself" : p.name}${debtOf(p) ? ` (owes ${debtOf(p)})` : ""}`);
    if ($("bidFor").dataset.options !== options.join("\n")) {
      const chosen = $("bidFor").value;
      $("bidFor").replaceChildren(...people.map((p, i) => { const o = el("option", options[i]); o.value = p.id; return o; }));
      $("bidFor").value = player(chosen) ? chosen : state.you;
      $("bidFor").dataset.options = options.join("\n");
    }
    if (!same) $("bidFor").value = state.you;
    const target = player($("bidFor").value);
    const leading = mine === target.id;
    for (const { b, step } of raises) {
      const total = step === "All in" ? have : amount + step;
      b.dataset.amount = total;
      b.firstChild.textContent = total;
      b.setAttribute("aria-label", `Bid ${total}`);
      b.disabled = !open || leading || total > have || total < amount + RULES.raise || total < debtOf(target);
    }
    const canBid = have >= RULES.raise; // stays in place between lots, so nothing jumps
    show("raises", canBid);
    show("bidForField", canBid && state.players.length > 1);

    $("priceLabel").textContent = open ? (amount ? "Highest bid" : "Bids start at") : amount ? "Sold for" : "No sale";
    $("price").textContent = amount || (open ? RULES.raise : "\u2013");
    const forWhom = mine && mine !== state.you ? ` for ${player(mine)?.name}` : "";
    $("lotNote").textContent = open ? (!amount ? "No bids yet. Who wants it?" : `Somebody in this room has it. Do I hear ${amount + RULES.raise}?`)
      : !amount ? "No takers. This one goes to nobody." : "Sold to somebody in this room. You'll see who at the award show.";
    $("purse").textContent = mine ? (open ? `You're the highest bidder${forWhom}. Nobody else knows.` : `You got it${forWhom}. Keep a straight face.`)
      : !open ? "" : debt ? "You're in debt, so you can't bid. Someone else can win it for you."
      : have < RULES.raise ? "You have nothing left to bid."
      : debtOf(target) ? `${target.name} owes ${debtOf(target)}, so the bid has to cover that too.` : `You have ${have}. Only you can see this.`;
    $("purse").classList.toggle("leading", !!mine);

    const { power } = state;
    show("powerBtn", power);
    $("powerBtn").textContent = power === "steal" ? "Steal the top bid" : "Clear someone's debt";
    $("powerBtn").disabled = power === "steal" ? !amount || !!mine || amount < debt : !state.players.some(debtOf);
    show("closeAuctionBtn", open && hosting());

    $("auction").classList.toggle("presenting", presenting);
    if (presenting) present(index);
    if (!same || presenting) Object.assign(lot, { bidAt: -9, soldAt: Infinity, bids: amount ? [amount] : [], says: "" });
    if (same && count > before.award.count) {
      lot.bidAt = seconds();
      if (amount !== lot.bids[0]) lot.bids.unshift(amount);
      for (const b of [$("price"), ...(mine ? [$("purse")] : [])]) b.animate?.(calm.matches ? [] : [{ transform: "scale(1.35)", color: "#7dffb0" }, { transform: "none" }], { duration: 450, easing: "ease-out" });
      sound.chip();
    }
    if (!open && !presenting && lot.soldAt === Infinity) {
      const live = before?.phase === "auction";
      lot.soldAt = seconds() - (live ? 0 : 9);
      if (live) setTimeout(sound.gavel, 340);
      call(amount ? `Sold for ${amount}!` : "No takers. Moving on!");
      if (live && index + 1 < state.categories.length && !calm.matches) { // the curtains close before the next award
        const since = state.since + JavlaGame.TIMES.sold - showcase.CLOSES * 1000;
        const going = () => scene === "auction" && state?.phase === "sold" && state.award.index === index;
        setTimeout(() => { if (going()) showcase.close({ canvas: $("lotShow"), clock: () => (now() - since) / 1000, going }); }, Math.max(0, since - now()));
      }
    }
    Object.assign(lot, { prop, count, amount, sold: !!amount, people: state.players });
    if (!selling) (function frame() {
      selling = scene === "auction" && !!state?.award;
      if (!selling) return;
      const { ends } = state.award;
      const left = ends && Math.max(0, Math.ceil((ends - now()) / 1000));
      const text = !ends ? (state.award.amount ? "Sold!" : "") : left > 6 ? `${left}s` : left > 3 ? "Going once\u2026" : "Going twice\u2026";
      if ($("clock").textContent !== text) $("clock").textContent = text;
      $("clock").classList.toggle("hurry", !!ends && left <= 6);
      if (left !== heard && left && left <= 6) sound.tick();
      if (ends && state.phase === "auction") {
        const { amount } = state.award, ask = amount + RULES.raise;
        if (left <= 6) call(left > 3 ? "Going once\u2026" : "Going twice\u2026", left > 3 ? 1 : 2);
        else call(amount ? `${amount}! Do I hear ${ask}?` : `Who'll start at ${ask}?`);
      }
      heard = left;
      saleroom.draw($("lotCanvas"), lot, calm.matches ? Math.floor(seconds() * 2) / 2 : seconds());
      requestAnimationFrame(frame);
    })();
  }
  // The award is brought out first, over the whole screen, until the host opens the bidding
  let shown = null;
  function present(index) {
    const { since, players: people, categories } = state;
    if (shown === since) return;
    shown = since;
    const { name, description, penalty, prop } = categories[index];
    showcase.present({
      canvas: $("lotShow"), people, lot: { name, description, penalty, prop, number: index + 1, of: categories.length },
      clock: () => (now() - since) / 1000,
      left: () => (state?.phase === "auction" && state.award.index === index ? (now() - state.since) / 1000 : null),
      going: () => scene === "auction" && state?.award?.index === index && (shown === since)
    });
  }
  $("closeAuctionBtn").onclick = () => send("closeAuction");

  // ---------- The limo to the award show ----------
  let riding = null;
  function ride() {
    const started = state.since;
    if (riding === started || calm.matches) return;
    riding = started;
    const clock = () => (now() - started) / 1000;
    if (clock() > limo.SECONDS - 0.5) return;
    limo.play({
      people: state.players, clock,
      going: () => scene === "limo" && state?.since === started, done: () => casino.enter("gala")
    });
  }

  // ---------- The award show ----------
  function gala() {
    const started = state.since;
    if (welcomedTo === started) return; // already running
    welcomedTo = started;
    premiere.welcome({ canvas: $("galaShow"), get: onStage, clock: () => (now() - started) / 1000, going: () => state?.phase === "gala" && state.since === started });
  }
  let welcomedTo = null, announced = null;
  // Who is there right now, for the scenes that draw them
  function onStage() {
    const { award, categories, players, host } = state;
    return { players, host: player(host), awards: categories.length, winner: (award?.opened && player(categories[award.index].result.id)) || null };
  }
  // The host holds up the envelope, and opens it. Once it has shown the name, the winner gets the stage.
  function announce() {
    const { index, at } = state.award;
    if (announced === at) return;
    announced = at;
    const { name, description, penalty, prop } = state.categories[index];
    premiere.award({
      canvas: $("awardShow"), get: onStage, award: { name, description, penalty, prop, number: index + 1, of: state.categories.length }, clock: () => (now() - at) / 1000,
      opened: () => (state.award.openedAt ? (now() - state.award.openedAt) / 1000 : null), going: () => state?.phase === "reveal" && state.award.at === at
    });
  }
  function reveal() {
    const { index, opened, openedAt, speech } = state.award;
    const { name, result } = state.categories[index];
    const key = `${state.since} ${index} ${opened}`;
    loadClip();
    const mate = result?.partner?.id;
    crew.ceremony(() => state?.phase === "reveal" && {
      players: state.players, host: player(state.host), speech: state.award.speech, prop: state.categories[state.award.index].prop,
      out: state.award.opened && !busy, winner: player(state.categories[state.award.index].result.id) || null,
      partner: player(state.categories[state.award.index].result.partner?.id) || null
    });
    $("catName").textContent = name;
    const last = index + 1 === state.categories.length;
    const left = opened && !calm.matches ? premiere.FILM * 1000 - (now() - openedAt) : 0; // of the envelope's film
    if (!opened || left > 0) announce();
    $("stage").classList.toggle("announcing", !opened || left > 0);
    show("envelopeBtn", hosting());
    $("envelopeBtn").textContent = !opened ? "Open the envelope" : last ? "Show all the winners" : "Next award";
    if (!opened) {
      paint("");
      show("passed", false);
      $("verdict").replaceChildren(el("li", hosting() ? "And the award goes to\u2026" : `And the award goes to\u2026 ${hostName()} has the envelope.`));
      crew.stage(key, false, speech, mate);
      return speechBar();
    }
    const finish = (arriving) => {
      paint(result.winner || "Nobody");
      $("passed").textContent = result.winner ? "Mission passed" : "Mission failed";
      show("passed", true);
      const lines = [!result.winner ? "Nobody made a bid." : result.stolen ? `Stolen! Somebody else paid the ${result.bid}.` : result.gift ? `A secret friend paid ${result.bid} for it.` : `Earned for ${result.bid}.`];
      if (result.debt) lines.push(`That also cleared a debt of ${result.debt}.`);
      $("verdict").replaceChildren(...lines.map((l) => el("li", l)));
      crew.stage(key, arriving, speech, mate);
    };
    if (left <= 0) { finish(false); return speechBar(); }
    $("verdict").replaceChildren();
    setBusy(true);
    setTimeout(() => {
      if (!state || state.phase !== "reveal") return setBusy(false);
      $("stage").classList.remove("announcing");
      if (result.winner) cash();
      finish(true);
      setBusy(false);
      speechBar();
    }, left);
  }
  // The winner has the stage: a line to type, a few moves, and a clock everyone can see
  function speechBar() {
    const { speech, index } = state?.award || {};
    const { result, pair, penalty } = state?.categories[index] || {};
    const winner = scene === "stage" && !busy && speech && player(result.id);
    show("speechNote", !!winner);
    const mine = !!winner && !!speech.ends && [winner.id, result.partner?.id].includes(state.you);
    show("speechForm", mine);
    if (!winner) return;
    show("mooBtn", penalty);
    const picking = mine && pair && !result.partner && winner.id === state.you;
    show("partnerField", picking);
    if (picking) {
      const others = state.players.filter((p) => p !== winner), key = others.map((p) => p.id).join();
      if ($("partnerPick").dataset.key !== key) {
        $("partnerPick").dataset.key = key;
        $("partnerPick").replaceChildren(el("option", "Who carried you?"), ...others.map((p) => { const o = el("option", p.name); o.value = p.id; return o; }));
      }
    }
    const left = speech.ends && Math.max(0, Math.ceil((speech.ends - now()) / 1000));
    const both = result.partner ? `${winner.name} and ${result.partner.name}` : winner.name;
    const owes = penalty && !speech.mooed && left;
    const text = owes ? `Penalty time: ${mine ? "you have" : `${winner.name} has`} to ${penalty}. ${left}s`
      : !left ? `Give it up for ${mine || winner.id === state.you ? "yourself" : both}.` : mine ? `The stage is yours for ${left}s.` : `${both} ${result.partner ? "have" : "has"} the stage. ${left}s`;
    if ($("speechNote").textContent !== text) $("speechNote").textContent = text;
  }
  setInterval(() => { if (scene === "stage" && state?.award) speechBar(); }, 500);
  $("speechForm").onsubmit = (e) => {
    e.preventDefault();
    const line = $("speechInput").value.trim();
    if (line) send("say", { line });
    $("speechInput").value = "";
  };
  for (const b of document.querySelectorAll("[data-move]")) b.onclick = () => send("move", { move: b.dataset.move });
  $("partnerPick").onchange = () => { if (player($("partnerPick").value)) send("partner", { id: $("partnerPick").value }); };
  $("thanksBtn").onclick = () => send("thanks");
  $("envelopeBtn").onclick = () => send(state.award.opened ? "nextAward" : "openEnvelope");

  function finale(before) {
    $("winners").replaceChildren(...state.categories.map((c) => {
      const li = el("li");
      li.append(el("span", c.name), el("b", [c.result.winner || "Nobody", c.result.partner?.name].filter(Boolean).join(" & ")));
      return li;
    }));
    show("goodbyeBtn", hosting());
    crew.finale(() => state?.phase === "finale" && state);
    if (before?.phase === "reveal") { sound.fanfare(); cash(); }
  }
  $("goodbyeBtn").onclick = () => send("goodbye");
  $("againBtn").onclick = () => send("again");

  addEventListener("resize", () => {
    if (!state || busy) return;
    if (scene === "stage") paint(state.award.opened ? state.categories[state.award.index].result.winner || "Nobody" : "");
    else if (["wheel", "roulette", "slots"].includes(scene)) ({ wheel, roulette, slots })[scene](state);
  });

  // Someone who was already in goes straight back to their seat.
  header();
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  if (seat().token) enter(seat().name, true);
  return { catchUp };
})();
