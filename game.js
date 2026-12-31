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
    chips: [50, 100, 250, 500]
  };
  const TIMES = { welcome: 17000, wheelSpin: 6500, wheelRest: 3500, betting: 40000, rouletteSpin: 8000, rouletteRest: 5000, slotsSpin: 5500, slotsRest: 4500, twist: 21500, auction: 30000, lastCall: 10000 };
  const POWERS = ["clear", "steal"];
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

  const freshAwards = (awards) => awards.map(({ name, description }) => ({ name, description, result: null }));
  function create(code, awards) {
    return { code, host: null, phase: "lobby", players: [], categories: freshAwards(awards), nextId: 1, timer: null };
  }
  const nameTaken = (game, name, except) => game.players.some((p) => p !== except && p.name.toLowerCase() === name.toLowerCase());

  // Seats a player, or gives a returning one their seat back.
  function join(game, name, token, newToken) {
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
    game.players.push(player);
    if (!find(game, game.host)) game.host = player.id; // the first one in runs the show
    if (game.phase === "wheel") game.wheel.order.push(player.id);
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
    game.since = now;
    game.timer = { at: now + TIMES.welcome, next: "wheel" };
  }
  function startWheel(game) {
    game.phase = "wheel";
    game.wheel = { order: shuffle(game.players.map((p) => p.id)), turn: 0, spin: null, rest: 0 };
    game.timer = null;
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
    wheel.rest = wheel.spin.slice;
    wheel.restOffset = wheel.spin.offset;
    wheel.spin = null;
    wheel.turn++;
    game.timer = null;
    if (wheel.turn >= wheel.order.length) {
      game.phase = "roulette";
      game.roulette = { round: 0, history: [] };
      openBets(game, now);
    }
  }
  function openBets(game, now) {
    Object.assign(game.roulette, { round: game.roulette.round + 1, bets: {}, locked: {}, spin: null, results: null });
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
    if (game.roulette.round < RULES.rounds) return openBets(game, now);
    game.phase = "slots";
    game.slots = { round: 0 };
    openSlots(game);
  }
  function openSlots(game) {
    game.slots = { round: game.slots.round + 1, stakes: {}, locked: {}, spins: {}, reels: {}, results: {}, closed: false };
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
    if (game.slots.round < RULES.slotRounds) return openSlots(game);
    game.phase = "twist";
    game.since = now;
    game.timer = { at: now + TIMES.twist, next: "openBoard" };
  }
  function openBoard(game) {
    game.phase = "board";
    game.timer = null;
  }
  function openAuction(game, index, now) {
    game.phase = "auction";
    game.award = { index, bids: {}, totals: {}, reached: {}, count: 0, last: null }; // bids: who put how much on whom
    game.timer = { at: now + TIMES.auction, next: "hammer" };
  }
  function hammer(game) {
    game.phase = "sold";
    game.timer = null;
  }
  // The award goes to the highest bid on someone whose debt it covers; a leader who still
  // owes is passed over. Equal bids go to whoever got there first. Only the winning bid is paid.
  function decide(game) {
    const { award } = game;
    const ranking = game.players.filter((p) => award.totals[p.id] > 0)
      .sort((a, b) => award.totals[b.id] - award.totals[a.id] || award.reached[a.id] - award.reached[b.id])
      .map((p) => {
        const bid = award.totals[p.id];
        return { id: p.id, name: p.name, bid, debt: debtOf(p), left: Math.max(0, debtOf(p) - bid) };
      });
    const winner = ranking.find((r) => r.left === 0) || null;
    if (winner) find(game, winner.id).points += winner.debt;
    for (const [bidder, bids] of Object.entries(award.bids)) {
      for (const [on, amount] of Object.entries(bids)) if (on !== winner?.id) find(game, bidder).points += amount;
    }
    game.categories[award.index].result = { winner: winner && winner.name, bid: winner ? winner.bid : 0, ranking };
    game.phase = "reveal";
  }
  function settleIfReady(game, now) {
    if (game.phase === "roulette" && !game.roulette.spin && everyoneLocked(game, game.roulette.locked)) spinRoulette(game, now);
    if (game.phase === "slots") runSlots(game, now);
  }

  // Runs whatever was due by now.
  const STEPS = { wheel: startWheel, wheelLands, nextTurn, spinRoulette, rouletteLands, nextRound, slotsLand, nextPull, openBoard, hammer };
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
  const needMachine = (game, me) => need(game.phase === "slots" && !game.slots.closed && !game.slots.locked[me.id], "You've already played this round.");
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
    leave(game, me) {
      need(game.phase === "lobby", "You can only leave before the show starts.");
      game.players = game.players.filter((p) => p !== me);
      if (game.host === me.id) game.host = (game.players.find((p) => p.online) || game.players[0])?.id || null;
    },
    remove(game, me, { id }) {
      need(game.phase === "lobby" && id !== me.id, "You can only remove people before the show starts.");
      game.players = game.players.filter((p) => p.id !== id);
    },
    skip(game) {
      need(game.phase === "welcome", "There is nothing to skip.");
      startWheel(game);
    },
    spin(game, me, { way }, now) {
      need(game.phase === "wheel" && !game.wheel.spin, "The wheel is busy.");
      const turn = find(game, game.wheel.order[game.wheel.turn]);
      need(turn === me || (me.id === game.host && !turn.online), "It isn't your turn to spin.");
      spinWheel(game, now, way === -1 ? -1 : 1); // the way it turns is only for show
    },
    bet(game, me, { spot, amount }) {
      const { roulette } = game;
      need(game.phase === "roulette" && !roulette.spin, "Bets are closed.");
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
      need(game.phase === "roulette" && !game.roulette.spin, "Bets are closed.");
      game.roulette.locked[me.id] = true;
      settleIfReady(game, now);
    },
    closeBets(game, me, _, now) {
      need(game.phase === "roulette" && !game.roulette.spin, "Bets are closed.");
      spinRoulette(game, now);
    },
    stake(game, me, { amount }) {
      const { slots } = game;
      needMachine(game, me);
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
      needMachine(game, me);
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
      const { slots } = game;
      slots.closed = true;
      for (const id of Object.keys(slots.stakes)) if (!slots.locked[id]) delete slots.stakes[id]; // never pulled, so handed back
      runSlots(game, now);
    },
    pick(game, me, { index }, now) {
      need(game.phase === "board", "The board is closed.");
      const left = game.categories.map((c, i) => i).filter((i) => !game.categories[i].result);
      if (index === "random") index = left[random(left.length)];
      need(left.includes(index), "That award is already done.");
      openAuction(game, index, now);
    },
    bid(game, me, { on, amount }, now) {
      need(game.phase === "auction", "The bidding is closed.");
      const target = find(game, on);
      need(target && Number.isInteger(amount) && amount > 0, "That isn't a bid.");
      need(amount <= spendable(me), "You don't have that many points.");
      const { award } = game;
      me.points -= amount;
      const mine = (award.bids[me.id] ||= {});
      mine[on] = (mine[on] || 0) + amount;
      award.totals[on] = (award.totals[on] || 0) + amount;
      award.reached[on] = ++award.count;
      award.last = { by: me.name, on: target.name, amount, n: award.count };
      game.timer.at = Math.max(game.timer.at, now + TIMES.lastCall);
    },
    closeAuction(game) {
      need(game.phase === "auction", "The bidding is closed.");
      hammer(game);
    },
    clearDebt(game, me, { id }) {
      need(me.power === "clear", "You don't have that power-up.");
      need(["board", "auction", "sold"].includes(game.phase), "You can't use that right now.");
      const target = find(game, id);
      need(target && debtOf(target), "They aren't in debt.");
      target.points = 0;
      me.power = null;
      game.news = { by: me.name, power: "clear", on: target.name, n: (game.news?.n || 0) + 1 };
    },
    steal(game, me, { id }, now) {
      need(me.power === "steal", "You don't have that power-up.");
      need(["auction", "sold"].includes(game.phase), "You can steal while an award is up for auction.");
      const target = find(game, id);
      const { totals, bids, reached } = game.award;
      need(target && target !== me && totals[id] > 0, "They have no bid to steal.");
      for (const mine of Object.values(bids)) {
        if (mine[id]) mine[me.id] = (mine[me.id] || 0) + mine[id];
        delete mine[id];
      }
      totals[me.id] = (totals[me.id] || 0) + totals[id];
      totals[id] = 0;
      reached[me.id] = ++game.award.count;
      if (game.phase === "auction") game.timer.at = Math.max(game.timer.at, now + TIMES.lastCall); // time to answer it
      me.power = null;
      game.news = { by: me.name, power: "steal", on: target.name, n: (game.news?.n || 0) + 1 };
    },
    decide(game) {
      need(game.phase === "sold", "The bidding is still open.");
      decide(game);
    },
    toBoard(game) {
      need(game.phase === "reveal", "Reveal the winner first.");
      game.phase = game.categories.every((c) => c.result) ? "finale" : "board";
    },
    again(game) {
      need(game.phase !== "lobby", "The show hasn't started yet.");
      Object.assign(game, { phase: "lobby", timer: null, wheel: null, roulette: null, slots: null, award: null });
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
  const OPEN = new Set(["twist", "board", "auction", "sold", "reveal", "finale"]); // the end of the show, when the secrets are out
  const HOST_ONLY = new Set(["start", "remove", "skip", "closeBets", "closeSlots", "pick", "closeAuction", "decide", "toBoard", "again", "giveHost"]);

  function act(game, id, message, now) {
    const me = find(game, id);
    need(me, "You're no longer in this lobby.");
    const action = message?.do;
    need(typeof action === "string" && Object.hasOwn(ACTIONS, action), "Unknown action.");
    need(!HOST_ONLY.has(action) || me.id === game.host, "Only the host can do that.");
    ACTIONS[action](game, me, message, now);
  }

  // What one player is allowed to see. Tokens, power-ups, who backed whom, and
  // what hides behind the mystery slices never leave the server.
  function view(game, id, now) {
    const me = find(game, id);
    const { phase, wheel, roulette, slots, award } = game;
    return {
      now, code: game.code, phase, since: game.since, host: game.host, you: id,
      players: game.players.map((p) => ({ id: p.id, name: p.name, points: p.points, online: p.online, mystery: !!p.power })),
      power: (OPEN.has(phase) && me?.power) || null, // until the twist, not even its owner knows
      news: game.news || null,
      categories: game.categories,
      wheel: phase === "wheel" ? wheel : null,
      slots: phase === "slots" ? { ...slots, locked: Object.keys(slots.locked) } : null,
      roulette: phase === "roulette" ? {
        round: roulette.round, history: roulette.history, spin: roulette.spin, results: roulette.results,
        locked: Object.keys(roulette.locked), bets: roulette.bets, ends: roulette.spin ? null : game.timer?.at ?? null,
        stakes: Object.fromEntries(Object.entries(roulette.bets).map(([p, bets]) => [p, sum(bets)]))
      } : null,
      award: ["auction", "sold", "reveal"].includes(phase) ? { index: award.index, totals: award.totals, last: award.last, ends: phase === "auction" ? game.timer.at : null } : null
    };
  }

  return { RULES, TIMES, RED, SPOTS, SYMBOLS, slotPays, slotLimit, Refused, create, freshAwards, join, setOnline, act, tick, view, debtOf, spendable, sum };
})();
