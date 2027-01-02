// The rules of the game. This one file runs on the lobby server and, for its numbers,
// in the browser. It has no screens and no network code: it takes a game, an
// action and the time, and changes the game.
globalThis.JavlaGame = (() => {
  // ---------- Numbers to tune ----------
  const RULES = {
    minPlayers: 2,
    maxPlayers: 15, // and the host, who runs the show and doesn't play
    startPoints: 10000,
    // "?" is a mystery slice. Each game hides one power-up behind each of the two.
    wheel: [5000, -2500, 10000, "?", 2500, -5000, 7500, -1000, "?", 15000, -2500, 1000],
    rounds: 3,
    races: 1,
    odds: [2, 3, 5, 8, 12, 16], // one for each horse, dealt out again before every race. A horse at 5 pays 5 to 1
    maxDebt: 10000, // how far below zero a bet at the roulette table or the races may take you
    chips: [500, 1000, 2500, 5000],
    bidMin: 5000, // everyone may bid this much on an award, however deep in debt; more needs the points
    raise: 500, // the least a bid must add to the one before
    looks: 15 // how many colours, and how many hats, there are to pick from (see characters.js)
  };
  const TIMES = { countdown: 3650, welcome: 15500, wheelSpin: 6500, wheelRest: 3500, lift: 16500, tableIn: 6200, chase: 19000, paddockIn: 6200, betting: 40000, rouletteSpin: 8000, rouletteRest: 5000, raceRun: 45000, raceRest: 7500, twist: 20000, present: 7500, gala: 17500, envelope: 8600, auction: 25000, lastCall: 8000, sold: 6500, limo: 11600, speech: 75000, momentIntro: 10500 };
  const VERSION = 11; // raise this when a change makes a show that is already running unreadable
  const POWERS = ["clear", "steal"];
  const MOVES = ["raise", "bow", "cry", "moo", "punish"]; // what a winner can do on stage
  const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  // What each bet covers and what it pays on top of the stake
  const SPOTS = {
    red: [(n) => RED.has(n), 1], black: [(n) => n > 0 && !RED.has(n), 1],
    odd: [(n) => n % 2 === 1, 1], even: [(n) => n > 0 && n % 2 === 0, 1],
    low: [(n) => n >= 1 && n <= 18, 1], high: [(n) => n >= 19, 1],
    first: [(n) => n >= 1 && n <= 12, 2], second: [(n) => n >= 13 && n <= 24, 2], third: [(n) => n >= 25, 2]
  };
  for (let i = 0; i <= 36; i++) SPOTS[i] = [(n) => n === i, 35];

  // A horse at 5 to 1 should win one race in six, so its weight is 1 / (odds + 1).
  function runRace(odds) { // who comes in first, second and so on
    const left = odds.map((o, horse) => ({ horse, weight: Math.round(100000 / (o + 1)) })), order = [];
    while (left.length) {
      let pick = random(left.reduce((total, { weight }) => total + weight, 0));
      const at = left.findIndex(({ weight }) => (pick -= weight) < 0);
      order.push(left.splice(at, 1)[0].horse);
    }
    return order;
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
  // What is in your own top bid can go into a higher one
  const bidLimit = (p, paying = 0) => Math.max(RULES.bidMin, p.points + paying);
  const raceLimit = (p) => Math.max(0, p.points + RULES.maxDebt);
  const find = (game, id) => game.players.find((p) => p.id === id);
  // game.players is everyone in the room. The presenter is the host of the night: on screen all the
  // time, but never in the games. game.host has the buttons. That's the presenter too, except when
  // they drop out in the middle of a show: then a player can stand in, and plays on, until they're back.
  const contestants = (game) => game.players.filter((p) => p.id !== game.presenter);
  const everyoneLocked = (game, locked) => {
    const here = contestants(game).filter((p) => p.online);
    return here.length > 0 && here.every((p) => locked[p.id]);
  };

  const freshAwards = (awards) => awards.map(({ name, description, prop, penalty, pair }) => ({ name, description, prop, penalty, pair, result: null }));
  function create(code, awards, moment = null) {
    return { moment, version: VERSION, code, host: null, presenter: null, phase: "lobby", players: [], categories: freshAwards(awards), nextId: 1, timer: null };
  }
  const nameTaken = (game, name, except) => game.players.some((p) => p !== except && p.name.toLowerCase() === name.toLowerCase());

  // What someone looks like. No two players wear the same colour. The host can wear anything.
  const isLook = (n) => Number.isInteger(n) && n >= 0 && n < RULES.looks;
  const wearing = (game, colour, who) => who.id !== game.presenter && contestants(game).some((p) => p !== who && p.colour === colour);
  function dressUp(game, p, look) {
    const free = Array.from({ length: RULES.looks }, (_, i) => i).filter((i) => !wearing(game, i, p));
    p.colour = free.includes(look?.colour) ? look.colour : free[random(free.length)];
    p.hat = isLook(look?.hat) ? look.hat : random(RULES.looks);
  }

  // Before the show, whoever has the buttons is the host of the night. Once it runs, that stays the same person.
  function setHost(game, id) {
    const old = find(game, game.presenter);
    game.host = id;
    if (game.phase !== "lobby" && find(game, game.presenter)) return;
    game.presenter = id;
    if (old && old.id !== id) dressUp(game, old, old); // now a player, so their colour may be taken
  }

  // Seats a player, or gives a returning one their seat back.
  function join(game, name, token, newToken, look) {
    const known = token && game.players.find((p) => p.token === token);
    if (known) {
      known.online = true;
      if (known.id === game.presenter) game.host = known.id;
      return known;
    }
    name = text(name, 16);
    if (!name) refuse("Type a name first.");
    if (game.phase === "lobby") { // someone who left before the show doesn't keep their name or a full lobby's seat
      const full = contestants(game).length >= RULES.maxPlayers;
      game.players = game.players.filter((p) => p.online || (!full && p.name.toLowerCase() !== name.toLowerCase()));
    }
    if (find(game, game.presenter) && contestants(game).length >= RULES.maxPlayers) refuse(`This lobby is full. It holds ${RULES.maxPlayers} players.`);
    if (nameTaken(game, name)) refuse("Someone here already has that name. Pick another.");
    const player = { id: "p" + game.nextId++, token: newToken, name, points: RULES.startPoints, power: null, online: true };
    dressUp(game, player, look);
    game.players.push(player);
    if (!find(game, game.host)) setHost(game, game.players.find((p) => p.online).id); // the first one in runs the show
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
    game.wheel = { order: shuffle(contestants(game).map((p) => p.id)), turn: 0, spin: null, rest: 0, open: false };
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
    wheel: ["lift", "hold"], roulette: ["chase", "hold"], race: ["twist", "hold"], sold: ["limo", "openShow"]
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
  function openPaddock(game, now) {
    game.phase = "race";
    game.race = { round: 0, winners: [] };
    openRace(game, now + TIMES.paddockIn); // first the horses and the players come in
  }
  function openRace(game, now) {
    Object.assign(game.race, { round: game.race.round + 1, opens: now, odds: shuffle([...RULES.odds]), bets: {}, locked: {}, run: null, results: null });
    game.timer = { at: now + TIMES.betting, next: "startRace" };
  }
  // No more bets, and they're off. Everyone watches the same race; seed is what makes it look different every time.
  function startRace(game, now) {
    const { race } = game;
    for (const [id, bet] of Object.entries(race.bets)) if (!bet.amount) delete race.bets[id];
    race.run = { order: runRace(race.odds), seed: random(1000000), at: now, landed: false };
    game.timer = { at: now + TIMES.raceRun, next: "raceLands" };
  }
  function raceLands(game, now) {
    const { race } = game;
    const [first] = race.run.order;
    race.results = {};
    for (const p of game.players) {
      const bet = race.bets[p.id];
      if (!bet) continue;
      const change = bet.horse === first ? bet.amount * race.odds[first] : -bet.amount;
      p.points += change;
      race.results[p.id] = change;
    }
    race.run.landed = true;
    race.winners.push(first);
    game.timer = { at: now + TIMES.raceRest, next: "nextRace" };
  }
  function nextRace(game, now) {
    if (game.race.round < RULES.races) openRace(game, now);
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
    // paid is what the payer gets back if somebody goes higher.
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
    game.categories[index].result = { winner: winner?.name || null, id: winner?.id || null, bid: winner ? top.amount : 0, stolen: !!top?.stolen, gift: !!top && !top.stolen && top.payer !== top.on };
    if (index + 1 < game.categories.length) return openLot(game, index + 1, now);
    hold(game);
  }
  const paidOf = (top) => top.paid ?? top.amount;
  const refund = (game) => { const { top } = game.award; if (top) find(game, top.payer).points += paidOf(top); };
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
  // Winning in debt costs something else: a random punishment, a new one every time. The award may be a gift; whoever gave it only paid the bid
  function punish(game, winner, result) {
    const all = globalThis.JAVLA_PUNISHMENTS || [], used = game.categories.map((c) => c.result?.punishment?.do);
    const fresh = all.filter((p) => !used.includes(p.do)), from = fresh.length ? fresh : all;
    if (from.length) Object.assign(result, { debt: debtOf(winner), punishment: from[random(from.length)] });
  }
  // Whoever won has the stage for a while, unless they or the host cut it short.
  function endSpeech(game) {
    if (game.award.speech) game.award.speech.ends = null;
    game.timer = null;
  }
  function settleIfReady(game, now) {
    if (game.phase === "roulette" && !game.roulette.spin && everyoneLocked(game, game.roulette.locked)) spinRoulette(game, now);
    if (game.phase === "race" && !game.race.run && everyoneLocked(game, game.race.locked)) startRace(game, now);
  }

  // Runs whatever was due by now.
  const STEPS = { wheelLands, nextTurn, spinRoulette, rouletteLands, nextRound, startRace, raceLands, nextRace, hold, hammer, settle, openShow, endSpeech, nextEnvelope };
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
  function needRace({ phase, race }, me, now) {
    need(phase === "race" && !race.run, "Bets are closed.");
    need(now >= race.opens, "The betting isn't open yet.");
    need(!race.locked[me.id], "You've already locked in.");
  }
  const onStage = (game, me) => { const { id, partner } = game.categories[game.award.index].result; return id === me.id || partner?.id === me.id; };
  const needStage = (game, me) => need(game.phase === "reveal" && game.award.speech?.ends && onStage(game, me), "The stage isn't yours right now.");
  const ACTIONS = {
    start(game, me, _, now) {
      need(game.phase === "lobby", "The show has already started.");
      need(contestants(game).filter((p) => p.online).length >= RULES.minPlayers, `You need at least ${RULES.minPlayers} players, and the host doesn't play.`);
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
      if (game.host === me.id) setHost(game, (game.players.find((p) => p.online) || game.players[0])?.id || null);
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
        return openPaddock(game, now);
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
    clearBets(game, me, _, now) {
      if (game.phase === "race") {
        needRace(game, me, now);
        delete game.race.bets[me.id];
        return;
      }
      need(game.phase === "roulette" && !game.roulette.spin && !game.roulette.locked[me.id], "Bets are closed.");
      delete game.roulette.bets[me.id];
    },
    lock(game, me, _, now) { // with nothing on the table, this sits the round out
      if (game.phase === "race") needRace(game, me, now);
      else needTable(game, now);
      game[game.phase].locked[me.id] = true;
      settleIfReady(game, now);
    },
    closeBets(game, me, _, now) {
      if (game.phase === "race") {
        need(!game.race.run && now >= game.race.opens, "Not yet.");
        return startRace(game, now);
      }
      needTable(game, now);
      spinRoulette(game, now);
    },
    // Everyone backs one horse a race. Picking another one moves the whole bet over to it.
    back(game, me, { horse, amount = 0 }, now) {
      needRace(game, me, now);
      need(Number.isInteger(horse) && horse >= 0 && horse < RULES.odds.length, "That horse isn't running.");
      need(Number.isInteger(amount) && amount >= 0, "That isn't a bet.");
      const total = (game.race.bets[me.id]?.amount || 0) + amount;
      need(total <= raceLimit(me), `You can bet up to ${raceLimit(me)}.`);
      game.race.bets[me.id] = { horse, amount: total };
    },
    // amount is the whole bid, not the raise
    bid(game, me, { on, amount }, now) {
      need(game.phase === "auction", "The bidding is closed.");
      const target = find(game, on);
      need(target && target.id !== game.presenter && Number.isInteger(amount) && amount > 0, "That isn't a bid.");
      const { award } = game;
      const { top } = award;
      need(!(top?.owner === me.id && top.on === on), "You're already the highest bidder.");
      need(amount >= (top?.amount || 0) + RULES.raise, top ? `Too slow. It's at ${top.amount} now.` : `Bids start at ${RULES.raise}.`);
      need(amount <= bidLimit(me, top?.payer === me.id ? paidOf(top) : 0), "You don't have that many points.");
      refund(game);
      me.points -= amount;
      award.top = { owner: me.id, payer: me.id, on, amount, paid: amount };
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
      // A debt that only came up during the auction would give a bidder away, so only they can clear it
      need(target && (shown(target) < 0 || (target === me && debtOf(me))), "They aren't in debt.");
      const { top } = game.award;
      if (top?.payer === target.id) top.paid = Math.max(0, paidOf(top) - debtOf(target)); // that part of the bid was on the bank
      target.points = Math.max(0, target.points);
      target.shown = Math.max(0, shown(target));
      me.power = null;
      game.news = { power: "clear", by: me.id, on: target.id, n: (game.news?.n || 0) + 1 };
    },
    steal(game, me, _, now) {
      need(me.power === "steal", "You don't have that power-up.");
      need(["auction", "sold"].includes(game.phase) && !game.ready, "You can steal an award while it is up for auction.");
      const { top } = game.award;
      need(top, "Nobody has bid on it yet, so there is nothing to steal.");
      need(top.owner !== me.id, "It's already yours.");
      Object.assign(top, { owner: me.id, on: me.id, stolen: true }); // whoever paid for it still does
      game.award.count++;
      me.power = null;
      if (game.phase === "auction") hammer(game, now); // nobody gets to answer it: the award is theirs
      // Who did it stays out of this, as it would tell the room who leads
      game.news = { power: "steal", n: (game.news?.n || 0) + 1 };
    },
    openEnvelope(game, me, _, now) {
      need(game.phase === "reveal" && !game.award.opened, "That envelope is already open.");
      Object.assign(game.award, { opened: true, openedAt: now });
      const { result } = game.categories[game.award.index], winner = find(game, result.id);
      if (!result.id) return;
      if (winner && debtOf(winner)) punish(game, winner, result);
      game.award.speech = { ends: now + TIMES.envelope + TIMES.speech, line: "", said: 0, by: null, move: null, moves: 0, mover: null, mooed: false, punished: false };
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
      const { speech, index } = game.award, { result } = game.categories[index];
      need(move !== "punish" || (result.punishment && result.id === me.id), "That isn't a move.");
      need(MOVES.includes(move) && (move !== "moo" || game.categories[index].penalty), "That isn't a move.");
      Object.assign(speech, { move, mover: me.id, moves: speech.moves + 1, mooed: speech.mooed || move === "moo", punished: speech.punished || move === "punish" });
    },
    partner(game, me, { id }) {
      needStage(game, me);
      const { pair, result } = game.categories[game.award.index];
      const other = find(game, id);
      need(pair && result.id === me.id && !result.partner, "You can't bring anyone up right now.");
      need(other && other !== me && other.id !== game.presenter, "Pick somebody else.");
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
      Object.assign(game, { phase: "lobby", timer: null, ready: false, wheel: null, roulette: null, race: null, award: null });
      game.players = game.players.filter((p) => p.online);
      if (!find(game, game.presenter)) setHost(game, game.host); // the stand-in hosts the next one
    },
    takeHost(game, me) {
      need(!find(game, game.host)?.online, "The host is still here.");
      setHost(game, me.id);
    },
    giveHost(game, me, { id }) {
      need(game.phase === "lobby", "You can only hand over the show before it starts.");
      need(find(game, id)?.online, "They aren't here right now.");
      setHost(game, id);
    }
  };
  const OPEN = new Set(["twist", "present", "auction", "sold", "limo", "gala", "reveal", "moment", "finale", "goodbye"]); // the surprises are out
  const SECRET = new Set(["present", "auction", "sold", "limo", "gala", "reveal", "moment"]); // who bid and who won is not
  const HOST_ONLY = new Set(["start", "remove", "onward", "closeBets", "closeAuction", "openEnvelope", "nextAward", "skipMoment", "goodbye", "again", "giveHost"]);

  const PLAYERS_ONLY = new Set(["bet", "clearBets", "lock", "back", "bid", "clearDebt", "steal"]);

  function act(game, id, message, now) {
    const me = find(game, id);
    need(me, "You're no longer in this lobby.");
    const action = message?.do;
    need(typeof action === "string" && Object.hasOwn(ACTIONS, action), "Unknown action.");
    need(!HOST_ONLY.has(action) || me.id === game.host, "Only the host can do that.");
    need(!PLAYERS_ONLY.has(action) || me.id !== game.presenter, "You're hosting tonight, so you don't play.");
    ACTIONS[action](game, me, message, now);
  }

  // What one player is allowed to see. Tokens, other people's power-ups, who bids, who won
  // before the envelope is opened, and what hides behind the mystery slices never leave the server.
  function view(game, id, now) {
    const me = find(game, id);
    const { phase, wheel, roulette, race, award } = game;
    return {
      now, code: game.code, phase, since: game.since, ready: !!game.ready, host: game.host, presenter: game.presenter, you: id,
      players: game.players.map((p) => ({ id: p.id, name: p.name, colour: p.colour, hat: p.hat, points: SECRET.has(phase) && p !== me ? shown(p) : p.points, online: p.online, mystery: !OPEN.has(phase) && !!p.power })),
      power: (OPEN.has(phase) && me?.power) || null, // until the twist, not even its owner knows
      news: game.news || null,
      moment: phase === "moment" ? game.moment : null,
      categories: game.categories.map((c, i) => {
        const out = !SECRET.has(phase) || (["reveal", "moment"].includes(phase) && (i < award.index || (i === award.index && award.opened)));
        return out || !c.result ? c : { ...c, result: { sold: !!c.result.winner, bid: c.result.bid } };
      }),
      wheel: phase === "wheel" ? wheel : null,
      race: phase === "race" ? { ...race, locked: Object.keys(race.locked), ends: race.run ? null : game.timer?.at ?? null } : null,
      roulette: phase === "roulette" ? {
        round: roulette.round, opens: roulette.opens, history: roulette.history, spin: roulette.spin, results: roulette.results,
        locked: Object.keys(roulette.locked), bets: roulette.bets, ends: roulette.spin ? null : game.timer?.at ?? null,
        stakes: Object.fromEntries(Object.entries(roulette.bets).map(([p, bets]) => [p, sum(bets)]))
      } : null,
      award: phase === "reveal" ? award : ["present", "auction", "sold"].includes(phase) ? {
        index: award.index, amount: award.top?.amount || 0, count: award.count, ends: phase === "auction" ? game.timer.at : null,
        mine: award.top?.owner === id ? award.top.on : null, // only the highest bidder knows that they are
        paying: award.top?.payer === id ? paidOf(award.top) : 0
      } : null
    };
  }

  return { VERSION, RULES, TIMES, RED, SPOTS, runRace, raceLimit, bidLimit, Refused, create, freshAwards, dressUp, join, setOnline, act, tick, view, debtOf, spendable, sum };
})();
