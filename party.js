// The multiplayer show: joining a lobby, then drawing whatever the game says is happening.
const party = (() => {
  const { RULES, debtOf, spendable, bidLimit, sum } = JavlaGame;
  const SEAT = "javla-seat";
  let link = null, state = null, waiting = null, early = 0;
  let chip = RULES.chips[1];

  const now = () => Date.now() + early; // the lobby server's clock
  const signed = (n) => (n < 0 ? "\u2212" : "") + Math.abs(n);
  const change = (n) => (n > 0 ? "+" : "") + signed(n);
  const player = (id) => state.players.find((p) => p.id === id);
  const me = () => player(state.you);
  const hosting = () => state.host === state.you;
  // The host of the night is in every scene but plays no games. They have the buttons too, unless a
  // player stands in for them because they dropped out.
  const presenter = () => player(state.presenter);
  const amHost = () => state.presenter === state.you;
  const contestants = () => state.players.filter((p) => p.id !== state.presenter);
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
  const REJOIN = "javla-rejoin";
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
    renewing(name, joining) { // the page is about to load again, and goes straight back in
      toast("The show was updated. Getting the new version\u2026");
      keepSeat({ ...seat(), name, look: lookOf(joinLook.look) });
      if (joining) try { sessionStorage.setItem(REJOIN, "1"); } catch { /* then they press Join again */ }
    },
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
    keepSeat({ ...seat(), name, look });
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
      broadcast(state.news);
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
      interludes.countdown({ people: contestants(), host: presenter(), clock: () => (now() - go + JavlaGame.TIMES.countdown) / 1000, going: () => counting });
      setTimeout(drive, left);
      return;
    }
    draw(before);
  }
  // The cutscenes that end on a title. The title stays up until the host opens the next game.
  const TITLES = {
    lift: { after: "wheel", game: "roulette", enters: JavlaGame.TIMES.tableIn, title: "Roulette" },
    chase: { after: "roulette", game: "race", enters: JavlaGame.TIMES.paddockIn, title: "The Derby" }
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
  const ONWARD = { welcome: "Bring out the wheel", wheel: "To the roulette table", lift: "Open the table", chase: "Open the betting", roulette: "To the races", race: "Continue the show", sold: "Call the limo", twist: "Start the auction", present: "Open the bidding", gala: "Bring out the envelopes" };
  function draw(before) {
    go(SCENE_OF[state.phase] || state.phase);
    header();
    scores();
    for (const b of document.querySelectorAll(".take-host")) b.hidden = !!player(state.host)?.online;
    for (const b of document.querySelectorAll(".restart")) b.hidden = !hosting();
    ({ lobby, welcome, wheel, roulette, race, twist, present: auction, auction, sold: auction, limo: ride, gala, reveal, finale, lift: interlude, chase: interlude, moment, goodbye: farewell })[state.phase](before);
    show("onward", state.ready);
    if (!state.ready) return;
    const atGate = state.phase === "welcome";
    $("onward").classList.toggle("gate", atGate);
    show("onwardBtn", hosting());
    $("onwardBtn").textContent = state.phase === "wheel" && !state.wheel.open ? "Start the spins" : ONWARD[state.phase];
    $("onwardWait").textContent = hosting() ? "" : `Waiting for ${hostName()} to move the show on.`;
  }
  function header() {
    $("progress").textContent = !state ? "" : `${state.players.filter((p) => p.online).length} here`;
  }

  // ---------- Points and power-ups ----------
  // Someone used their surprise: it goes up over the middle of everyone's screen for a few seconds
  function broadcast({ power, by, on }) {
    const user = player(by), target = player(on), thief = power === "steal", alone = user === target || !target;
    banner({
      title: thief ? "Stolen!" : "Debt wiped!", kind: thief ? "thief" : "",
      text: thief ? "Somebody used their surprise and stole this award."
        : !user || !target ? "Somebody used their surprise and cleared a debt."
        : alone ? `${user.name} used their surprise and cleared their own debt.` : `${user.name} used their surprise and cleared ${target.name}'s debt.`,
      paint(g, w, h, t) {
        const tall = Math.min(h * 0.76, w * (thief || alone ? 1.05 : 0.85));
        if (!thief) {
          for (const [i, p] of (alone ? [user] : [user, target]).entries()) if (p) cast.draw(g, w * (alone ? 0.5 : 0.3 + i * 0.4), h * 0.98, tall, p, { cheer: Math.min(1, Math.max(0, (t - 0.5 - i * 0.25) * 3)) * (0.85 + 0.15 * Math.sin(t * 5 + i)), bob: 0.03 * Math.abs(Math.sin(t * 4 + i)) }, t + i);
          return;
        }
        // nobody gets to know who: only a shadow, off with the bid
        const x = w * (0.2 + 0.3 * (1 - (1 - Math.min(1, t / 1.1)) ** 3));
        const hands = cast.draw(g, x, h * 0.98, tall, { colour: 0, hat: 0 }, { bob: 0.03 * Math.abs(Math.sin(t * 5)), r: [0.3, 0.12], l: [-0.2, 0.5] }, t);
        g.globalCompositeOperation = "source-atop";
        g.fillStyle = "#12061b";
        g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = "source-over";
        g.font = `${tall * 0.3}px Anton, Impact, sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = "#ffcb72";
        g.fillText("?", x, h * 0.98 - tall * 0.34);
        bidCard(g, hands.r[0], hands.r[1] - tall * 0.1, tall * 0.3, "BID");
      }
    });
  }
  // A banner over the middle of the screen for a few seconds. paint draws its picture, tick may change its words
  let notice = 0;
  function banner({ title, text = "", kind = "", shown = 5.2, paint, tick }) {
    const id = ++notice, from = performance.now(), box = $("announce"), words = $("announceText"), phase = state.phase, index = state.award?.index;
    $("announceTitle").textContent = title;
    words.textContent = text;
    words.className = "";
    box.className = `announce ${kind}`;
    show("announce", false);
    void box.offsetWidth; // so that a second one right after also slides in
    show("announce", true);
    (function frame() {
      const t = (performance.now() - from) / 1000;
      if (id !== notice) return;
      if (t > shown || !state || (tick && (state.phase !== phase || state.award?.index !== index))) return show("announce", false);
      box.classList.toggle("leaving", t > shown - 0.5);
      tick?.(t, words);
      const { g, w, h } = cast.open($("announcePic"));
      paint(g, w, h, t);
      requestAnimationFrame(frame);
    })();
  }
  function bidCard(g, x, y, size, text) {
    g.save();
    g.translate(x, y);
    g.rotate(0.15);
    g.fillStyle = "#fff0dc";
    g.strokeStyle = "#ff4f93";
    g.lineWidth = size * 0.07;
    g.beginPath(); g.roundRect(-size * 0.6, -size * 0.36, size * 1.2, size * 0.72, size * 0.08); g.fill(); g.stroke();
    g.font = `${size * 0.5}px Anton, Impact, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#1d0b2e";
    g.fillText(text, 0, size * 0.03);
    g.restore();
  }
  function scores() {
    const { phase } = state;
    show("scores", ["wheel", "roulette", "race"].includes(phase));
    const status = (p) => {
      if (!p.online) return "offline";
      if (phase === "wheel" && state.wheel.order[state.wheel.turn] === p.id) return state.wheel.open ? "spinning" : "goes first";
      if (phase === "roulette") {
        const { results, locked, stakes } = state.roulette;
        if (results) return p.id in results ? change(results[p.id]) : "sat out";
        if (locked.includes(p.id)) return stakes[p.id] ? `bet ${stakes[p.id]}` : "sat out";
        return "betting";
      }
      if (phase === "race") {
        const { results, locked, bets, run } = state.race, bet = bets[p.id];
        if (results) return p.id in results ? change(results[p.id]) : "sat out";
        if (bet?.amount) return `${bet.amount} on ${bet.horse + 1}`;
        return run || locked.includes(p.id) ? "sat out" : "choosing";
      }
      return "";
    };
    $("tally").replaceChildren(...contestants().sort((a, b) => b.points - a.points).map((p) => {
      const li = el("li", undefined, [p.id === state.you && "me", !p.online && "away", debtOf(p) && "owes"].filter(Boolean).join(" "));
      const name = el("span", p.name, "who");
      if (["roulette", "race"].includes(phase)) name.prepend(pin(p), " ");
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
    $("debtors").replaceChildren(...contestants().filter(debtOf).map((p) => {
      const li = el("li", mark(p));
      const b = el("button", `Clear ${debtOf(p)}`, "small");
      b.onclick = () => send("clearDebt", { id: p.id });
      li.append(b);
      return li;
    }));
    $("debtDialog").showModal();
  };

  // ---------- Lobby ----------
  const coloursTaken = () => (amHost() ? [] : contestants().filter((p) => p.id !== state.you).map((p) => p.colour));
  function lobby() {
    show("startBtn", false);
    show("joinForm", false);
    show("room", true);
    $("roomPlayers").replaceChildren(...[presenter(), ...contestants()].map((p) => {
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
      if (p.id === state.presenter) li.append(el("span", "tonight's host", "tag"));
      else if (hosting()) {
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
    const here = contestants().filter((p) => p.online).length, seats = `${here} of ${RULES.maxPlayers} players here.`;
    $("goBtn").disabled = !hosting() || here < RULES.minPlayers;
    $("roomWait").textContent = !hosting() ? `Only ${hostName()} can start the show. ${seats}`
      : `You're hosting, so you run the show and don't play. ${here < RULES.minPlayers ? `You need at least ${RULES.minPlayers} players. ` : ""}${seats}`;
    show("lobbyHostBtn", !player(state.host)?.online);
  }
  $("goBtn").onclick = () => send("start");
  $("leaveBtn").onclick = () => {
    $("nameInput").value = me().name;
    send("leave");
    keepSeat({ name: me().name, look: lookOf(me()) });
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
    $("rollHost").replaceChildren(cast.portrait(el("canvas"), presenter(), 92, 116), el("span", "Your host"), presenter().name);
    $("rollCall").replaceChildren(...contestants().map((p, i) => {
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
          gate.play({ canvas: $("gateCanvas"), people: contestants(), host: presenter(), clock: () => (now() - started) / 1000 - BEATS[2], going });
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
    $("twistPower").textContent = !power ? "" : power === "clear" ? "And your surprise: you can clear one person's debt, or your own." : "And your surprise: you can steal one award from whoever has the top bid. They still pay for it.";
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
        else showcase.title({ canvas: $("saleTitle"), people: contestants(), host: presenter(), clock: () => (now() - started) / 1000 - TWISTS[2], going });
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
    $("interludeText").textContent = phase === "lift" ? "Next stop: the high rollers' floor." : "The roulette ball got loose. Everyone to the races!";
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
    const beats = [...document.querySelectorAll("#goodbye .beat")]; // the host sees everyone off and leaves last
    const people = [...contestants(), presenter()], trip = calm.matches ? 0 : goodbye.lasts(people.length);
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
      host: presenter(), order: state.wheel.order.map(player), turn: state.wheel.turn, spin: state.wheel.spin, held, clock: now,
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
    const b = el("button", value, value < 1000 ? "chip" : "chip long");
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
    for (const [name, clock] of [["roulette", $("betClock")], ["race", $("raceClock")]]) {
      const ends = scene === name && now() >= state?.[name]?.opens && state[name].ends;
      const left = ends ? Math.max(0, Math.ceil((ends - now()) / 1000)) : 0;
      clock.textContent = ends ? `${left}s to bet` : "";
      clock.classList.toggle("hurry", !!ends && left <= 10);
    }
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
  // What the host reads out: who still has to bet, and how a round went
  function betsIn(locked) {
    const here = contestants().filter((p) => p.online), left = here.filter((p) => !locked.includes(p.id));
    return `${here.length - left.length} of ${here.length} locked in.${left.length && left.length < 4 ? ` Waiting for ${left.map((p) => p.name).join(", ")}.` : ""}`;
  }
  function tableTalk(results) {
    const winners = contestants().filter((p) => results[p.id] > 0), [best] = [...winners].sort((a, b) => results[b.id] - results[a.id]);
    return !best ? "Nobody won anything." : winners.length === 1 ? `${best.name} won ${results[best.id]}.` : `${winners.length} winners. ${best.name} won the most, ${results[best.id]}.`;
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
    const open = !spin && !isLocked && !amHost();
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
      note = `${n}${n ? ` ${wheels.colourOf(n)}` : ""}. ${amHost() ? tableTalk(results) : won === undefined ? "You sat this one out." : won > 0 ? `You won ${won}.` : won < 0 ? `You lost ${-won}.` : "You broke even."}`;
      if (before?.roulette?.spin && !before.roulette.spin.landed && won) (won > 0 ? sound.win : sound.lose)();
    } else if (spin) note = "No more bets.";
    else if (amHost()) note = betsIn(locked);
    else if (isLocked) {
      const left = contestants().filter((p) => p.online && !locked.includes(p.id));
      note = `Waiting for ${left.length === 1 ? left[0].name : `${left.length} people`}.`;
    } else note = stake > spendable(me()) ? `You've bet ${stake}. Lose and you'll be in debt.` : room < RULES.chips[0] && !stake ? `You're too deep in debt to bet.` : `You can bet up to ${Math.max(0, room)} more.`;
    $("roundNote").textContent = note;
    show("lockBtn", open);
    $("lockBtn").textContent = stake ? `Lock in ${stake}` : "Sit this one out";
    show("clearBtn", open && stake);
    show("chips", !amHost());
    show("closeBetsBtn", hosting() && !spin && (isLocked || amHost()));
    if (!rolling) (function frame() {
      const r = scene === "roulette" && state?.roulette;
      rolling = !!r && wheels.roulette($("rouletteCanvas"), r.spin, r.history.at(-1) ?? null, now());
      if (rolling) requestAnimationFrame(frame);
    })();
    crew.bets(before?.roulette, state.roulette);
    crew.roulette(() => state?.roulette && { ...state.roulette, players: contestants(), host: presenter(), you: state.you, age: sinceOpened("roulette", JavlaGame.TIMES.tableIn) ?? Infinity });
  }
  $("lockBtn").onclick = () => send("lock");
  $("clearBtn").onclick = () => send("clearBets");
  $("closeBetsBtn").onclick = () => send("closeBets");

  // ---------- Horse racing ----------
  // One race for the whole room. Everyone backs one horse, and the page shows who is on what.
  const runners = horses.FIELD.map(({ name, silk }, i) => {
    const b = el("button", undefined, "runner"), head = el("canvas");
    b.type = "button";
    b.style.setProperty("--silk", silk);
    head.width = head.height = 128;
    head.setAttribute("aria-hidden", "true");
    horses.face(head.getContext("2d"), 64, 64, 118, i, 0);
    const odds = el("b", undefined, "odds"), stake = el("span", undefined, "stake"), pins = el("span", undefined, "pins");
    b.append(el("i", i + 1, "cloth-number"), head, el("span", name, "horse"), odds, pins, stake);
    b.onclick = () => { send("back", { horse: i }); sound.tick(); };
    $("runners").append(b);
    return { b, odds, stake, pins, name };
  });
  for (const value of RULES.chips) {
    const b = el("button", `+${value}`, value < 1000 ? "chip" : "chip long");
    b.type = "button";
    b.setAttribute("aria-label", `Bet ${value} more`);
    b.onclick = () => { send("back", { horse: state.race.bets[state.you].horse, amount: value }); sound.chip(); };
    $("raceChips").append(b);
  }
  const onCourse = () => state?.race && { ...state.race, players: contestants(), host: presenter(), you: state.you, races: RULES.races, age: sinceOpened("race", JavlaGame.TIMES.paddockIn) ?? Infinity };
  let parading = false, filmed = null;
  function watch({ at }) { // the race itself, over the whole screen
    if (filmed === at) return;
    filmed = at;
    let last = onCourse(); // the next race may open just before the picture has faded
    derby.race({
      canvas: $("raceShow"), clock: () => (now() - at) / 1000,
      get: () => (state?.race?.run?.at === at ? (last = onCourse()) : last),
      going: () => scene === "race" && !!state?.race && filmed === at && now() - at < JavlaGame.TIMES.raceRun + JavlaGame.TIMES.raceRest
    });
  }
  function race() {
    const { round, opens, odds, bets, locked, winners, run, results } = state.race, you = state.you;
    entering("race", opens, race);
    betClock();
    const mine = bets[you], stake = mine?.amount || 0, limit = JavlaGame.raceLimit(me());
    const isLocked = locked.includes(you), open = !run && !isLocked && !amHost();
    $("raceTitle").textContent = RULES.races > 1 ? `Race ${round} of ${RULES.races}` : "The big race";
    $("pastWinners").replaceChildren(...winners.map((i) => { const li = el("li", `${i + 1} ${runners[i].name}`); li.style.setProperty("--silk", horses.FIELD[i].silk); return li; }));
    runners.forEach(({ b, odds: price, stake: mark, pins, name }, i) => {
      const backers = state.players.filter((p) => p.id !== you && bets[p.id]?.horse === i), most = backers.length > 5 ? 4 : 5;
      price.textContent = `${odds[i]} to 1`;
      b.disabled = !open;
      b.setAttribute("aria-pressed", mine?.horse === i);
      b.setAttribute("aria-label", `${name}, number ${i + 1}, ${odds[i]} to 1`);
      b.classList.toggle("hit", !!run?.landed && run.order[0] === i);
      b.title = backers.map((p) => `${p.name}: ${bets[p.id].amount || "picking"}`).join(", ");
      mark.textContent = mine?.horse === i && stake ? stake : "";
      pins.replaceChildren(...backers.slice(0, most).map(pin), ...(backers.length > most ? [el("i", `+${backers.length - most}`, "pin more")] : []));
    });
    [...$("raceChips").children].forEach((b, i) => { b.disabled = !open || !mine || stake + RULES.chips[i] > limit; });
    const left = contestants().filter((p) => p.online && !locked.includes(p.id));
    const won = results?.[you], on = mine && runners[mine.horse].name;
    $("raceNote").textContent = run?.landed ? `${runners[run.order[0]].name} won. ${amHost() ? tableTalk(results) : won === undefined ? "You sat this one out." : won > 0 ? `You won ${won}.` : `You lost ${-won}.`}`
      : run ? "And they're off!"
      : amHost() ? betsIn(locked)
      : isLocked ? `${stake ? `${stake} on ${on}. ` : "You're sitting this one out. "}Waiting for ${left.length === 1 ? left[0].name : `${left.length} people`}.`
      : limit < RULES.chips[0] ? "You're too deep in debt to bet. Enjoy the race."
      : !mine ? "Pick a horse."
      : !stake ? `Now put chips on ${on}. You can bet up to ${limit}.`
      : `If ${on} wins, you get ${stake * odds[mine.horse]}.${stake > spendable(me()) ? ` Lose and you'll be ${debtOf(me()) ? "deeper " : ""}in debt.` : ""}`;
    show("raceLockBtn", open);
    $("raceLockBtn").textContent = stake ? `Lock in ${stake}` : "Sit this one out";
    show("raceClearBtn", open && stake);
    show("raceChips", !amHost());
    show("raceGoBtn", hosting() && (isLocked || amHost()) && !run);
    if (run && now() - run.at < JavlaGame.TIMES.raceRun + JavlaGame.TIMES.raceRest - 400) watch(run);
    if (!parading) (function frame() {
      parading = scene === "race" && !!state?.race;
      if (!parading) return;
      if ($("raceShow").hidden || !state.race.run) derby.paddock($("paddock"), onCourse(), now()); // nobody sees it behind the race
      requestAnimationFrame(frame);
    })();
  }
  $("raceLockBtn").onclick = () => send("lock");
  $("raceClearBtn").onclick = () => send("clearBets");
  $("raceGoBtn").onclick = () => send("closeBets");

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
    const have = bidLimit(me(), paying), own = Math.max(0, me().points + paying); // the most you can bid, and how much of it is yours
    $("lotCount").textContent = `Lot ${index + 1} of ${state.categories.length}`;
    $("lotName").textContent = name;
    $("lotDesc").textContent = description;
    show("lotPenalty", penalty);
    $("lotPenalty").textContent = `Penalty: whoever wins this has to ${penalty} at the award show.`;

    const people = [me(), ...contestants().filter((p) => p !== me())];
    const options = people.map((p) => `${p.id === state.you ? "myself" : p.name}${debtOf(p) ? " (in debt)" : ""}`);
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
      b.disabled = !open || leading || total > have || total < amount + RULES.raise;
    }
    const canBid = have >= RULES.raise && !amHost(); // stays in place between lots, so nothing jumps
    show("raises", canBid);
    show("bidForField", canBid && contestants().length > 1);

    $("priceLabel").textContent = open ? (amount ? "Highest bid" : "Bids start at") : amount ? "Sold for" : "No sale";
    $("price").textContent = amount || (open ? RULES.raise : "\u2013");
    const forWhom = mine && mine !== state.you ? ` for ${player(mine)?.name}` : "";
    $("lotNote").textContent = open ? (!amount ? "No bids yet. Who wants it?" : `Somebody in this room has it. Do I hear ${amount + RULES.raise}?`)
      : !amount ? "No takers. This one goes to nobody." : "Sold to somebody in this room. You'll see who at the award show.";
    $("purse").textContent = amHost() ? (open ? "You're the auctioneer. Who leads is a secret, even to you." : "") : mine ? (open ? `You're the highest bidder${forWhom}. Nobody else knows.` : `You got it${forWhom}. Keep a straight face.`)
      : !open ? "" : target !== me() ? `For ${target.name}. You only pay your bid${debtOf(target) ? ", not their debt. They still get a punishment" : ""}.`
      : debtOf(me()) ? `You're in debt, but you can still bid up to ${have}. Win, and a punishment is waiting.`
      : own < have ? `You can bid up to ${have}, more than you have. Win an award in debt and you get a punishment.` : "Only you can see your money.";
    $("purse").classList.toggle("leading", !!mine);

    // Your own money, for your eyes only. What is in your top bid is counted apart
    show("wallet", !amHost());
    $("walletSum").textContent = signed(me().points);
    $("walletSum").classList.toggle("owes", !!debtOf(me()));
    $("walletNote").textContent = paying && open ? `${paying} more in your bid` : debtOf(me()) ? "You're in debt" : "";

    const { power } = state;
    show("powerBtn", power);
    $("powerBtn").textContent = power === "steal" ? "Steal this award" : "Clear someone's debt";
    $("powerBtn").disabled = power === "steal" ? !amount || !!mine : !contestants().some(debtOf);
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
    Object.assign(lot, { prop, count, amount, sold: !!amount, people: contestants(), host: presenter() });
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
    const { since, categories } = state, people = contestants();
    if (shown === since) return;
    shown = since;
    const { name, description, penalty, prop } = categories[index];
    showcase.present({
      canvas: $("lotShow"), people, host: presenter(), lot: { name, description, penalty, prop, number: index + 1, of: categories.length },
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
    const { award, categories, players } = state;
    return { players, host: presenter(), awards: categories.length, winner: (award?.opened && player(categories[award.index].result.id)) || null };
  }
  // The host holds up the envelope, and opens it. Once it has shown the name, the winner gets the stage.
  function announce() {
    const { index, at } = state.award;
    if (announced === at) return;
    announced = at;
    const { name, description, penalty, prop } = state.categories[index];
    premiere.award({
      canvas: $("awardShow"), get: onStage, award: { name, description, penalty, prop, number: index + 1, of: state.categories.length }, clock: () => (now() - at) / 1000,
      opened: () => (state?.award?.openedAt ? (now() - state.award.openedAt) / 1000 : null), going: () => state?.phase === "reveal" && state.award.at === at
    });
  }
  function reveal() {
    const { index, opened, openedAt, speech } = state.award;
    const { name, result } = state.categories[index];
    const key = `${state.since} ${index} ${opened}`;
    loadClip();
    const mate = result?.partner?.id;
    crew.ceremony(() => state?.phase === "reveal" && {
      players: state.players, host: presenter(), speech: state.award.speech, prop: state.categories[state.award.index].prop, punishment: state.categories[state.award.index].result?.punishment,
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
      if (result.punishment) lines.push(`${result.winner} is ${result.debt} in debt. That means a punishment.`);
      $("verdict").replaceChildren(...lines.map((l) => el("li", l)));
      crew.stage(key, arriving, speech, mate);
      if (!result.punishment) return;
      if (!arriving) sentenced = key;
      else setTimeout(() => { if (state?.phase === "reveal" && state.award.index === index) sentence(key, result); }, 3400); // once they have their trophy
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
  // The winner is in debt: the punishments fly past, and one of them stays
  let sentenced = "";
  function sentence(key, { id, winner, debt, punishment }) {
    const all = JAVLA_PUNISHMENTS.map((p) => p.do).filter((x) => x !== punishment.do), ROLL = 3.4, FLIPS = 17, start = Math.floor(debt + winner.length) % all.length;
    let shown = -1;
    banner({
      title: "In debt!", shown: ROLL + 5, kind: "thief",
      tick(t, text) {
        const at = Math.min(FLIPS, Math.floor(FLIPS * (1 - (1 - Math.min(1, t / ROLL)) ** 2.2) + 0.02)); // slower and slower
        if (at === shown) return;
        shown = at;
        text.textContent = `${winner} has to ${at === FLIPS ? punishment.do : all[(start + at) % all.length]}${at === FLIPS ? "!" : "\u2026"}`;
        text.classList.toggle("rolling", at !== FLIPS);
        if (at !== FLIPS) return sound.tick();
        sound.gavel();
        sentenced = key;
        speechBar();
      },
      paint(g, w, h, t) {
        const p = player(id), tall = Math.min(h * 0.8, w * 1.05), x = w * 0.45;
        if (!p) return;
        const hands = cast.draw(g, x, h * 0.98, tall, p, { sad: true, l: [-0.08, 0.1], r: [0.3, 0.2 + 0.015 * Math.sin(t * 3)], bob: 0.01 * Math.sin(t * 2) }, t);
        bidCard(g, hands.r[0], hands.r[1] - tall * 0.08, tall * 0.34, `\u2212${debt}`);
      }
    });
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
    const { punishment } = result, told = punishment && sentenced === `${state.since} ${index} true`;
    show("punishBtn", told && winner.id === state.you);
    const picking = mine && pair && !result.partner && winner.id === state.you;
    show("partnerField", picking);
    if (picking) {
      const others = contestants().filter((p) => p !== winner), key = others.map((p) => p.id).join();
      if ($("partnerPick").dataset.key !== key) {
        $("partnerPick").dataset.key = key;
        $("partnerPick").replaceChildren(el("option", "Who carried you?"), ...others.map((p) => { const o = el("option", p.name); o.value = p.id; return o; }));
      }
    }
    const left = speech.ends && Math.max(0, Math.ceil((speech.ends - now()) / 1000));
    const both = result.partner ? `${winner.name} and ${result.partner.name}` : winner.name;
    const owes = penalty && !speech.mooed && left;
    const text = owes ? `Penalty time: ${mine ? "you have" : `${winner.name} has`} to ${penalty}. ${left}s`
      : told && !speech.punished && left ? `Punishment for the debt: ${mine && winner.id === state.you ? "you have" : `${winner.name} has`} to ${winner.id === state.you ? punishment.do.replace(/\btheir own\b|\btheir\b/g, "your").replace("they bet", "you bet") : punishment.do}. ${left}s`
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
    crew.finale(() => state?.phase === "finale" && { players: contestants(), host: presenter(), categories: state.categories });
    if (before?.phase === "reveal") { sound.fanfare(); cash(); }
  }
  $("goodbyeBtn").onclick = () => send("goodbye");
  $("againBtn").onclick = () => send("again");

  addEventListener("resize", () => {
    if (!state || busy) return;
    if (scene === "stage") paint(state.award.opened ? state.categories[state.award.index].result.winner || "Nobody" : "");
    else if (["wheel", "roulette", "race"].includes(scene)) ({ wheel, roulette, race })[scene](state);
  });

  // Someone who was already in goes straight back to their seat.
  header();
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  let rejoin = false;
  try { rejoin = !!sessionStorage.getItem(REJOIN); sessionStorage.removeItem(REJOIN); } catch { /* not this time */ }
  if (seat().token) enter(seat().name, !rejoin);
  else if (rejoin && seat().name) enter(seat().name);
  return { catchUp };
})();
