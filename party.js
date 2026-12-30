// The multiplayer show: joining a lobby, then drawing whatever the game says is happening.
const party = (() => {
  const { RULES, debtOf, spendable, sum } = JavlaGame;
  const SEAT = "javla-seat";
  let link = null, state = null, waiting = null, early = 0;
  let chip = RULES.chips[1];
  let ballot = {}, ballotFor = null;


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
      toast(power === "clear" ? `${by} cleared ${whose} debt.` : `${by} stole ${on}'s votes for this award!`);
      sound.power();
    }
    if (before?.phase === "lobby" && state.phase === "welcome") {
      if (calm.matches) return draw(before);
      const arrive = () => { draw(before); setBusy(false); };
      return driftTo(() => casino.crash(arrive), true);
    }
    if (before?.phase === "board" && state.phase === "vote" && scene === "board") return driveTo(state.award.index, before);
    draw(before);
  }
  // Everyone sees the chosen target get shot before the car takes them to the vote.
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

  const SCENE_OF = { lobby: "opening", count: "vote", reveal: "stage" };
  function draw(before) {
    go(SCENE_OF[state.phase] || state.phase);
    header();
    scores();
    ({ lobby, welcome, wheel, roulette, board, vote, count: vote, reveal, finale })[state.phase](before);
  }
  function header() {
    $("progress").textContent = !state ? "" : state.code === "BOTS" ? "Practice with bots" : `${state.players.filter((p) => p.online).length} here`;
  }

  // ---------- Points and power-ups ----------
  function scores() {
    const { phase } = state;
    show("scores", !["lobby", "welcome", "finale"].includes(phase));
    const status = (p) => {
      if (!p.online) return "offline";
      if (phase === "wheel" && state.wheel.order[state.wheel.turn] === p.id) return "spinning";
      if (phase === "roulette") {
        const { results, locked, stakes } = state.roulette;
        if (results) return p.id in results ? change(results[p.id]) : "sat out";
        if (locked.includes(p.id)) return stakes[p.id] ? `bet ${stakes[p.id]}` : "sat out";
        return "betting";
      }
      if (phase === "vote") return state.award.voted.includes(p.id) ? "voted" : "voting";
      return "";
    };
    $("tally").replaceChildren(...[...state.players].sort((a, b) => b.points - a.points).map((p) => {
      const li = el("li", undefined, [p.id === state.you && "me", !p.online && "away", debtOf(p) && "owes"].filter(Boolean).join(" "));
      const name = el("span", p.name, "who");
      if (p.mystery) { const badge = el("b", "?", "badge"); badge.title = "Holds a mystery power-up"; name.append(" ", badge); }
      li.append(name, el("span", status(p), "doing"), el("b", signed(p.points), "points"));
      return li;
    }));
    const { power } = state;
    show("powerCard", !!power);
    if (power) {
      const debtors = state.players.some(debtOf);
      const moment = !(state.wheel?.spin || state.roulette?.spin) && phase !== "reveal";
      $("powerName").textContent = power === "clear" ? "Clear debt." : "Steal votes.";
      $("powerText").textContent = power === "clear" ? "Wipe out one person's debt, or your own." : "Take someone's votes for one award, after the count.";
      show("powerBtn", power === "clear");
      $("powerBtn").disabled = !debtors || !moment;
    }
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
    const beats = [...document.querySelectorAll(".beat")];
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

  // ---------- Prize wheel ----------
  let spinning = false;
  function wheel(before) {
    const { order, turn, spin } = state.wheel;
    const p = player(order[turn]);
    const mine = p.id === state.you;
    const prize = spin && RULES.wheel[spin.slice];
    if (spin?.landed) {
      $("wheelTitle").textContent = `${p.name}: ${prize === "?" ? "mystery" : change(prize)}`;
      $("wheelNote").textContent = prize !== "?" ? "" : mine ? (state.power === "clear" ? "You got Clear debt. Keep it quiet." : "You got Steal votes. Keep it quiet.") : `Only ${p.name} knows what it is.`;
      if (before?.wheel?.spin && !before.wheel.spin.landed) (prize === "?" ? sound.power : prize > 0 ? sound.win : sound.lose)();
    } else {
      $("wheelTitle").textContent = mine ? (spin ? "Come on\u2026" : "Your spin") : spin ? `${p.name} is spinning` : `${p.name} is up`;
      const left = order.length - turn - 1;
      $("wheelNote").textContent = left ? `${left} more to spin after ${mine ? "you" : p.name}.` : "Last spin.";
    }
    const cover = hosting() && !p.online;
    show("spinBtn", !spin && (mine || cover));
    $("spinBtn").textContent = mine ? "Spin the wheel" : `Spin for ${p.name}`;
    if (!spinning) (function frame() {
      spinning = scene === "wheel" && !!state?.wheel && wheels.prize($("wheelCanvas"), state.wheel, now());
      if (spinning) requestAnimationFrame(frame);
    })();
  }
  $("spinBtn").onclick = () => send("spin");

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
  let rolling = false;
  function roulette(before) {
    const { round, history, spin, results, locked, mine } = state.roulette;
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
      b.querySelector(".stake")?.remove();
      if (amount) b.append(el("span", amount, "stake"));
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

  // ---------- Board ----------
  const columns = () => (innerWidth < 720 ? 2 : Math.min(5, state.categories.length));
  function board() {
    const left = state.categories.filter((c) => !c.result).length;
    $("boardTitle").textContent = hosting() ? "Shoot an award to open the vote" : `${hostName()} is picking the next award`;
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

  // ---------- Voting and the count ----------
  function vote() {
    const { index, voted, totals } = state.award;
    const { name, description } = state.categories[index];
    if (ballotFor !== index) { ballotFor = index; ballot = {}; $("ballot").replaceChildren(); }
    $("voteName").textContent = name;
    $("voteDesc").textContent = description;
    show("voteDesc", description);
    const counting = state.phase === "count";
    const cast = voted.includes(state.you);
    show("castBtn", !counting && !cast);
    show("closeVoteBtn", !counting && hosting() && cast);
    show("decideBtn", counting && hosting());
    if (counting) return count(totals);
    if (cast) {
      const left = state.players.filter((p) => p.online && !voted.includes(p.id));
      $("voteNote").textContent = `Your votes are in. Waiting for ${left.length === 1 ? left[0].name : `${left.length} people`}.`;
      $("ballot").replaceChildren();
      return;
    }
    if (!spendable(me())) $("ballot").replaceChildren();
    else if ($("ballot").children.length !== state.players.length || $("ballot").dataset.kind !== "vote") {
      $("ballot").dataset.kind = "vote";
      $("ballot").replaceChildren(...state.players.map((p) => {
        const li = el("li");
        const input = el("input");
        Object.assign(input, { type: "number", min: 0, step: 1, value: ballot[p.id] || 0, inputMode: "numeric" });
        input.setAttribute("aria-label", `Points for ${p.name}`);
        const set = (n) => {
          const others = sum(ballot) - (ballot[p.id] || 0);
          ballot[p.id] = Math.max(0, Math.min(Math.floor(n) || 0, spendable(me()) - others));
          tallyBallot();
        };
        input.oninput = () => { set(+input.value); if (input.value !== "" && +input.value !== ballot[p.id]) input.value = ballot[p.id]; };
        input.onblur = () => { input.value = ballot[p.id] || 0; };
        const step = (by, label) => {
          const b = el("button", by < 0 ? "\u2212" : "+", "step");
          b.type = "button";
          b.setAttribute("aria-label", label);
          b.onclick = () => { set((ballot[p.id] || 0) + by); input.value = ballot[p.id]; sound.chip(); };
          return b;
        };
        const who = el("span", mark(p), "who");
        if (debtOf(p)) who.append(el("small", `owes ${debtOf(p)}`));
        li.append(who, step(-5, `5 fewer for ${p.name}`), input, step(5, `5 more for ${p.name}`));
        return li;
      }));
    }
    tallyBallot();
  }
  function tallyBallot() {
    const spent = sum(ballot), have = spendable(me());
    $("voteNote").textContent = have ? `${have - spent} points left. Whatever you spend is gone for good.` : debtOf(me()) ? "You're in debt, so you have no points to vote with." : "You have no points to vote with.";
    $("castBtn").textContent = spent ? `Vote with ${spent}` : "Skip this vote";
  }
  $("castBtn").onclick = () => send("vote", { votes: ballot });
  $("closeVoteBtn").onclick = () => send("closeVote");
  $("decideBtn").onclick = () => send("decide");

  function count(totals) {
    const ranked = state.players.filter((p) => totals[p.id] > 0).sort((a, b) => totals[b.id] - totals[a.id]);
    const top = ranked.length ? totals[ranked[0].id] : 0;
    $("voteNote").textContent = !top ? "Nobody spent a single point." : hosting() ? "Give people a moment to use a power-up." : `The votes are in. ${hostName()} reveals the winner.`;
    $("ballot").dataset.kind = "count";
    $("ballot").replaceChildren(...ranked.map((p) => {
      const li = el("li", undefined, "result");
      li.style.setProperty("--share", totals[p.id] / top);
      const who = el("span", mark(p), "who");
      if (debtOf(p)) who.append(el("small", `owes ${debtOf(p)}`));
      li.append(who, el("b", totals[p.id]));
      if (state.power === "steal" && p.id !== state.you) {
        const b = el("button", "Steal", "small");
        b.setAttribute("aria-label", `Steal ${p.name}'s votes`);
        b.onclick = () => send("steal", { id: p.id });
        li.append(b);
      }
      return li;
    }));
  }

  // ---------- The winner ----------
  async function reveal(before) {
    const { index } = state.award;
    const { name, result } = state.categories[index];
    const winner = result.winner || "Nobody";
    $("catName").textContent = name;
    const finish = () => {

      $("passed").textContent = result.winner ? "Mission passed" : "Mission failed";
      show("passed", true);
      const lines = result.ranking.filter((r) => r.debt).map((r) => r.left ? `${r.name} got ${r.votes} but still owes ${r.left}, so they can't win.` : `${r.name}'s ${r.votes} votes cancelled a debt of ${r.debt}.`);
      if (result.winner) lines.unshift(`${result.winner} takes it with ${result.votes} points${result.tie ? ", after a random draw to break the tie" : ""}.`);
      else lines.unshift(result.ranking.length ? "Everyone with votes is still in debt." : "Nobody got a vote.");
      $("verdict").replaceChildren(...lines.map((l) => el("li", l)));
      show("backBtn", hosting());
      $("backBtn").textContent = state.categories.every((c) => c.result) ? "Show all winners" : "Back to the board";
    };
    if (before?.phase !== "count") { paint(winner); finish(); return; }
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
    else if (["wheel", "roulette", "board"].includes(scene)) ({ wheel, roulette, board })[scene](state);
  });

  // Someone who was already in goes straight back to their seat.
  header();
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  if (seat().token) enter(seat().name, true);
  return { catchUp };
})();
