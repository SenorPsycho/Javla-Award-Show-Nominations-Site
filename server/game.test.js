const test = require("node:test");
const assert = require("node:assert/strict");
require("../game.js");
require("../categories.js");
const Game = globalThis.JavlaGame;
const { RULES, TIMES } = Game;
// Small numbers keep the sums below easy to follow
Object.assign(RULES, { startPoints: 1000, maxDebt: 1000, bidMin: 500, raise: 50, chips: [50, 100, 250, 500], wheel: RULES.wheel.map((x) => (x === "?" ? x : x / 10)) });

function lobby(count, awards = 2) {
  const game = Game.create("TEST", Array.from({ length: awards }, (_, i) => ({ name: `Award ${i + 1}`, description: "" })));
  const host = Game.join(game, "Host", null, "token-host").id;
  const ids = Array.from({ length: count }, (_, i) => Game.join(game, `Player ${i + 1}`, null, `token-${i}`).id);
  return { game, ids, host, now: 1000, get players() { return game.players.filter((p) => p.id !== game.presenter); } };
}
const refused = (fn, pattern) => assert.throws(fn, (e) => e instanceof Game.Refused && pattern.test(e.message));
function toAuction(s, points) {
  s.game.phase = "twist";
  s.ids.forEach((id, i) => { s.players[i].points = points[i]; });
  s.game.ready = true;
  Game.act(s.game, s.host, { do: "onward" }, s.now);
  openBids(s);
}
// The award is presented, and the host opens the bidding
function openBids(s) {
  assert.equal(s.game.phase, "present");
  Game.tick(s.game, (s.now = s.game.timer.at));
  Game.act(s.game, s.host, { do: "onward" }, s.now);
}
const bid = (s, i, on, amount) => Game.act(s.game, s.ids[i], { do: "bid", on: s.ids[on], amount }, s.now);
const close = (s) => Game.act(s.game, s.host, { do: "closeAuction" }, s.now);
const result = (s) => { if (s.game.phase === "auction") close(s); Game.tick(s.game, (s.now += TIMES.sold)); return s.game.categories[0].result; };
// The host sends everyone on, and the cutscene plays out
const onward = (s) => {
  Game.act(s.game, s.host, { do: "onward" }, s.now);
  Game.tick(s.game, (s.now = s.game.timer.at));
  if (s.game.phase === "gala") { // the award show opens, and the first envelope waits for the host
    refused(() => Game.act(s.game, s.host, { do: "onward" }, s.now), /Not yet/);
    Game.tick(s.game, (s.now = s.game.timer.at));
    refused(() => Game.act(s.game, s.ids[1], { do: "onward" }, s.now), /Only the host/);
    return Game.act(s.game, s.host, { do: "onward" }, s.now);
  }
  if (!["lift", "chase"].includes(s.game.phase)) return;
  Game.act(s.game, s.host, { do: "onward" }, s.now); // these end on a title, which the host takes down
  s.now = (s.game.roulette?.opens > s.now ? s.game.roulette : s.game.race).opens;
};
// The intro plays out and the host brings out the wheel
const toWheel = (s) => { Game.tick(s.game, (s.now = s.game.timer.at)); Game.act(s.game, s.host, { do: "onward" }, s.now); };
const points = (s) => s.players.map((p) => p.points);

test("a lobby holds 15 players and the host, and starts with 2 players", () => {
  const full = lobby(15);
  refused(() => Game.join(full.game, "Extra", null, "x"), /full/);
  refused(() => Game.join(lobby(2).game, "player 1", null, "x"), /already has that name/);
  const alone = lobby(1);
  refused(() => Game.act(alone.game, alone.host, { do: "start" }, 0), /at least 2/);
  const pair = lobby(2);
  refused(() => Game.act(pair.game, pair.ids[1], { do: "start" }, 0), /Only the host/);
  Game.act(pair.game, pair.host, { do: "start" }, 0);
  assert.equal(pair.game.phase, "welcome");
});

test("the first person in hosts, can hand it over, and leaving before the show frees the seat", () => {
  const s = lobby(15);
  assert.deepEqual([s.game.host, s.game.presenter], [s.host, s.host]);
  Game.setOnline(s.game, s.ids[3], false, 0);
  assert.equal(Game.join(s.game, "player 4", null, "x").name, "player 4");
  refused(() => Game.join(s.game, "Extra", null, "y"), /full/);
  Game.act(s.game, s.host, { do: "giveHost", id: s.ids[1] }, 0);
  assert.equal(new Set(s.players.map((p) => p.colour)).size, 15, "the old host plays now, in a colour of their own");
  refused(() => Game.act(s.game, s.host, { do: "start" }, 0), /Only the host/);
  Game.setOnline(s.game, s.ids[1], false, 0);
  Game.act(s.game, s.ids[2], { do: "takeHost" }, 0);
  assert.deepEqual([s.game.host, s.game.presenter], [s.ids[2], s.ids[2]]);
});

