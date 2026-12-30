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
function toVote(s, points) {
  s.game.phase = "board";
  s.ids.forEach((id, i) => { s.game.players[i].points = points[i]; });
  Game.act(s.game, s.host, { do: "pick", index: 0 }, s.now);
}
const vote = (s, i, votes) => Game.act(s.game, s.ids[i], { do: "vote", votes: Object.fromEntries(Object.entries(votes).map(([k, v]) => [s.ids[k], v])) }, s.now);
const result = (s) => { Game.act(s.game, s.host, { do: "decide" }, s.now); return s.game.categories[0].result; };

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
  assert.ok(s.game.players.every((p) => p.points === 0 && !p.power));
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
    assert.equal(p.points, 0, "points must not change before the wheel stops");
    const prize = RULES.wheel[s.game.wheel.spin.slice];
    Game.tick(s.game, (s.now += TIMES.wheelSpin));
    if (prize === "?") assert.ok(["clear", "steal"].includes(p.power)); else assert.equal(p.points, prize);
    spun.push(id);
    Game.tick(s.game, (s.now += TIMES.wheelRest));
  }
  assert.deepEqual([...spun].sort(), [...s.ids].sort());
  assert.equal(s.game.phase, "roulette");
});

test("roulette runs 7 rounds, pays correctly and allows debt up to the limit", () => {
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
    assert.equal(a.points, Game.RED.has(n) ? 100 : -100);
    assert.equal(b.points, 40 + (n === 17 ? 350 : -10) + (n >= 13 && n <= 24 ? 20 : -10));
    Game.tick(s.game, (s.now += TIMES.rouletteRest));
  }
  assert.equal(s.game.phase, "board");
  b.power = "clear"; // power-ups must work again once the wheel has stopped
  a.points = -5;
  Game.act(s.game, b.id, { do: "clearDebt", id: a.id }, s.now);
  assert.equal(a.points, 0);
});

test("votes that cover a debt cancel it and the person can win", () => {
  const s = lobby(3);
  toVote(s, [50, -50, 20]);
  vote(s, 0, { 1: 50 });
  vote(s, 1, {});
  vote(s, 2, { 0: 20 });
  assert.equal(result(s).winner, "Player 2");
  assert.deepEqual(s.game.players.map((p) => p.points), [0, 0, 0]);
});

test("a leader still in debt loses to the second most voted, but their debt shrinks", () => {
  const s = lobby(3);
  toVote(s, [50, -60, 20]);
  vote(s, 0, { 1: 50 });
  vote(s, 1, {});
  vote(s, 2, { 0: 20 });
  const r = result(s);
  assert.equal(r.winner, "Player 1");
  assert.equal(r.ranking[0].left, 10);
  assert.equal(s.game.players[1].points, -10);
});

test("nobody wins without an eligible vote", () => {
  const s = lobby(2);
  toVote(s, [10, -60]);
  vote(s, 0, { 1: 10 });
  vote(s, 1, {});
  assert.equal(result(s).winner, null);
});

test("you can't spend points you don't have", () => {
  const s = lobby(2);
  toVote(s, [30, -10]);
  refused(() => vote(s, 0, { 0: 20, 1: 11 }), /that many/);
  refused(() => vote(s, 1, { 1: 1 }), /that many/);
  refused(() => vote(s, 0, { 0: -5, 1: 5 }), /add up/);
  refused(() => vote(s, 0, { 0: 1.5 }), /add up/);
  vote(s, 0, { 0: 15, 1: 15 }); // voting for yourself is allowed
  refused(() => vote(s, 0, {}), /already in/);
});

test("steal moves one person's votes for this award, once", () => {
  const s = lobby(3);
  toVote(s, [50, 10, 0]);
  s.game.players[2].power = "steal";
  vote(s, 0, { 0: 50 });
  refused(() => Game.act(s.game, s.ids[2], { do: "steal", id: s.ids[0] }, s.now), /counted/);
  vote(s, 1, { 1: 10 });
  vote(s, 2, {});
  Game.act(s.game, s.ids[2], { do: "steal", id: s.ids[0] }, s.now);
  refused(() => Game.act(s.game, s.ids[2], { do: "steal", id: s.ids[1] }, s.now), /don't have/);
  assert.equal(result(s).winner, "Player 3");
});

test("clear debt works on anyone in debt, once", () => {
  const s = lobby(2);
  toVote(s, [0, -80]);
  s.game.players[0].power = "clear";
  refused(() => Game.act(s.game, s.ids[0], { do: "clearDebt", id: s.ids[0] }, s.now), /aren't in debt/);
  Game.act(s.game, s.ids[0], { do: "clearDebt", id: s.ids[1] }, s.now);
  assert.equal(s.game.players[1].points, 0);
  assert.equal(s.game.players[0].power, null);
});

test("people who drop out don't hold up the game and can come back", () => {
  const s = lobby(3);
  toVote(s, [10, 10, 10]);
  vote(s, 0, {});
  vote(s, 1, { 1: 10 });
  Game.setOnline(s.game, s.ids[2], false, s.now);
  assert.equal(s.game.phase, "count");
  assert.equal(Game.join(s.game, "", "token-2", "x").id, s.ids[2]);
});

test("the view never leaks secrets", () => {
  const s = lobby(3);
  Game.act(s.game, s.host, { do: "start" }, 0);
  s.game.mystery = ["steal", "clear"];
  s.game.players[1].power = "steal";
  toVote(s, [10, 10, 10]);
  vote(s, 0, { 2: 7 });
  const seen = JSON.stringify(Game.view(s.game, s.ids[2], 0));
  for (const secret of ["token", "steal", "mystery\":[", ":7"]) assert.ok(!seen.includes(secret), secret);
  assert.equal(Game.view(s.game, s.ids[1], 0).power, "steal");
});
