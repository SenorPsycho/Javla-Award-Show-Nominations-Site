// Ways to reach a game: a live lobby over the internet, or a practice game with bots
// that runs right here. Both offer send() and leave(), and report through the same events.
const net = (() => {
  const server = /\.github\.io$|^$/.test(location.hostname) ? LOBBY_SERVER || null : location.origin;

  // events: state, token, refused, gone, down
  function live({ name, token, back }, events) {
    let socket, retry, heartbeat, heard, over = false, tries = 0;
    function connect() {
      socket = new WebSocket(`${server.replace(/^http/, "ws")}/api/lobby`);
      const mine = socket;
      socket.onopen = () => {
        heard = Date.now();
        socket.send(JSON.stringify({ do: "join", name, token, back }));
        heartbeat = setInterval(() => {
          if (Date.now() - heard > 45000) mine.close();
          else if (mine.readyState === WebSocket.OPEN) mine.send("ping");
        }, 20000);
      };
      socket.onmessage = ({ data }) => {
        heard = Date.now();
        if (data === "pong") return;
        const message = JSON.parse(data);
        if (message.token) { token = message.token; events.token(token); }
        if (message.refused) events.refused(message.refused);
        if ("gone" in message) { over = true; events.gone(message.gone); }
        if (message.state) { tries = 0; back = false; name = message.state.players.find((p) => p.id === message.state.you).name; events.state(message.state); }
      };
      socket.onclose = () => {
        clearInterval(heartbeat);
        if (over || mine !== socket) return;
        events.down();
        retry = setTimeout(connect, Math.min(8000, 500 * 2 ** tries++));
      };
    }
    if (!server) queueMicrotask(() => events.gone("Live lobbies aren't switched on yet. You can still try it with bots."));
    else connect();
    return {
      send(message) {
        if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
        else events.refused("Reconnecting. Try again in a moment.");
      },
      leave() { over = true; clearTimeout(retry); socket?.close(); }
    };
  }

  function practice(name, events, bots = 4) {
    const Game = JavlaGame;
    const game = Game.create("BOTS", JAVLA_AWARDS);
    const me = Game.join(game, name, null, "me");
    for (const bot of ["Lucky Bot", "Broke Bot", "Loud Bot", "Shady Bot", "Tilted Bot", "Sleepy Bot", "Petty Bot", "Rich Bot", "Smug Bot", "Wild Bot", "Salty Bot", "Dizzy Bot", "Cocky Bot", "Zen Bot"].slice(0, bots)) Game.join(game, bot, null, bot);
    const any = (list) => list[Math.floor(Math.random() * list.length)];
    let clock, thinking;

    function changed() {
      events.state(JSON.parse(JSON.stringify(Game.view(game, me.id, Date.now()))));
      clearTimeout(clock);
      if (game.timer) clock = setTimeout(() => { Game.tick(game, Date.now()); changed(); }, Math.max(0, game.timer.at - Date.now()) + 5);
      clearTimeout(thinking);
      thinking = setTimeout(think, 500 + Math.random() * 700);
    }
    function think() {
      const others = game.players.filter((p) => p !== me);
      const act = (p, message) => { Game.act(game, p.id, message, Date.now()); return true; };
      const moved = {
        wheel() {
          const p = game.players.find((x) => x.id === game.wheel.order[game.wheel.turn]);
          return !game.wheel.spin && p !== me && act(p, { do: "spin" });
        },
        roulette() {
          if (game.roulette.spin) return false;
          const p = others.find((x) => !game.roulette.locked[x.id]);
          if (!p) return false;
          for (let i = 0; i < 1 + Math.random() * 3; i++) {
            const amount = any(Game.RULES.chips);
            if (Game.sum(game.roulette.bets[p.id]) + amount <= p.points + Game.RULES.maxDebt) act(p, { do: "bet", spot: any(Object.keys(Game.SPOTS).slice(-9).concat("7", "17")), amount });
          }
          return act(p, { do: "lock" });
        },
        slots() {
          const p = !game.slots.closed && others.find((x) => !game.slots.locked[x.id]);
          if (!p) return false;
          const amount = any([0, ...Game.RULES.chips]);
          if (amount) act(p, { do: "stake", amount });
          return act(p, { do: "pull" });
        },
        auction() {
          const { totals, bids } = game.award;
          const p = any(others);
          if (p.power === "clear" && Game.debtOf(p)) return act(p, { do: "clearDebt", id: p.id });
          const amount = any(Game.RULES.chips);
          const spent = Game.sum(bids[p.id]);
          const top = Math.max(0, ...Object.values(totals));
          if (Math.random() < 0.4 || spent + amount > (spent + Game.spendable(p)) * 0.6 || totals[p.id] === top && top) return false;
          return act(p, { do: "bid", on: Math.random() < 0.85 ? p.id : any(game.players).id, amount });
        },
        sold() {
          const thief = others.find((x) => x.power === "steal");
          const target = thief && game.players.find((x) => x !== thief && game.award.totals[x.id] > 0);
          return target && Math.random() < 0.3 && act(thief, { do: "steal", id: target.id });
        }
      }[game.phase]?.();
      if (moved) changed();
      else if (game.phase === "auction") thinking = setTimeout(think, 900);
    }
    queueMicrotask(changed);
    return {
      send(message) {
        try { Game.act(game, me.id, message, Date.now()); } catch (error) {
          if (!(error instanceof Game.Refused)) throw error;
          return events.refused(error.message);
        }
        changed();
      },
      leave() { clearTimeout(clock); clearTimeout(thinking); }
    };
  }
  return { live, practice };
})();
