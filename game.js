// The rules of the game. This one file runs on the lobby server and, for a practice
// game, in the browser. It has no screens and no network code: it takes a game, an
// action and the time, and changes the game.
globalThis.JavlaGame = (() => {
  // ---------- Numbers to tune ----------
  const RULES = {
    minPlayers: 2,
    maxPlayers: 15,
    startPoints: 0,
    // "?" is a mystery slice. Each game hides one power-up behind each of the two.
    wheel: [50, -25, 100, "?", 25, -50, 75, -10, "?", 150, -25, 10],
    rounds: 7,
    maxDebt: 100, // how far below zero a roulette bet may take you
    chips: [5, 10, 25, 50]
  };
  const TIMES = { welcome: 17000, wheelSpin: 6500, wheelRest: 3500, rouletteSpin: 8000, rouletteRest: 5000 };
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
  function spinWheel(game, now) {
    game.wheel.spin = { slice: random(RULES.wheel.length), offset: random(1000) / 1000, at: now, landed: false };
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
  function nextTurn(game) {
    const { wheel } = game;
    wheel.rest = wheel.spin.slice;
    wheel.restOffset = wheel.spin.offset;
    wheel.spin = null;
    wheel.turn++;
    game.timer = null;
    if (wheel.turn >= wheel.order.length) {
      game.phase = "roulette";
      game.roulette = { round: 0, history: [] };
      openBets(game);
    }
  }
  function openBets(game) {
    Object.assign(game.roulette, { round: game.roulette.round + 1, bets: {}, locked: {}, spin: null, results: null });
    game.timer = null;
  }
  function spinRoulette(game, now) {
    const { roulette } = game;
    // Bets that were never locked in are handed back.
    for (const p of game.players) if (!roulette.locked[p.id]) delete roulette.bets[p.id];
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
  function nextRound(game) {
    if (game.roulette.round >= RULES.rounds) {
      game.phase = "board";
      game.roulette.spin = null;
      game.timer = null;
    } else openBets(game);
  }
  function openVote(game, index) {
    game.phase = "vote";
    game.award = { index, votes: {}, totals: null, steals: [] };
  }
  function countVotes(game) {
    const { award } = game;
    award.totals = {};
    for (const [voter, votes] of Object.entries(award.votes)) {
      find(game, voter).points -= sum(votes);
      for (const [to, amount] of Object.entries(votes)) award.totals[to] = (award.totals[to] || 0) + amount;
    }
    game.phase = "count";
  }
  // Votes pay off debt first. The award goes to the most voted person who is then out
  // of debt; if the leader still owes, it passes to the next. Equal votes are drawn at random.
  function decide(game) {
    const { award } = game;
    const ranking = shuffle(game.players.filter((p) => award.totals[p.id] > 0))
      .sort((a, b) => award.totals[b.id] - award.totals[a.id])
      .map((p) => {
        const votes = award.totals[p.id];
        const debt = debtOf(p);
        const paid = Math.min(votes, debt);
        p.points += paid;
        return { id: p.id, name: p.name, votes, debt, left: debt - paid };
      });
    const winner = ranking.find((r) => r.left === 0) || null;
    const tie = !!winner && ranking.some((r) => r !== winner && r.votes === winner.votes && r.left === 0);
    game.categories[award.index].result = { winner: winner && winner.name, votes: winner ? winner.votes : 0, tie, ranking };
    game.phase = "reveal";
  }
  function settleIfReady(game, now) {
    if (game.phase === "roulette" && !game.roulette.spin && everyoneLocked(game, game.roulette.locked)) spinRoulette(game, now);
    if (game.phase === "vote" && everyoneLocked(game, game.award.votes)) countVotes(game);
  }

  // Runs whatever was due by now.
  const STEPS = { wheel: startWheel, wheelLands, nextTurn, rouletteLands, nextRound };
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
    spin(game, me, _, now) {
      need(game.phase === "wheel" && !game.wheel.spin, "The wheel is busy.");
      const turn = find(game, game.wheel.order[game.wheel.turn]);
      need(turn === me || (me.id === game.host && !turn.online), "It isn't your turn to spin.");
      spinWheel(game, now);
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
    pick(game, me, { index }) {
      need(game.phase === "board", "The board is closed.");
      const left = game.categories.map((c, i) => i).filter((i) => !game.categories[i].result);
      if (index === "random") index = left[random(left.length)];
      need(left.includes(index), "That award is already done.");
      openVote(game, index);
    },
    vote(game, me, { votes }, now) {
      need(game.phase === "vote" && !game.award.votes[me.id], "Your votes are already in.");
      need(votes && typeof votes === "object", "Those votes don't add up.");
      const clean = {};
      for (const p of game.players) {
        const amount = Object.hasOwn(votes, p.id) ? votes[p.id] : 0;
        need(Number.isInteger(amount) && amount >= 0, "Those votes don't add up.");
        if (amount) clean[p.id] = amount;
      }
      need(sum(clean) <= spendable(me), "You don't have that many points.");
      game.award.votes[me.id] = clean;
      settleIfReady(game, now);
    },
    closeVote(game) {
      need(game.phase === "vote", "Voting is closed.");
      countVotes(game);
    },
    clearDebt(game, me, { id }) {
      need(me.power === "clear", "You don't have that power-up.");
      need(["wheel", "roulette", "board", "vote", "count"].includes(game.phase) && !game.roulette?.spin && !game.wheel?.spin, "Wait a moment, then try again.");
      const target = find(game, id);
      need(target && debtOf(target), "They aren't in debt.");
      target.points = 0;
      me.power = null;
      game.news = { by: me.name, power: "clear", on: target.name, n: (game.news?.n || 0) + 1 };
    },
    steal(game, me, { id }) {
      need(me.power === "steal", "You don't have that power-up.");
      need(game.phase === "count", "You can steal votes once they've been counted.");
      const target = find(game, id);
      const { totals } = game.award;
      need(target && target !== me && totals[id] > 0, "They have no votes to steal.");
      totals[me.id] = (totals[me.id] || 0) + totals[id];
      totals[id] = 0;
      me.power = null;
      game.news = { by: me.name, power: "steal", on: target.name, n: (game.news?.n || 0) + 1 };
    },
    decide(game) {
      need(game.phase === "count", "Count the votes first.");
      decide(game);
    },
    toBoard(game) {
      need(game.phase === "reveal", "Reveal the winner first.");
      game.phase = game.categories.every((c) => c.result) ? "finale" : "board";
    },
    again(game) {
      need(game.phase !== "lobby", "The show hasn't started yet.");
      Object.assign(game, { phase: "lobby", timer: null, wheel: null, roulette: null, award: null });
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
  const HOST_ONLY = new Set(["start", "remove", "skip", "closeBets", "pick", "closeVote", "decide", "toBoard", "again", "giveHost"]);

  function act(game, id, message, now) {
    const me = find(game, id);
    need(me, "You're no longer in this lobby.");
    const action = message?.do;
    need(typeof action === "string" && Object.hasOwn(ACTIONS, action), "Unknown action.");
    need(!HOST_ONLY.has(action) || me.id === game.host, "Only the host can do that.");
    ACTIONS[action](game, me, message, now);
  }

  // What one player is allowed to see. Tokens, other people's votes and power-ups, and
  // what hides behind the mystery slices never leave the server.
  function view(game, id, now) {
    const me = find(game, id);
    const { phase, wheel, roulette, award } = game;
    return {
      now, code: game.code, phase, since: game.since, host: game.host, you: id,
      players: game.players.map((p) => ({ id: p.id, name: p.name, points: p.points, online: p.online, mystery: !!p.power })),
      power: me?.power || null,
      news: game.news || null,
      categories: game.categories,
      wheel: phase === "wheel" ? wheel : null,
      roulette: phase === "roulette" ? {
        round: roulette.round, history: roulette.history, spin: roulette.spin, results: roulette.results,
        locked: Object.keys(roulette.locked), mine: roulette.bets[id] || {},
        stakes: Object.fromEntries(Object.entries(roulette.bets).map(([p, bets]) => [p, sum(bets)]))
      } : null,
      award: ["vote", "count", "reveal"].includes(phase) ? { index: award.index, voted: Object.keys(award.votes), mine: award.votes[id] || null, totals: award.totals } : null
    };
  }

  return { RULES, TIMES, RED, SPOTS, Refused, create, freshAwards, join, setOnline, act, tick, view, debtOf, spendable, sum };
})();