test("in the lobby people can rename and leave, and the host role moves on", () => {
  const s = lobby(3);
  Game.act(s.game, s.ids[1], { do: "rename", name: "  New   name " }, 0);
  assert.equal(s.players[1].name, "New name");
  Game.act(s.game, s.ids[1], { do: "rename", name: "NEW NAME" }, 0);
  refused(() => Game.act(s.game, s.ids[1], { do: "rename", name: "player 3" }, 0), /already has that name/);
  refused(() => Game.act(s.game, s.ids[1], { do: "rename", name: " " }, 0), /Type a name/);
  Game.act(s.game, s.host, { do: "leave" }, 0);
  assert.equal(s.game.host, s.ids[0]);
  Game.act(s.game, s.ids[0], { do: "start" }, 0);
  refused(() => Game.act(s.game, s.ids[2], { do: "leave" }, 0), /before the show/);
  const alone = lobby(0);
  Game.act(alone.game, alone.host, { do: "leave" }, 0);
  assert.equal(Game.join(alone.game, "Next", null, "n").id, alone.game.host);
});

test("the host runs the show and never plays", () => {
  const s = lobby(2), host = (message) => Game.act(s.game, s.host, message, s.now);
  host({ do: "start" });
  toWheel(s);
  host({ do: "onward" });
  assert.deepEqual([...s.game.wheel.order].sort(), [...s.ids].sort(), "no spin for the host");
  refused(() => host({ do: "spin" }), /isn't your turn/);
  while (!s.game.ready) {
    Game.act(s.game, s.game.wheel.order[s.game.wheel.turn], { do: "spin" }, s.now);
    for (let i = 0; i < 2; i++) Game.tick(s.game, (s.now = s.game.timer.at));
  }
  onward(s);
  for (const message of [{ do: "bet", spot: "red", amount: 50 }, { do: "lock" }]) refused(() => host(message), /hosting tonight/);
  for (const id of s.ids) Game.act(s.game, id, { do: "lock" }, s.now);
  assert.ok(s.game.roulette.spin, "nobody waits for the host");
  toAuction(s, [500, 500]);
  refused(() => host({ do: "bid", on: s.ids[0], amount: 50 }), /hosting tonight/);
  refused(() => Game.act(s.game, s.ids[0], { do: "bid", on: s.host, amount: 50 }, s.now), /isn't a bid/);
});

test("a player can stand in when the host drops out, and the host gets the show back", () => {
  const s = lobby(3);
  Game.act(s.game, s.host, { do: "start" }, s.now);
  refused(() => Game.act(s.game, s.ids[0], { do: "takeHost" }, s.now), /still here/);
  refused(() => Game.act(s.game, s.host, { do: "giveHost", id: s.ids[0] }, s.now), /before it starts/);
  Game.setOnline(s.game, s.host, false, s.now);
  Game.act(s.game, s.ids[0], { do: "takeHost" }, s.now);
  Game.tick(s.game, (s.now = s.game.timer.at));
  Game.act(s.game, s.ids[0], { do: "onward" }, s.now);
  assert.ok(s.game.wheel.order.includes(s.ids[0]), "the stand-in still plays");
  assert.deepEqual([s.game.host, s.game.presenter], [s.ids[0], s.host]);
  Game.join(s.game, "", "token-host", "x");
  assert.equal(s.game.host, s.host);
  Game.setOnline(s.game, s.host, false, s.now);
  Game.act(s.game, s.ids[0], { do: "takeHost" }, s.now);
  Game.act(s.game, s.ids[0], { do: "again" }, s.now);
  assert.deepEqual([s.game.players.length, s.game.host, s.game.presenter], [3, s.ids[0], s.ids[0]]);
});

test("the host can start over in the middle of a show", () => {
  const s = lobby(3);
  Game.act(s.game, s.host, { do: "start" }, s.now);
  toWheel(s);
  Game.act(s.game, s.host, { do: "onward" }, s.now);
  Game.act(s.game, s.game.wheel.order[0], { do: "spin" }, s.now);
  Game.act(s.game, s.host, { do: "again" }, s.now);
  assert.equal(s.game.phase, "lobby");
  assert.equal(Game.tick(s.game, s.now + 60000), false, "nothing from the old show may still run");
  assert.equal(s.game.players.length, 4);
  Game.act(s.game, s.host, { do: "start" }, s.now);
  assert.ok(s.players.every((p) => p.points === RULES.startPoints && !p.power));
});

test("everyone spins the wheel exactly once, in turn", () => {
  const s = lobby(15);
  Game.act(s.game, s.host, { do: "start" }, s.now);
  Game.tick(s.game, (s.now += TIMES.countdown + TIMES.welcome));
  assert.equal(Game.tick(s.game, (s.now += 600000)), false, "the intro waits for the host");
  assert.deepEqual([s.game.phase, Game.view(s.game, s.ids[3], s.now).ready], ["welcome", true]);
  refused(() => Game.act(s.game, s.ids[1], { do: "onward" }, s.now), /Only the host/);
  Game.act(s.game, s.host, { do: "onward" }, s.now);
  assert.equal(s.game.phase, "wheel");
  refused(() => Game.act(s.game, s.game.wheel.order[0], { do: "spin" }, s.now), /hasn't started/);
  refused(() => Game.act(s.game, s.ids[1], { do: "onward" }, s.now), /Only the host/);
  Game.act(s.game, s.host, { do: "onward" }, s.now);
  const spun = [];
  while (!s.game.ready) {
    const { order, turn } = s.game.wheel;
    const id = order[turn];
    const p = s.players.find((x) => x.id === id);
    refused(() => Game.act(s.game, s.ids.find((x) => x !== id), { do: "spin" }, s.now), /turn/);
    Game.act(s.game, id, { do: "spin" }, s.now);
    refused(() => Game.act(s.game, id, { do: "spin" }, s.now), /busy/);
    assert.equal(p.points, RULES.startPoints, "points must not change before the wheel stops");
    const prize = RULES.wheel[s.game.wheel.spin.slice];
    Game.tick(s.game, (s.now += TIMES.wheelSpin));
    if (prize === "?") assert.ok(["clear", "steal"].includes(p.power)); else assert.equal(p.points, RULES.startPoints + prize);
    spun.push(id);
    Game.tick(s.game, (s.now += TIMES.wheelRest));
  }
  assert.deepEqual([...spun].sort(), [...s.ids].sort());
  assert.equal(Game.tick(s.game, (s.now += 600000)), false, "the show waits for the host");
  assert.deepEqual([s.game.phase, Game.view(s.game, s.ids[3], s.now).ready], ["wheel", true]);
  refused(() => Game.act(s.game, s.ids[1], { do: "onward" }, s.now), /Only the host/);
  Game.act(s.game, s.host, { do: "onward" }, s.now);
  assert.equal(s.game.phase, "lift");
  refused(() => Game.act(s.game, s.host, { do: "onward" }, s.now), /Not yet/);
  Game.tick(s.game, (s.now += TIMES.lift));
  assert.equal(Game.tick(s.game, (s.now += 600000)), false, "the title stays until the host opens the table");
  assert.deepEqual([s.game.phase, s.game.ready], ["lift", true]);
  refused(() => Game.act(s.game, s.ids[1], { do: "onward" }, s.now), /Only the host/);
  Game.act(s.game, s.host, { do: "onward" }, s.now);
  assert.equal(s.game.phase, "roulette");
  refused(() => Game.act(s.game, s.ids[1], { do: "bet", spot: "red", amount: 10 }, s.now), /isn't open/);
  refused(() => Game.act(s.game, s.ids[1], { do: "lock" }, s.now), /isn't open/);
  s.now += TIMES.tableIn;
  Game.act(s.game, s.ids[1], { do: "lock" }, s.now);
});

test("the wheel turns the way it was swiped", () => {
  for (const [way, kept] of [[-1, -1], [1, 1], [undefined, 1], ["x", 1]]) {
    const s = lobby(2);
    Game.act(s.game, s.host, { do: "start" }, 0);
    toWheel(s);
    Game.act(s.game, s.host, { do: "onward" }, 0);
    Game.act(s.game, s.game.wheel.order[0], { do: "spin", way }, 0);
    assert.equal(s.game.wheel.spin.way, kept);
  }
});

test("roulette runs its rounds, pays correctly and allows debt up to the limit", () => {
  const s = lobby(2);
  s.game.phase = "roulette";
  s.game.wheel = { spin: null };
  s.game.roulette = { round: 1, history: [], opens: 0, bets: {}, locked: {}, spin: null, results: null };
  const [a, b] = s.players;
  for (let round = 1; round <= RULES.rounds; round++) {
    assert.equal(s.game.roulette.round, round);
    a.points = 0;
    b.points = 40;
    Game.act(s.game, a.id, { do: "bet", spot: "red", amount: RULES.maxDebt }, s.now);
    refused(() => Game.act(s.game, a.id, { do: "bet", spot: "red", amount: 1 }, s.now), /in debt/);
    refused(() => Game.act(s.game, a.id, { do: "bet", spot: "toString", amount: 1 }, s.now), /isn't a bet/);
    refused(() => Game.act(s.game, a.id, { do: "bet", spot: "red", amount: -5 }, s.now), /isn't a bet/);
    Game.act(s.game, b.id, { do: "bet", spot: "17", amount: 10 }, s.now);
    Game.act(s.game, b.id, { do: "bet", spot: "second", amount: 10 }, s.now);
    Game.act(s.game, a.id, { do: "lock" }, s.now);
    assert.equal(s.game.roulette.spin, null);
    Game.act(s.game, b.id, { do: "lock" }, s.now);
    const n = s.game.roulette.spin.number;
    Game.tick(s.game, (s.now += TIMES.rouletteSpin));
    assert.equal(a.points, Game.RED.has(n) ? RULES.maxDebt : -RULES.maxDebt);
    assert.equal(b.points, 40 + (n === 17 ? 350 : -10) + (n >= 13 && n <= 24 ? 20 : -10));
    Game.tick(s.game, (s.now += TIMES.rouletteRest));
  }
  onward(s);
  assert.equal(s.game.phase, "race");
  refused(() => Game.act(s.game, a.id, { do: "back", horse: 1 }, s.now - 1), /isn't open/);
  for (let i = 0; i < RULES.races; i++) {
    Game.act(s.game, s.host, { do: "closeBets" }, s.now);
    Game.tick(s.game, (s.now += TIMES.raceRun + TIMES.raceRest));
  }
  Game.act(s.game, s.host, { do: "onward" }, s.now);
  assert.equal(s.game.phase, "twist");
  b.power = "clear";
  refused(() => Game.act(s.game, b.id, { do: "clearDebt", id: a.id }, s.now), /right now/);
  Game.tick(s.game, (s.now += TIMES.twist));
  assert.equal(s.game.phase, "twist", "bidding waits for the host");
  Game.act(s.game, s.host, { do: "onward" }, s.now);
  refused(() => bid(s, 1, 1, 50), /closed/);
  refused(() => Game.act(s.game, s.host, { do: "onward" }, s.now), /Not yet/);
  Game.tick(s.game, (s.now += TIMES.present));
  assert.equal(Game.tick(s.game, (s.now += 600000)), false, "nobody bids until the host opens it");
  refused(() => Game.act(s.game, s.ids[1], { do: "onward" }, s.now), /Only the host/);
  Game.act(s.game, s.host, { do: "onward" }, s.now);
  assert.equal(s.game.phase, "auction");
  a.points = a.shown = -5;
  Game.act(s.game, b.id, { do: "clearDebt", id: a.id }, s.now);
  assert.equal(a.points, 0);
});

test("roulette: the betting clock spins one number for the whole table, and chips on it count", () => {
  const s = lobby(2);
  const [a, b] = s.players;
  s.game.phase = "wheel";
  s.game.wheel = { order: [a.id], turn: 0, spin: { slice: 0, offset: 0 }, rest: 0, open: true };
  s.game.timer = { at: s.now, next: "nextTurn" };
  Game.tick(s.game, s.now);
  onward(s);
  Game.act(s.game, a.id, { do: "bet", spot: "red", amount: 50 }, s.now);
  const seen = () => [a, b].map((p) => Game.view(s.game, p.id, s.now).roulette);
  for (const v of seen()) assert.deepEqual([v.bets[a.id], v.ends], [{ red: 50 }, s.now + TIMES.betting]);
  Game.tick(s.game, (s.now += TIMES.betting));
  const [x, y] = seen();
  assert.ok(x.spin);
  assert.deepEqual(x.spin, y.spin);
  const before = a.points;
  Game.tick(s.game, (s.now += TIMES.rouletteSpin));
  assert.equal(a.points - before, Game.RED.has(x.spin.number) ? 50 : -50);
});

// Skips to the first race, with the betting open
function toRaces(count, points = []) {
  const s = lobby(count);
  s.game.phase = "roulette";
  s.game.roulette = { round: RULES.rounds };
  s.game.ready = true;
  s.players.forEach((p, i) => { p.points = points[i] ?? RULES.startPoints; });
  onward(s);
  return { ...s, act: (p, message) => Game.act(s.game, p.id, message, s.now), get now() { return s.now; }, set now(at) { s.now = at; } };
}

test("races: one horse each, the same race for all, and the winner pays its odds", () => {
  const s = toRaces(4, [2000, -100, 0, 300]), [a, b, c, d] = s.players, { act } = s;
  refused(() => act(a, { do: "back", horse: 6, amount: 50 }), /isn't running/);
  refused(() => act(a, { do: "back", horse: 1, amount: -5 }), /isn't a bet/);
  act(a, { do: "back", horse: 0, amount: 1500 });
  act(a, { do: "back", horse: 3, amount: 500 }); // everything moves to the other horse
  assert.deepEqual(s.game.race.bets[a.id], { horse: 3, amount: 2000 });
  refused(() => act(a, { do: "back", horse: 3, amount: 1001 }), /up to 3000/);
  act(b, { do: "back", horse: 1, amount: 500 }); // even in debt
  refused(() => act(b, { do: "back", horse: 1, amount: 401 }), /up to 900/);
  act(d, { do: "back", horse: 2 }); // picked one, but never bet on it
  for (const p of [a, b, c]) act(p, { do: "lock" });
  refused(() => act(a, { do: "back", horse: 3 }), /locked in/);
  refused(() => act(a, { do: "clearBets" }), /locked in/);
  assert.equal(s.game.race.run, null);
  act(d, { do: "lock" });
  const { run, odds } = s.game.race;
  assert.deepEqual([...run.order].sort(), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual([...odds].sort((x, y) => x - y), RULES.odds);
  refused(() => act(d, { do: "back", horse: 1 }), /closed/);
  Game.tick(s.game, (s.now += TIMES.raceRun - 1));
  assert.equal(a.points, 2000, "points must not change before the finish");
  Game.tick(s.game, (s.now += 1));
  const [first] = run.order;
  assert.equal(a.points, first === 3 ? 2000 + 2000 * odds[3] : 0);
  assert.equal(b.points, first === 1 ? -100 + 500 * odds[1] : -600);
  assert.deepEqual([c.points, d.points, Object.keys(s.game.race.results)], [0, 300, [a.id, b.id]]);
  Game.tick(s.game, (s.now += TIMES.raceRest));
  assert.deepEqual([s.game.race.round, s.game.race.winners, s.game.race.bets], [1, [first], { [a.id]: { horse: 3, amount: 2000 }, [b.id]: { horse: 1, amount: 500 } }]);
  assert.ok(s.game.ready, "one race, then the host moves the show on");
});

test("races: the clock or the host starts them, leavers don't hold them up, and the last one waits for the host", (t) => {
  const usual = RULES.races;
  RULES.races = 3; // the rules can still hold a longer race day
  t.after(() => { RULES.races = usual; });
  const s = toRaces(3), [a, b, c] = s.players, { act } = s;
  act(b, { do: "back", horse: 2, amount: 100 });
  refused(() => act(b, { do: "closeBets" }), /Only the host/);
  act(b, { do: "clearBets" });
  Game.tick(s.game, (s.now = s.game.timer.at));
  assert.ok(s.game.race.run, "betting time is over");
  refused(() => act({ id: s.host }, { do: "closeBets" }), /Not yet/);
  Game.tick(s.game, (s.now += TIMES.raceRun + TIMES.raceRest));
  act(a, { do: "lock" });
  act(b, { do: "lock" });
  Game.setOnline(s.game, c.id, false, s.now);
  assert.ok(s.game.race.run);
  assert.equal(Game.view(s.game, b.id, s.now).race.run.seed, s.game.race.run.seed);
  Game.tick(s.game, (s.now += TIMES.raceRun + TIMES.raceRest));
  act({ id: s.host }, { do: "closeBets" });
  Game.tick(s.game, (s.now += TIMES.raceRun + TIMES.raceRest));
  assert.deepEqual([s.game.phase, s.game.ready, s.game.race.round], ["race", true, 3]);
  assert.equal(b.points, RULES.startPoints);
});

test("a horse wins about as often as its odds say", () => {
  const wins = [0, 0, 0, 0, 0, 0], races = 6000;
  for (let i = 0; i < races; i++) wins[Game.runRace(RULES.odds)[0]]++;
  const chances = RULES.odds.map((o) => 1 / (o + 1)), total = chances.reduce((a, b) => a + b);
  wins.forEach((n, i) => assert.ok(Math.abs(n / races - chances[i] / total) < 0.035, `horse at ${RULES.odds[i]} to 1 won ${n}`));
});

test("the highest bid takes the award, and an outbid bidder gets their points back at once", () => {
  const s = lobby(3);
  toAuction(s, [600, 500, 300]);
  bid(s, 0, 0, 100);
  bid(s, 1, 1, 250);
  assert.deepEqual(points(s), [600, 250, 300]);
  bid(s, 0, 0, 600);
  assert.deepEqual(points(s), [0, 500, 300]);
  assert.equal(result(s).winner, "Player 1");
  assert.deepEqual(points(s), [0, 500, 300]);
  assert.equal(s.game.phase, "present", "the next award comes up by itself");
  assert.equal(s.game.award.index, 1);
});

test("debt doesn't hold anyone back in the auction, but winning in debt brings a punishment", () => {
  const s = lobby(3, 4);
  toAuction(s, [800, -200, 0]);
  refused(() => bid(s, 1, 1, RULES.bidMin + 50), /that many/);
  bid(s, 1, 1, RULES.bidMin); // on credit
  assert.equal(s.players[1].points, -200 - RULES.bidMin);
  bid(s, 0, 0, 600);
  assert.deepEqual(points(s), [200, -200, 0], "outbid, so the credit is undone");
  close(s); Game.tick(s.game, (s.now += TIMES.sold)); openBids(s);
  bid(s, 0, 1, 100); // a present for somebody in debt leaves the debt alone
  close(s); Game.tick(s.game, (s.now += TIMES.sold)); openBids(s);
  bid(s, 2, 2, 50);
  close(s); Game.tick(s.game, (s.now += TIMES.sold)); openBids(s);
  bid(s, 2, 2, 50);
  close(s); Game.tick(s.game, (s.now += TIMES.sold));
  assert.deepEqual(points(s), [100, -200, -100]);
  onward(s);
  const host = (action) => Game.act(s.game, s.host, { do: action }, s.now);
  const act = (i, message) => Game.act(s.game, s.ids[i], message, s.now), won = () => s.game.categories[s.game.award.index].result;
  host("openEnvelope");
  assert.equal(won().punishment, undefined, "no debt, no punishment");
  refused(() => act(0, { do: "move", move: "punish" }), /isn't a move/);
  host("nextAward");
  host("openEnvelope");
  assert.equal(won().id, s.ids[1]);
  assert.ok(won().punishment && won().debt === 200, "also when it was a present, which only cost the bid");
  host("nextAward");
  host("openEnvelope");
  const first = won().punishment;
  assert.ok(first.do && first.says && won().debt === 100);
  refused(() => act(0, { do: "move", move: "punish" }), /isn't yours/);
  act(2, { do: "move", move: "punish" });
  assert.equal(s.game.award.speech.punished, true);
  host("nextAward");
  host("openEnvelope");
  assert.ok(won().punishment.do !== first.do, "a different one every time");
});

test("clearing a debt while your bid on credit is up doesn't make points", () => {
  for (const [start, back] of [[200, 200], [-300, 0]]) {
    const s = lobby(2);
    toAuction(s, [5000, start]);
    bid(s, 1, 1, 500);
    s.players[1].power = "clear";
    Game.act(s.game, s.ids[1], { do: "clearDebt", id: s.ids[1] }, s.now);
    assert.equal(s.players[1].points, 0);
    bid(s, 0, 0, 600);
    assert.equal(s.players[1].points, back);
  }
});

test("nobody wins an award without a bid", () => {
  const s = lobby(2);
  toAuction(s, [50, 50]);
  assert.equal(result(s).winner, null);
});

test("bids have to be real, affordable and higher than the last one", () => {
  const s = lobby(2);
  toAuction(s, [600, 700]);
  for (const amount of [-5, 0, 1.5, "5"]) refused(() => bid(s, 0, 0, amount), /isn't a bid/);
  refused(() => bid(s, 0, 0, RULES.raise - 1), /start at/);
  refused(() => bid(s, 0, 0, 601), /that many/);
  bid(s, 0, 0, 100);
  refused(() => bid(s, 0, 0, 200), /already the highest/);
  refused(() => bid(s, 1, 1, 100), /at 100 now/);
  bid(s, 0, 1, 600); // the points in the old bid count when you raise it
  assert.deepEqual(points(s), [0, 700]);
  refused(() => Game.act(s.game, s.ids[1], { do: "closeAuction" }, s.now), /Only the host/);
  close(s);
  refused(() => bid(s, 1, 1, 650), /closed/);
});

test("a late bid keeps the auction open, then the clock closes it", () => {
  const s = lobby(2);
  toAuction(s, [300, 300]);
  s.now += TIMES.auction - 1000;
  bid(s, 0, 0, 50);
  Game.tick(s.game, (s.now += TIMES.lastCall - 1));
  assert.equal(s.game.phase, "auction");
  Game.tick(s.game, s.now + 1);
  assert.equal(s.game.phase, "sold");
});

test("steal takes the award for good at the top bidder's cost, during the bidding or just after", () => {
  for (const after of [false, true]) {
    const s = lobby(3);
    toAuction(s, [500, 100, 0]);
    s.players[2].power = "steal";
    refused(() => Game.act(s.game, s.ids[2], { do: "steal" }, s.now), /nothing to steal/);
    bid(s, 0, 0, 500);
    if (after) close(s); else s.now = s.game.timer.at - 1000;
    Game.act(s.game, s.ids[2], { do: "steal" }, s.now);
    assert.equal(s.game.phase, "sold", "a steal ends the bidding at once");
    refused(() => bid(s, 1, 1, 600), /closed/);
    assert.deepEqual(Game.view(s.game, s.ids[0], s.now).news, { power: "steal", n: 1 }, "everyone hears about it, but not who did it");
    refused(() => Game.act(s.game, s.ids[2], { do: "steal" }, s.now), /don't have/);
    const r = result(s);
    assert.deepEqual([r.winner, r.stolen], ["Player 3", true]);
    assert.deepEqual(points(s), [0, 100, 0]);
  }
});

test("who bids and who wins stays secret until the envelope is opened", () => {
  const s = lobby(3);
  toAuction(s, [500, 400, -100]);
  const look = (i) => Game.view(s.game, s.ids[i], s.now);
  bid(s, 0, 0, 200);
  assert.equal(look(0).award.mine, s.ids[0]);
  assert.equal(look(0).players[1].points, 300);
  for (const i of [1, 2]) {
    assert.deepEqual([look(i).award.mine, look(i).award.paying, look(i).award.amount], [null, 0, 200]);
    assert.equal(look(i).players[1].points, 500, "a drop in points would give the bidder away");
  }
  result(s);
  openBids(s);
  while (!s.game.ready) Game.tick(s.game, (s.now = s.game.timer.at));
  assert.deepEqual(look(1).categories[1].result, { sold: false, bid: 0 });
  onward(s);
  for (const i of [0, 1, 2]) {
    assert.deepEqual(look(i).categories[0].result, { sold: true, bid: 200 });
    if (i) assert.equal(look(i).players[1].points, 500);
  }
  refused(() => Game.act(s.game, s.ids[1], { do: "openEnvelope" }, s.now), /Only the host/);
  refused(() => Game.act(s.game, s.host, { do: "nextAward" }, s.now), /envelope first/);
  Game.act(s.game, s.host, { do: "openEnvelope" }, s.now);
  assert.equal(look(2).categories[0].result.winner, "Player 1");
  assert.equal(look(2).categories[1].result.winner, undefined);
  Game.act(s.game, s.host, { do: "nextAward" }, s.now);
  Game.act(s.game, s.host, { do: "openEnvelope" }, s.now);
  Game.act(s.game, s.host, { do: "nextAward" }, s.now);
  assert.equal(s.game.phase, "finale");
  assert.equal(look(2).players[1].points, 300);
});

test("clear debt works on anyone in debt, once", () => {
  const s = lobby(2);
  toAuction(s, [0, -80]);
  s.players[0].power = "clear";
  refused(() => Game.act(s.game, s.ids[0], { do: "clearDebt", id: s.ids[0] }, s.now), /aren't in debt/);
  Game.act(s.game, s.ids[0], { do: "clearDebt", id: s.ids[1] }, s.now);
  assert.equal(s.players[1].points, 0);
  assert.equal(s.players[0].power, null);
  assert.deepEqual(Game.view(s.game, s.ids[1], s.now).news, { power: "clear", by: s.ids[0], on: s.ids[1], n: 1 }, "everyone hears about it");
});

test("people who drop out can come back", () => {
  const s = lobby(3);
  toAuction(s, [10, 10, 10]);
  Game.setOnline(s.game, s.ids[2], false, s.now);
  assert.equal(Game.join(s.game, "", "token-2", "x").id, s.ids[2]);
});

test("a surprise stays secret, even from its owner, until the end", () => {
  const s = lobby(3);
  Game.act(s.game, s.host, { do: "start" }, 0);
  s.game.mystery = ["steal", "clear"];
  s.players[1].power = "steal";
  const look = (i) => Game.view(s.game, s.ids[i], 0);
  toWheel(s);
  for (const i of [0, 1, 2]) for (const secret of ["token", "steal", "clear"]) assert.ok(!JSON.stringify(look(i)).includes(secret), secret);
  assert.equal(look(1).players[2].mystery, true);
  toAuction(s, [10, 10, 10]);
  assert.equal(look(1).power, "steal");
  assert.ok(!JSON.stringify(look(2)).includes("steal"));
});

test("everyone has a look of their own", () => {
  const s = lobby(1);
  Object.assign(s.players[0], { colour: 3, hat: 2 });
  const same = Game.join(s.game, "Same", null, "a", { colour: 3, hat: 2 });
  assert.notEqual(same.colour, 3, "a taken colour is swapped for a free one");
  assert.equal(same.hat, 2, "hats can be shared");
  const odd = Game.join(s.game, "Odd", null, "b", { colour: "red", hat: 99 });
  assert.ok(odd.colour >= 0 && odd.colour < 15 && odd.hat >= 0 && odd.hat < 15);
  refused(() => Game.act(s.game, same.id, { do: "dress", colour: 3, hat: 1 }, 0), /already has that colour/);
  refused(() => Game.act(s.game, same.id, { do: "dress", colour: 1.5, hat: 1 }, 0), /isn't a look/);
  const free = [0, 1, 2].find((c) => !s.players.some((p) => p.colour === c));
  Game.act(s.game, same.id, { do: "dress", colour: free, hat: 14 }, 0);
  const seen = Game.view(s.game, s.host, 0).players[2];
  assert.deepEqual([seen.colour, seen.hat], [free, 14]);
  const full = lobby(15);
  assert.equal(new Set(full.players.map((p) => p.colour)).size, 15);
  Game.act(full.game, full.host, { do: "start" }, 0);
  refused(() => Game.act(full.game, full.host, { do: "dress", colour: 0, hat: 0 }, 0), /before the show/);
});

test("the winner gets the stage for a speech, and nobody else does", () => {
  const s = lobby(3);
  toAuction(s, [500, 500, 500]);
  bid(s, 1, 1, 100);
  for (let i = 0; i < 2; i++) { if (i) openBids(s); close(s); Game.tick(s.game, (s.now += TIMES.sold)); }
  onward(s);
  const say = (i, line) => Game.act(s.game, s.ids[i], { do: "say", line }, s.now);
  refused(() => say(1, "early"), /isn't yours/);
  Game.act(s.game, s.host, { do: "openEnvelope" }, s.now);
  refused(() => say(0, "me!"), /isn't yours/);
  say(1, "  Thank   you ");
  Game.act(s.game, s.ids[1], { do: "move", move: "bow" }, s.now);
  refused(() => Game.act(s.game, s.ids[1], { do: "move", move: "fly" }, s.now), /isn't a move/);
  const { award, categories } = Game.view(s.game, s.ids[2], s.now);
  assert.deepEqual([award.speech.line, award.speech.said, award.speech.move, categories[0].result.id], ["Thank you", 1, "bow", s.ids[1]]);
  say(1, "x".repeat(500));
  assert.equal(s.game.award.speech.line.length, 140);
  Game.tick(s.game, (s.now += TIMES.envelope + TIMES.speech));
  refused(() => say(1, "one more"), /isn't yours/);
  Game.act(s.game, s.host, { do: "nextAward" }, s.now);
  Game.act(s.game, s.host, { do: "openEnvelope" }, s.now);
  assert.equal(s.game.award.speech, undefined, "nobody won it, so nobody speaks");
});

test("a penalty can be mooed off, a duo comes up together, and the clip plays in between", () => {
  const s = lobby(3);
  s.game.categories = Game.freshAwards([{ name: "Cow", penalty: "moo" }, { name: "Duo", pair: true }]);
  s.game.moment = { after: 1, video: "clip.mp4", seconds: 20 };
  toAuction(s, [500, 500, 500]);
  for (let i = 0; i < 2; i++) { if (i) openBids(s); bid(s, 1, 1, 100); close(s); Game.tick(s.game, (s.now += TIMES.sold)); }
  onward(s);
  const host = (action) => Game.act(s.game, s.host, { do: action }, s.now);
  const act = (i, message) => Game.act(s.game, s.ids[i], message, s.now);
  host("openEnvelope");
  refused(() => act(1, { do: "partner", id: s.ids[2] }), /can't bring anyone/);
  act(1, { do: "move", move: "moo" });
  assert.equal(s.game.award.speech.mooed, true);
  host("nextAward");
  const seen = Game.view(s.game, s.ids[2], s.now);
  assert.deepEqual([seen.phase, seen.moment.seconds, seen.categories[0].result.id, seen.categories[1].result.id], ["moment", 20, s.ids[1], undefined]);
  refused(() => act(1, { do: "skipMoment" }), /Only the host/);
  Game.tick(s.game, (s.now = s.game.timer.at));
  assert.deepEqual([s.game.phase, s.game.award.index], ["reveal", 1]);
  host("openEnvelope");
  refused(() => act(1, { do: "move", move: "moo" }), /isn't a move/);
  refused(() => act(2, { do: "say", line: "hi" }), /isn't yours/);
  refused(() => act(1, { do: "partner", id: s.ids[1] }), /somebody else/);
  act(1, { do: "partner", id: s.ids[2] });
  refused(() => act(1, { do: "partner", id: s.ids[0] }), /can't bring anyone/);
  act(2, { do: "say", line: "hi" });
  assert.deepEqual([s.game.award.speech.by, s.game.categories[1].result.partner.name], [s.ids[2], "Player 3"]);
  host("nextAward");
  refused(() => act(1, { do: "goodbye" }), /Only the host/);
  host("goodbye");
  assert.equal(s.game.phase, "goodbye");
  host("again");
  assert.equal(s.game.phase, "lobby");
});
