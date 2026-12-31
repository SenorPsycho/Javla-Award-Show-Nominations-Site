const test = require("node:test");
const assert = require("node:assert/strict");
require("../game.js");
const Game = globalThis.JavlaGame;
const { RULES, TIMES } = Game;

function lobby(count, awards = 2) {
  const game = Game.create("TEST", Array.from({ length: awards }, (_, i) => ({ name: `Award ${i + 1}`, description: "" })));
  const ids = Array.from({ length: count }, (_, i) => Game.join(game, `Player ${i + 1}`, null, `token-${i}`).id);
  return { game, ids, host: ids[0], now: 1000 };
}
const refused = (fn, pattern) => assert.throws(fn, (e) => e instanceof Game.Refused && pattern.test(e.message));
function toAuction(s, points) {
  s.game.phase = "board";
  s.ids.forEach((id, i) => { s.game.players[i].points = points[i]; });
  Game.act(s.game, s.host, { do: "pick", index: 0 }, s.now);
}
const bid = (s, i, on, amount) => Game.act(s.game, s.ids[i], { do: "bid", on: s.ids[on], amount }, s.now);
const close = (s) => Game.act(s.game, s.host, { do: "closeAuction" }, s.now);
const result = (s) => { if (s.game.phase === "auction") close(s); Game.act(s.game, s.host, { do: "decide" }, s.now); return s.game.categories[0].result; };

test("a lobby holds 15 and starts with 2", () => {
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
  assert.equal(s.game.host, s.ids[0]);
  Game.setOnline(s.game, s.ids[3], false, 0);
  assert.equal(Game.join(s.game, "player 4", null, "x").name, "player 4");
  refused(() => Game.join(s.game, "Extra", null, "y"), /full/);
  Game.act(s.game, s.host, { do: "giveHost", id: s.ids[1] }, 0);
  refused(() => Game.act(s.game, s.host, { do: "start" }, 0), /Only the host/);
  Game.setOnline(s.game, s.ids[1], false, 0);
  assert.equal(Game.join(s.game, "Player 2", null, "z").id, s.game.host, "a lobby never stays without a host");
});

test("in the lobby people can rename and leave, and the host role moves on", () => {
  const s = lobby(3);
  Game.act(s.game, s.ids[1], { do: "rename", name: "  New   name " }, 0);
  assert.equal(s.game.players[1].name, "New name");
  Game.act(s.game, s.ids[1], { do: "rename", name: "NEW NAME" }, 0);
  refused(() => Game.act(s.game, s.ids[1], { do: "rename", name: "player 3" }, 0), /already has that name/);
  refused(() => Game.act(s.game, s.ids[1], { do: "rename", name: " " }, 0), /Type a name/);
  Game.act(s.game, s.host, { do: "leave" }, 0);
  assert.equal(s.game.host, s.ids[1]);
  Game.act(s.game, s.ids[1], { do: "start" }, 0);
  refused(() => Game.act(s.game, s.ids[2], { do: "leave" }, 0), /before the show/);
  const alone = lobby(1);
  Game.act(alone.game, alone.host, { do: "leave" }, 0);
  assert.equal(Game.join(alone.game, "Next", null, "n").id, alone.game.host);
});

test("the host can start over in the middle of a show", () => {
  const s = lobby(3);
  Game.act(s.game, s.host, { do: "start" }, s.now);
  Game.act(s.game, s.host, { do: "skip" }, s.now);
  Game.act(s.game, s.game.wheel.order[0], { do: "spin" }, s.now);
  Game.act(s.game, s.host, { do: "again" }, s.now);
  assert.equal(s.game.phase, "lobby");
  assert.equal(Game.tick(s.game, s.now + 60000), false, "nothing from the old show may still run");
  assert.equal(s.game.players.length, 3);
  Game.act(s.game, s.host, { do: "start" }, s.now);
  assert.ok(s.game.players.every((p) => p.points === RULES.startPoints && !p.power));
});

