// The rules of the game. This one file runs on the lobby server and, for a practice
// game, in the browser. It has no screens and no network code: it takes a game, an
// action and the time, and changes the game.
globalThis.JavlaGame = (() => {
  // ---------- Numbers to tune ----------
  const RULES = {
    minPlayers: 2,
    maxPlayers: 15,
    startPoints: 1000,
    // "?" is a mystery slice. Each game hides one power-up behind each of the two.
    wheel: [500, -250, 1000, "?", 250, -500, 750, -100, "?", 1500, -250, 100],
    rounds: 3,
    slotRounds: 3,
    slotMin: 500, // everyone may bet this much on a pull, however deep in debt; more needs the points
    maxDebt: 1000, // how far below zero a roulette bet may take you
    chips: [50, 100, 250, 500],
    raise: 50, // the least a bid must add to the one before
    looks: 15 // how many colours, and how many hats, there are to pick from (see characters.js)
  };
  const TIMES = { countdown: 3650, welcome: 15500, wheelSpin: 6500, wheelRest: 3500, lift: 16500, tableIn: 6200, chase: 16000, machinesIn: 6200, betting: 40000, rouletteSpin: 8000, rouletteRest: 5000, slotsSpin: 5500, slotsRest: 4500, twist: 20000, present: 7500, gala: 17500, envelope: 8600, auction: 25000, lastCall: 8000, sold: 6500, limo: 11600, speech: 75000, momentIntro: 10500 };
  const VERSION = 9; // raise this when a change makes a show that is already running unreadable
  const POWERS = ["clear", "steal"];
  const MOVES = ["raise", "bow", "cry", "moo"]; // what a winner can do on stage
  const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  // What each bet covers and what it pays on top of the stake
  const SPOTS = {
    red: [(n) => RED.has(n), 1], black: [(n) => n > 0 && !RED.has(n), 1],
    odd: [(n) => n % 2 === 1, 1], even: [(n) => n > 0 && n % 2 === 0, 1],
    low: [(n) => n >= 1 && n <= 18, 1], high: [(n) => n >= 19, 1],
    first: [(n) => n >= 1 && n <= 12, 2], second: [(n) => n >= 13 && n <= 24, 2], third: [(n) => n >= 25, 2]
  };
  for (let i = 0; i <= 36; i++) SPOTS[i] = [(n) => n === i, 35];

  // Slot machine: how many of each symbol sit on a reel of 20, and what three or two
  // of them pay on top of the stake. Anything else loses it.
  const SYMBOLS = [
    { name: "palm", count: 6, three: 5 }, { name: "cash", count: 5, three: 9, two: 0 }, { name: "star", count: 4, three: 14, two: 1 },
    { name: "bar", count: 3, three: 24, two: 1 }, { name: "seven", count: 2, three: 76, two: 1 }
  ];
  const REEL = SYMBOLS.flatMap(({ count }, i) => Array(count).fill(i));
  function slotPays([a, b, c]) { // times the stake
    if (a === b && b === c) return SYMBOLS[a].three;
    const pair = a === b || a === c ? a : b === c ? b : null;
    return SYMBOLS[pair]?.two ?? -1;
  }

  // ---------- Helpers ----------
  class Refused extends Error {} // the message is shown to the player
  const refuse = (text) => { throw new Refused(text); };
  function random(below) { // even odds, from the system's secure source
    const limit = Math.floor(0x100000000 / below) * below;
    const pick = new Uint32Array(1);
    do crypto.getRandomValues(pick); while (pick[0] >= limit);
    return pick[0] % below;
  }
  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = random(i + 1);
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  const sum = (amounts) => Object.values(amounts || {}).reduce((a, b) => a + b, 0);
  const text = (value, max) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");
  const debtOf = (p) => Math.max(0, -p.points);
  const spendable = (p) => Math.max(0, p.points);
  const slotLimit = (p) => Math.max(RULES.slotMin, p.points);
  const find = (game, id) => game.players.find((p) => p.id === id);
  const everyoneLocked = (game, locked) => {
    const here = game.players.filter((p) => p.online);
    return here.length > 0 && here.every((p) => locked[p.id]);
  };

  const freshAwards = (awards) => awards.map(({ name, description, prop, penalty, pair }) => ({ name, description, prop, penalty, pair, result: null }));
  function create(code, awards, moment = null) {
    return { moment, version: VERSION, code, host: null, phase: "lobby", players: [], categories: freshAwards(awards), nextId: 1, timer: null };
  }
  const nameTaken = (game, name, except) => game.players.some((p) => p !== except && p.name.toLowerCase() === name.toLowerCase());

  // What someone looks like. No two people wear the same colour.
  const isLook = (n) => Number.isInteger(n) && n >= 0 && n < RULES.looks;
  const wearing = (game, colour, except) => game.players.some((p) => p !== except && p.colour === colour);
  function dressUp(game, p, look) {
    const free = Array.from({ length: RULES.looks }, (_, i) => i).filter((i) => !wearing(game, i, p));
    p.colour = free.includes(look?.colour) ? look.colour : free[random(free.length)];
    p.hat = isLook(look?.hat) ? look.hat : random(RULES.looks);
  }

  // Seats a player, or gives a returning one their seat back.
  function join(game, name, token, newToken, look) {
    const known = token && game.players.find((p) => p.token === token);
    if (known) {
      known.online = true;
      return known;
    }
    name = text(name, 16);
    if (!name) refuse("Type a name first.");
    if (game.phase === "lobby") { // someone who left before the show doesn't keep their name or a full lobby's seat
      const full = game.players.length >= RULES.maxPlayers;
      game.players = game.players.filter((p) => p.online || (!full && p.name.toLowerCase() !== name.toLowerCase()));
    }
    if (game.players.length >= RULES.maxPlayers) refuse(`This lobby is full. It holds ${RULES.maxPlayers} people.`);
    if (nameTaken(game, name)) refuse("Someone here already has that name. Pick another.");
    const player = { id: "p" + game.nextId++, token: newToken, name, points: RULES.startPoints, power: null, online: true };
    dressUp(game, player, look);
    game.players.push(player);
    if (!find(game, game.host)) game.host = player.id; // the first one in runs the show
    if (game.phase === "wheel") { if (!game.ready || !game.wheel.open) game.wheel.order.push(player.id); }
    return player;
  }
  function setOnline(game, id, online, now) {
    const p = find(game, id);
    if (!p || p.online === online) return;
    p.online = online;
    if (!online) settleIfReady(game, now); // the others may have been waiting for them
  }

  // ---------- Phases ----------
  function startWelcome(game, now) {
    for (const p of game.players) Object.assign(p, { points: RULES.startPoints, power: null });
    for (const c of game.categories) c.result = null;
    game.mystery = shuffle([...POWERS]);
    game.phase = "welcome";
    game.ready = false;
    game.since = now + TIMES.countdown; // 3, 2, 1, GO, then the car
    game.timer = { at: game.since + TIMES.welcome, next: "hold" };
  }
  function startWheel(game) {
    game.phase = "wheel";
    game.wheel = { order: shuffle(game.players.map((p) => p.id)), turn: 0, spin: null, rest: 0, open: false };
    hold(game); // nobody spins until the host opens the wheel
  }
  function spinWheel(game, now, way) {
    game.wheel.spin = { way, slice: random(RULES.wheel.length), offset: random(1000) / 1000, at: now, landed: false };
    game.timer = { at: now + TIMES.wheelSpin, next: "wheelLands" };
  }
  function wheelLands(game, now) {
    const { wheel } = game;
    const p = find(game, wheel.order[wheel.turn]);
    const prize = RULES.wheel[wheel.spin.slice];
    if (prize === "?") p.power = game.mystery[RULES.wheel.slice(0, wheel.spin.slice).filter((s) => s === "?").length];
    else p.points += prize;
    wheel.spin.landed = true;
    game.timer = { at: now + TIMES.wheelRest, next: "nextTurn" };
  }
  function nextTurn(game, now) {
    const { wheel } = game;
    if (wheel.turn + 1 >= wheel.order.length) return hold(game);
    wheel.rest = wheel.spin.slice;
    wheel.restOffset = wheel.spin.offset;
    wheel.spin = null;
    wheel.turn++;
    game.timer = null;
  }
  // The show moves to its next part when the host says so. ONWARD is where each part leads.
  function hold(game) {
    game.ready = true;
    game.timer = null;
  }
  const ONWARD = {
    wheel: ["lift", "hold"], roulette: ["chase", "hold"], slots: ["twist", "hold"], sold: ["limo", "openShow"]
  };
  function openTable(game, now) {
    game.phase = "roulette";
    game.roulette = { round: 0, history: [] };
    openBets(game, now + TIMES.tableIn); // first the table and the players come in
  }
  function openBets(game, now) {
    Object.assign(game.roulette, { round: game.roulette.round + 1, opens: now, bets: {}, locked: {}, spin: null, results: null });
    game.timer = { at: now + TIMES.betting, next: "spinRoulette" };
  }
  // No more bets: whatever is on the table counts, locked in or not.
  function spinRoulette(game, now) {
    const { roulette } = game;
    roulette.spin = { number: random(37), at: now, landed: false };
    game.timer = { at: now + TIMES.rouletteSpin, next: "rouletteLands" };
  }
  function rouletteLands(game, now) {
    const { roulette } = game;
    const { number } = roulette.spin;
    roulette.results = {};
    for (const p of game.players) {
      const bets = roulette.bets[p.id];
      if (!bets) continue;
      let change = 0;
      for (const [spot, amount] of Object.entries(bets)) {
        const [covers, pays] = SPOTS[spot];
        change += covers(number) ? amount * pays : -amount;
      }
      p.points += change;
      roulette.results[p.id] = change;
    }
    roulette.spin.landed = true;
    roulette.history.push(number);
    game.timer = { at: now + TIMES.rouletteRest, next: "nextRound" };
  }
  function nextRound(game, now) {
    if (game.roulette.round < RULES.rounds) openBets(game, now);
    else hold(game);
  }
  function openMachines(game, now) {
    game.phase = "slots";
    game.slots = { round: 0 };
    openSlots(game, now + TIMES.machinesIn); // first the machines and the players come in
  }
  function openSlots(game, now) {
    game.slots = { round: game.slots.round + 1, opens: now, stakes: {}, locked: {}, spins: {}, reels: {}, results: {}, closed: false };
    game.timer = null;
  }
  // Everyone has their own machine, which starts the moment they pull. The round is over
  // once everybody here has pulled or sat out, and the last machine has stopped.
  function runSlots(game, now) {
    const { slots } = game;
    if (slots.over) return;
    const running = Object.values(slots.spins).filter((s) => !s.landed).map((s) => s.at);
    if (running.length) game.timer = { at: Math.min(...running) + TIMES.slotsSpin, next: "slotsLand" };
    else if (slots.closed || everyoneLocked(game, slots.locked)) {
      slots.closed = slots.over = true;
      game.timer = { at: now + TIMES.slotsRest, next: "nextPull" };
    } else game.timer = null;
  }
  function slotsLand(game, now) {
    const { slots } = game;
    for (const [id, spin] of Object.entries(slots.spins)) {
      if (spin.landed || now < spin.at + TIMES.slotsSpin) continue;
      const change = slots.stakes[id] * slotPays(slots.reels[id]);
      find(game, id).points += change;
      slots.results[id] = change;
      spin.landed = true;
    }
    runSlots(game, now);
  }
  function nextPull(game, now) {
    if (game.slots.round < RULES.slotRounds) openSlots(game, now);
    else hold(game);
  }
  // ---------- The auction ----------
  // Bids are anonymous. What people held on the way in is all the others get to see
  // from here on, because a changing number would give a bidder away.
  function openSale(game, now) {
    for (const p of game.players) p.shown = p.points;
    openLot(game, 0, now);
  }
  const shown = (p) => p.shown ?? p.points;
  // Every award is presented first. Nobody can bid until the host opens the bidding.
  function openLot(game, index, now) {
    Object.assign(game, { phase: "present", ready: false, since: now });
    // top: the highest bid. owner placed (or stole) it, payer put up the points, on gets the award.
    game.award = { index, top: null, count: 0 };
    game.timer = { at: now + TIMES.present, next: "hold" };
  }
  function openBidding(game, now) {
    Object.assign(game, { phase: "auction", ready: false, since: now, timer: { at: now + TIMES.auction, next: "hammer" } });
  }
  function hammer(game, now) {
    game.phase = "sold";
    game.since = now;
    game.timer = { at: now + TIMES.sold, next: "settle" };
  }
  function settle(game, now) {
    const { index, top } = game.award;
    const winner = top && find(game, top.on);
    const debt = winner ? debtOf(winner) : 0;
    if (winner) winner.points += debt;
    game.categories[index].result = { winner: winner?.name || null, id: winner?.id || null, bid: winner ? top.amount : 0, debt, stolen: !!top?.stolen, gift: !!top && !top.stolen && top.payer !== top.on };
    if (index + 1 < game.categories.length) return openLot(game, index + 1, now);
    hold(game);
  }
  const refund = (game) => { const { top } = game.award; if (top) find(game, top.payer).points += top.amount; };
  // The award show: the winners come out one at a time, when the host opens each envelope.
  function openShow(game, now) { // welcome to the award show; then it waits for the host
    Object.assign(game, { phase: "gala", since: now, ready: false, award: null, timer: { at: now + TIMES.gala, next: "hold" } });
  }
  function nextEnvelope(game, now) {
    const index = game.award ? game.award.index + 1 : 0;
    game.timer = null;
    if (index >= game.categories.length) { game.phase = "finale"; return; }
    game.phase = "reveal";
    game.award = { index, opened: false, at: now, openedAt: null }; // at: when the host holds up this envelope
  }
  // Whoever won has the stage for a while, unless they or the host cut it short.
  function endSpeech(game) {
    if (game.award.speech) game.award.speech.ends = null;
    game.timer = null;
  }
  function settleIfReady(game, now) {
    if (game.phase === "roulette" && !game.roulette.spin && everyoneLocked(game, game.roulette.locked)) spinRoulette(game, now);
    if (game.phase === "slots") runSlots(game, now);
  }

  // Runs whatever was due by now.
  const STEPS = { wheelLands, nextTurn, spinRoulette, rouletteLands, nextRound, slotsLand, nextPull, hold, hammer, settle, openShow, endSpeech, nextEnvelope };
  function tick(game, now) {
    let changed = false;
    while (game.timer && now >= game.timer.at) {
      const { at, next } = game.timer;
      game.timer = null;
      STEPS[next](game, at);
      changed = true;
    }
    return changed;
  }

  // ---------- What players can do ----------
  const need = (ok, message) => { if (!ok) refuse(message); };
  function needTable({ phase, roulette }, now) {
    need(phase === "roulette" && !roulette.spin, "Bets are closed.");
    need(now >= roulette.opens, "The table isn't open yet.");
  }
  function needMachine({ phase, slots }, me, now) {
    need(phase === "slots" && !slots.closed && !slots.locked[me.id], "You've already played this round.");
    need(now >= slots.opens, "The machines aren't on yet.");
  }
  const onStage = (game, me) => { const { id, partner } = game.categories[game.award.index].result; return id === me.id || partner?.id === me.id; };
  const needStage = (game, me) => need(game.phase === "reveal" && game.award.speech?.ends && onStage(game, me), "The stage isn't yours right now.");
  const ACTIONS = {
    start(game, me, _, now) {
      need(game.phase === "lobby", "The show has already started.");
      need(game.players.filter((p) => p.online).length >= RULES.minPlayers, `You need at least ${RULES.minPlayers} people.`);
      game.players = game.players.filter((p) => p.online);
      startWelcome(game, now);
    },
    rename(game, me, { name }) {
      need(game.phase === "lobby", "You can only change your name before the show starts.");
      name = text(name, 16);
      need(name, "Type a name first.");
      need(!nameTaken(game, name, me), "Someone here already has that name. Pick another.");
      me.name = name;
    },
    dress(game, me, { colour, hat }) {
      need(game.phase === "lobby", "You can only change your look before the show starts.");
      need(isLook(colour) && isLook(hat), "That isn't a look.");
      need(!wearing(game, colour, me), "Someone here already has that colour. Pick another.");
      Object.assign(me, { colour, hat });
    },
    leave(game, me) {
      need(game.phase === "lobby", "You can only leave before the show starts.");
      game.players = game.players.filter((p) => p !== me);
      if (game.host === me.id) game.host = (game.players.find((p) => p.online) || game.players[0])?.id || null;
    },
    remove(game, me, { id }) {
      need(game.phase === "lobby" && id !== me.id, "You can only remove people before the show starts.");
      game.players = game.players.filter((p) => p.id !== id);
    },
    onward(game, me, _, now) {
      need(game.ready, "Not yet.");
      if (game.phase === "welcome") return startWheel(game);
      if (game.phase === "lift") {
        game.ready = false;
        return openTable(game, now);
      }
      if (game.phase === "present") return openBidding(game, now);
      if (game.phase === "gala") {
        game.ready = false;
        return nextEnvelope(game, now);
      }
      if (game.phase === "chase") {
        game.ready = false;
        return openMachines(game, now);
      }
      if (game.phase === "wheel" && !game.wheel.open) {
        game.wheel.open = true;
        game.ready = false;
        return;
      }
      if (game.phase === "twist") {
        game.ready = false;
        return openSale(game, now);
      }
      const [phase, next] = ONWARD[game.phase];
      Object.assign(game, { ready: false, phase, since: now, timer: { at: now + TIMES[phase], next } });
    },
    spin(game, me, { way }, now) {
      need(game.phase === "wheel" && !game.wheel.spin, "The wheel is busy.");
      need(game.wheel.open, "The host hasn't started the spins yet.");
      const turn = find(game, game.wheel.order[game.wheel.turn]);
      need(turn === me || (me.id === game.host && !turn.online), "It isn't your turn to spin.");
      spinWheel(game, now, way === -1 ? -1 : 1); // the way it turns is only for show
    },
    bet(game, me, { spot, amount }, now) {
      const { roulette } = game;
      needTable(game, now);
      need(!roulette.locked[me.id], "You've already locked in.");
      need(typeof spot === "string" && Object.hasOwn(SPOTS, spot) && Number.isInteger(amount) && amount > 0 && amount <= 100000, "That isn't a bet.");
      const bets = roulette.bets[me.id] || {};
      need(sum(bets) + amount <= me.points + RULES.maxDebt, `That would put you more than ${RULES.maxDebt} in debt.`);
      bets[spot] = (bets[spot] || 0) + amount;
      roulette.bets[me.id] = bets;
    },
    clearBets(game, me) {
      need(game.phase === "roulette" && !game.roulette.spin && !game.roulette.locked[me.id], "Bets are closed.");
      delete game.roulette.bets[me.id];
    },
    lock(game, me, _, now) {
      needTable(game, now);
      game.roulette.locked[me.id] = true;
      settleIfReady(game, now);
    },
    closeBets(game, me, _, now) {
      needTable(game, now);
      spinRoulette(game, now);
    },
    stake(game, me, { amount }, now) {
      const { slots } = game;
      needMachine(game, me, now);
      need(Number.isInteger(amount) && amount > 0, "That isn't a bet.");
      const total = (slots.stakes[me.id] || 0) + amount;
      need(total <= slotLimit(me), `You can put in up to ${slotLimit(me)}.`);
      slots.stakes[me.id] = total;
    },
    clearStake(game, me) {
      needMachine(game, me);
      delete game.slots.stakes[me.id];
    },
    pull(game, me, _, now) { // with nothing in the machine, this sits the round out
      needMachine(game, me, now);
      const { slots } = game;
      slots.locked[me.id] = true;
      if (slots.stakes[me.id]) {
        slots.reels[me.id] = [0, 1, 2].map(() => REEL[random(REEL.length)]);
        slots.spins[me.id] = { at: now, landed: false };
      }
      runSlots(game, now);
    },
    closeSlots(game, me, _, now) {
      need(game.phase === "slots" && !game.slots.closed, "This round is already over.");
      need(now >= game.slots.opens, "The machines aren't on yet.");
      const { slots } = game;
      slots.closed = true;
      for (const id of Object.keys(slots.stakes)) if (!slots.locked[id]) delete slots.stakes[id]; // never pulled, so handed back
      runSlots(game, now);
    },
    // amount is the whole bid, not the raise
    bid(game, me, { on, amount }, now) {
      need(game.phase === "auction", "The bidding is closed.");
      const target = find(game, on);
      need(target && Number.isInteger(amount) && amount > 0, "That isn't a bid.");
      const { award } = game;
      const { top } = award;
      need(!(top?.owner === me.id && top.on === on), "You're already the highest bidder.");
      need(amount >= (top?.amount || 0) + RULES.raise, top ? `Too slow. It's at ${top.amount} now.` : `Bids start at ${RULES.raise}.`);
      need(amount <= me.points + (top?.payer === me.id ? top.amount : 0), "You don't have that many points.");
      const debt = Math.max(debtOf(target), -shown(target));
      need(amount >= debt, `That has to cover ${target === me ? "your" : "their"} debt of ${debt} too.`);
      refund(game);
      me.points -= amount;
      award.top = { owner: me.id, payer: me.id, on, amount };
      award.count++;
      game.timer.at = Math.max(game.timer.at, now + TIMES.lastCall);
    },
    closeAuction(game, me, _, now) {
      need(game.phase === "auction", "The bidding is closed.");
      hammer(game, now);
    },
    clearDebt(game, me, { id }) {
      need(me.power === "clear", "You don't have that power-up.");
      need(["present", "auction"].includes(game.phase) || (game.phase === "sold" && !game.ready), "You can't use that right now.");
      const target = find(game, id);
      need(target && (debtOf(target) || shown(target) < 0), "They aren't in debt.");
      target.points = Math.max(0, target.points);
      target.shown = Math.max(0, shown(target));
      me.power = null;
      game.news = { power: "clear", on: target.name, n: (game.news?.n || 0) + 1 };
    },
    steal(game, me, _, now) {
      need(me.power === "steal", "You don't have that power-up.");
      need(["auction", "sold"].includes(game.phase) && !game.ready, "You can steal while an award is up for auction.");
      const { top } = game.award;
      need(top, "There's no bid to steal yet.");
      need(top.owner !== me.id, "That bid is already yours.");
      need(top.amount >= debtOf(me), `That bid doesn't cover your debt of ${debtOf(me)}.`);
      Object.assign(top, { owner: me.id, on: me.id, stolen: true }); // whoever paid for it still does
      game.award.count++;
      if (game.phase === "auction") game.timer.at = Math.max(game.timer.at, now + TIMES.lastCall); // time to answer it
      me.power = null;
      game.news = { power: "steal", n: (game.news?.n || 0) + 1 };
    },
    openEnvelope(game, me, _, now) {
      need(game.phase === "reveal" && !game.award.opened, "That envelope is already open.");
      Object.assign(game.award, { opened: true, openedAt: now });
      if (!game.categories[game.award.index].result.id) return;
      game.award.speech = { ends: now + TIMES.envelope + TIMES.speech, line: "", said: 0, by: null, move: null, moves: 0, mover: null, mooed: false };
      game.timer = { at: now + TIMES.envelope + TIMES.speech, next: "endSpeech" };
    },
    say(game, me, { line }) {
      needStage(game, me);
      line = text(line, 140);
      need(line, "Type something first.");
      Object.assign(game.award.speech, { line, by: me.id, said: game.award.speech.said + 1 });
    },
    move(game, me, { move }) {
      needStage(game, me);
      const { speech, index } = game.award;
      need(MOVES.includes(move) && (move !== "moo" || game.categories[index].penalty), "That isn't a move.");
      Object.assign(speech, { move, mover: me.id, moves: speech.moves + 1, mooed: speech.mooed || move === "moo" });
    },
    partner(game, me, { id }) {
      needStage(game, me);
      const { pair, result } = game.categories[game.award.index];
      const other = find(game, id);
      need(pair && result.id === me.id && !result.partner, "You can't bring anyone up right now.");
      need(other && other !== me, "Pick somebody else.");
      result.partner = { id: other.id, name: other.name };
    },
    thanks(game, me) {
      needStage(game, me);
      endSpeech(game);
    },
    nextAward(game, me, _, now) {
      need(game.phase === "reveal" && game.award.opened, "Open the envelope first.");
      if (!game.moment?.video || game.award.index + 1 !== game.moment.after) return nextEnvelope(game, now);
      game.phase = "moment";
      game.since = now;
      game.timer = { at: now + TIMES.momentIntro + game.moment.seconds * 1000 + 1500, next: "nextEnvelope" };
    },
    skipMoment(game, me, _, now) {
      need(game.phase === "moment", "There is nothing to skip.");
      nextEnvelope(game, now);
    },
    goodbye(game, me, _, now) {
      need(game.phase === "finale", "The show isn't over yet.");
      game.phase = "goodbye";
      game.since = now;
    },
    again(game) {
      need(game.phase !== "lobby", "The show hasn't started yet.");
      Object.assign(game, { phase: "lobby", timer: null, ready: false, wheel: null, roulette: null, slots: null, award: null });
      game.players = game.players.filter((p) => p.online);
    },
    takeHost(game, me) {
      need(!find(game, game.host)?.online, "The host is still here.");
      game.host = me.id;
    },
    giveHost(game, me, { id }) {
      need(find(game, id)?.online, "They aren't here right now.");
      game.host = id;
    }
  };
  const OPEN = new Set(["twist", "present", "auction", "sold", "limo", "gala", "reveal", "moment", "finale", "goodbye"]); // the surprises are out
  const SECRET = new Set(["present", "auction", "sold", "limo", "gala", "reveal", "moment"]); // who bid and who won is not
  const HOST_ONLY = new Set(["start", "remove", "onward", "closeBets", "closeSlots", "closeAuction", "openEnvelope", "nextAward", "skipMoment", "goodbye", "again", "giveHost"]);

  function act(game, id, message, now) {
    const me = find(game, id);
    need(me, "You're no longer in this lobby.");
    const action = message?.do;
    need(typeof action === "string" && Object.hasOwn(ACTIONS, action), "Unknown action.");
    need(!HOST_ONLY.has(action) || me.id === game.host, "Only the host can do that.");
    ACTIONS[action](game, me, message, now);
  }

  // What one player is allowed to see. Tokens, other people's power-ups, who bids, who won
  // before the envelope is opened, and what hides behind the mystery slices never leave the server.
  function view(game, id, now) {
    const me = find(game, id);
    const { phase, wheel, roulette, slots, award } = game;
    return {
      now, code: game.code, phase, since: game.since, ready: !!game.ready, host: game.host, you: id,
      players: game.players.map((p) => ({ id: p.id, name: p.name, colour: p.colour, hat: p.hat, points: SECRET.has(phase) && p !== me ? shown(p) : p.points, online: p.online, mystery: !OPEN.has(phase) && !!p.power })),
      power: (OPEN.has(phase) && me?.power) || null, // until the twist, not even its owner knows
      news: game.news || null,
      moment: phase === "moment" ? game.moment : null,
      categories: game.categories.map((c, i) => {
        const out = !SECRET.has(phase) || (["reveal", "moment"].includes(phase) && (i < award.index || (i === award.index && award.opened)));
        return out || !c.result ? c : { ...c, result: { sold: !!c.result.winner, bid: c.result.bid } };
      }),
      wheel: phase === "wheel" ? wheel : null,
      slots: phase === "slots" ? { ...slots, locked: Object.keys(slots.locked) } : null,
      roulette: phase === "roulette" ? {
        round: roulette.round, opens: roulette.opens, history: roulette.history, spin: roulette.spin, results: roulette.results,
        locked: Object.keys(roulette.locked), bets: roulette.bets, ends: roulette.spin ? null : game.timer?.at ?? null,
        stakes: Object.fromEntries(Object.entries(roulette.bets).map(([p, bets]) => [p, sum(bets)]))
      } : null,
      award: phase === "reveal" ? award : ["present", "auction", "sold"].includes(phase) ? {
        index: award.index, amount: award.top?.amount || 0, count: award.count, ends: phase === "auction" ? game.timer.at : null,
        mine: award.top?.owner === id ? award.top.on : null, // only the highest bidder knows that they are
        paying: award.top?.payer === id ? award.top.amount : 0
      } : null
    };
  }

  return { VERSION, RULES, TIMES, RED, SPOTS, SYMBOLS, slotPays, slotLimit, Refused, create, freshAwards, dressUp, join, setOnline, act, tick, view, debtOf, spendable, sum };
})();