test("everyone spins the wheel exactly once, in turn", () => {
  const s = lobby(15);
  Game.act(s.game, s.host, { do: "start" }, s.now);
  Game.tick(s.game, (s.now += TIMES.welcome));
  const spun = [];
  while (s.game.phase === "wheel") {
    const { order, turn } = s.game.wheel;
    const id = order[turn];
    const p = s.game.players.find((x) => x.id === id);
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
  assert.equal(s.game.phase, "roulette");
});

test("the wheel turns the way it was swiped", () => {
  for (const [way, kept] of [[-1, -1], [1, 1], [undefined, 1], ["x", 1]]) {
    const s = lobby(2);
    Game.act(s.game, s.host, { do: "start" }, 0);
    Game.act(s.game, s.host, { do: "skip" }, 0);
    Game.act(s.game, s.game.wheel.order[0], { do: "spin", way }, 0);
    assert.equal(s.game.wheel.spin.way, kept);
  }
});

test("roulette runs its rounds, pays correctly and allows debt up to the limit", () => {
  const s = lobby(2);
  s.game.phase = "roulette";
  s.game.wheel = { spin: null };
  s.game.roulette = { round: 1, history: [], bets: {}, locked: {}, spin: null, results: null };
  const [a, b] = s.game.players;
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
  assert.equal(s.game.phase, "slots");
  for (let i = 0; i < RULES.slotRounds; i++) {
    Game.act(s.game, a.id, { do: "closeSlots" }, s.now);
    Game.tick(s.game, (s.now += TIMES.slotsRest));
  }
  assert.equal(s.game.phase, "twist");
  b.power = "clear";
  refused(() => Game.act(s.game, b.id, { do: "clearDebt", id: a.id }, s.now), /right now/);
  Game.tick(s.game, (s.now += TIMES.twist));
  assert.equal(s.game.phase, "board");
  a.points = -5;
  Game.act(s.game, b.id, { do: "clearDebt", id: a.id }, s.now);
  assert.equal(a.points, 0);
});

test("roulette: the betting clock spins one number for the whole table, and chips on it count", () => {
  const s = lobby(2);
  const [a, b] = s.game.players;
  s.game.phase = "wheel";
  s.game.wheel = { order: [a.id], turn: 0, spin: { slice: 0, offset: 0 }, rest: 0 };
  s.game.timer = { at: s.now, next: "nextTurn" };
  Game.tick(s.game, s.now);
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

test("slots: sit out, play on in debt, and get paid what the reels say", () => {
  const s = lobby(3);
  s.game.phase = "slots";
  s.game.slots = { round: 1, stakes: {}, locked: {}, spins: {}, reels: {}, results: {}, closed: false };
  const [a, b, c] = s.game.players;
  Object.assign(a, { points: RULES.slotMin * 4 });
  Object.assign(b, { points: -100 });
  c.points = 0;
  const act = (p, message) => Game.act(s.game, p.id, message, s.now);
  act(a, { do: "stake", amount: RULES.slotMin * 4 });
  refused(() => act(a, { do: "stake", amount: 1 }), /up to 2000/);
  act(b, { do: "stake", amount: RULES.slotMin });
  refused(() => act(b, { do: "stake", amount: 5 }), /up to 500/);
  refused(() => act(b, { do: "stake", amount: -5 }), /isn't a bet/);
  act(a, { do: "pull" });
  const { reels, spins } = s.game.slots;
  assert.ok(spins[a.id], "a machine starts the moment its lever is pulled");
  refused(() => act(a, { do: "stake", amount: 50 }), /already played/);
  refused(() => act(a, { do: "pull" }), /already played/);
  assert.equal(a.points, 2000, "points must not change before the reels stop");
  s.now += 1000;
  act(b, { do: "pull" });
  Game.tick(s.game, (s.now += TIMES.slotsSpin - 1000));
  assert.equal(a.points, 2000 + 2000 * Game.slotPays(reels[a.id]));
  assert.equal(b.points, -100, "the second machine is still running");
  Game.tick(s.game, (s.now += 1000));
  assert.equal(b.points, -100 + 500 * Game.slotPays(reels[b.id]));
  Game.tick(s.game, (s.now += TIMES.slotsRest * 2));
  assert.equal(s.game.slots.round, 1, "the round waits for the last player");
  act(c, { do: "pull" });
  assert.deepEqual(Object.keys(reels), [a.id, b.id]);
  assert.equal(c.points, 0);
  Game.tick(s.game, (s.now += TIMES.slotsRest));
  assert.equal(s.game.slots.round, 2);
});

test("slots: the host can move on, unplayed bets come back, and leavers don't hold up the round", () => {
  const s = lobby(3);
  s.game.phase = "slots";
  s.game.slots = { round: 1, stakes: {}, locked: {}, spins: {}, reels: {}, results: {}, closed: false };
  const [a, b, c] = s.game.players;
  const act = (p, message) => Game.act(s.game, p.id, message, s.now);
  act(a, { do: "stake", amount: 100 });
  act(a, { do: "pull" });
  act(b, { do: "stake", amount: 100 });
  refused(() => act(b, { do: "closeSlots" }), /Only the host/);
  act(a, { do: "closeSlots" });
  refused(() => act(b, { do: "pull" }), /already played/);
  assert.equal(s.game.slots.stakes[b.id], undefined);
  Game.tick(s.game, (s.now += TIMES.slotsSpin));
  assert.equal(b.points, RULES.startPoints);
  Game.tick(s.game, (s.now += TIMES.slotsRest));
  assert.equal(s.game.slots.round, 2);
  act(a, { do: "pull" });
  act(b, { do: "pull" });
  assert.equal(s.game.timer, null);
  Game.setOnline(s.game, c.id, false, s.now);
  Game.tick(s.game, (s.now += TIMES.slotsRest));
  assert.equal(s.game.slots.round, 3);
});

test("slot payouts", () => {
  const pays = (...reels) => Game.slotPays(reels);
  assert.deepEqual([pays(4, 4, 4), pays(0, 0, 0), pays(4, 0, 4), pays(1, 1, 0), pays(0, 0, 3), pays(0, 1, 2)], [76, 5, 1, 0, -1, -1]);
  let back = 0; // what comes back on average for each point put in
  const share = Game.SYMBOLS.map((x) => x.count / 20);
  for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) for (let c = 0; c < 5; c++) back += share[a] * share[b] * share[c] * (1 + pays(a, b, c));
  assert.ok(back > 0.95 && back < 1.15, `returns ${back}`);
});

test("a bid that covers a debt clears it and wins, and losing bids come back", () => {
  const s = lobby(3);
  toAuction(s, [60, -50, 20]);
  bid(s, 0, 1, 50);
  bid(s, 2, 2, 20);
  assert.deepEqual(s.game.players.map((p) => p.points), [10, -50, 0]);
  assert.equal(result(s).winner, "Player 2");
  assert.deepEqual(s.game.players.map((p) => p.points), [10, 0, 20]);
});

test("a leader still in debt loses to the next highest bid", () => {
  const s = lobby(3);
  toAuction(s, [50, -60, 20]);
  bid(s, 0, 1, 50);
  bid(s, 2, 2, 20);
  const r = result(s);
  assert.equal(r.winner, "Player 3");
  assert.equal(r.ranking[0].left, 10);
  assert.deepEqual(s.game.players.map((p) => p.points), [50, -60, 0]);
});

test("nobody wins without a bid that counts", () => {
  const s = lobby(2);
  toAuction(s, [10, -60]);
  bid(s, 0, 1, 10);
  assert.equal(result(s).winner, null);
  assert.equal(s.game.players[0].points, 10);
  const quiet = lobby(2);
  toAuction(quiet, [10, 10]);
  assert.equal(result(quiet).winner, null);
});

test("equal bids go to whoever got there first", () => {
  const s = lobby(3);
  toAuction(s, [30, 30, 30]);
  bid(s, 1, 1, 10);
  bid(s, 2, 2, 20);
  bid(s, 1, 1, 10);
  assert.equal(result(s).winner, "Player 3");
});

test("you can't bid points you don't have, or after the hammer", () => {
  const s = lobby(2);
  toAuction(s, [30, -10]);
  bid(s, 0, 0, 20);
  refused(() => bid(s, 0, 1, 11), /that many/);
  refused(() => bid(s, 1, 1, 1), /that many/);
  for (const amount of [-5, 0, 1.5, "5"]) refused(() => bid(s, 0, 0, amount), /isn't a bid/);
  refused(() => Game.act(s.game, s.ids[1], { do: "closeAuction" }, s.now), /Only the host/);
  close(s);
  refused(() => bid(s, 0, 0, 5), /closed/);
});

test("a late bid keeps the auction open, then the clock closes it", () => {
  const s = lobby(2);
  toAuction(s, [30, 30]);
  s.now += TIMES.auction - 1000;
  bid(s, 0, 0, 5);
  Game.tick(s.game, (s.now += TIMES.lastCall - 1));
  assert.equal(s.game.phase, "auction");
  Game.tick(s.game, s.now + 1);
  assert.equal(s.game.phase, "sold");
});

test("steal takes someone's whole bid, once", () => {
  const s = lobby(3);
  toAuction(s, [50, 10, 0]);
  s.game.players[2].power = "steal";
  bid(s, 0, 0, 50);
  bid(s, 1, 1, 10);
  close(s);
  Game.act(s.game, s.ids[2], { do: "steal", id: s.ids[0] }, s.now);
  refused(() => Game.act(s.game, s.ids[2], { do: "steal", id: s.ids[1] }, s.now), /don't have/);
  assert.equal(result(s).winner, "Player 3");
  assert.deepEqual(s.game.players.map((p) => p.points), [0, 10, 0]);
});

test("both powers work while the bidding is open", () => {
  const s = lobby(3);
  toAuction(s, [50, -10, 0]);
  s.game.players[1].power = "clear";
  s.game.players[2].power = "steal";
  bid(s, 0, 0, 50);
  s.now = s.game.timer.at - 1000;
  Game.act(s.game, s.ids[1], { do: "clearDebt", id: s.ids[1] }, s.now);
  assert.equal(s.game.players[1].points, 0);
  Game.act(s.game, s.ids[2], { do: "steal", id: s.ids[0] }, s.now);
  assert.equal(s.game.award.totals[s.ids[2]], 50);
  assert.equal(s.game.timer.at, s.now + TIMES.lastCall, "a steal leaves time to answer it");
  close(s);
  assert.equal(result(s).winner, "Player 3");
});

test("clear debt works on anyone in debt, once", () => {
  const s = lobby(2);
  toAuction(s, [0, -80]);
  s.game.players[0].power = "clear";
  refused(() => Game.act(s.game, s.ids[0], { do: "clearDebt", id: s.ids[0] }, s.now), /aren't in debt/);
  Game.act(s.game, s.ids[0], { do: "clearDebt", id: s.ids[1] }, s.now);
  assert.equal(s.game.players[1].points, 0);
  assert.equal(s.game.players[0].power, null);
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
  s.game.players[1].power = "steal";
  const look = (i) => Game.view(s.game, s.ids[i], 0);
  Game.act(s.game, s.host, { do: "skip" }, 0);
  for (const i of [0, 1, 2]) for (const secret of ["token", "steal", "clear"]) assert.ok(!JSON.stringify(look(i)).includes(secret), secret);
  assert.equal(look(1).players[1].mystery, true);
  toAuction(s, [10, 10, 10]);
  assert.equal(look(1).power, "steal");
  assert.ok(!JSON.stringify(look(2)).includes("steal"));
});
