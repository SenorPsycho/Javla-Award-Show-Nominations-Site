// Ways to reach a game: a live lobby over the internet, or a practice game with bots
// that runs right here. Both offer send() and leave(), and report through the same events.
const net = (() => {
  const server = /\.github\.io$|^$/.test(location.hostname) ? LOBBY_SERVER || null : location.origin;

  // Which release of the site this page is. null if the server didn't say.
  let build = server && fetch(`${server}/api/build`, { cache: "no-store" }).then((r) => (r.ok ? r.text() : null)).catch(() => null);
  // The site was updated after this page was opened: load the new one, unless that was just tried
  async function renew(latest) {
    const TRIED = "javla-renewed";
    try {
      if (sessionStorage.getItem(TRIED) === latest) return false;
      sessionStorage.setItem(TRIED, latest);
    } catch { return false; }
    const files = [...document.querySelectorAll("script[src], link[rel=stylesheet]")].map((x) => x.src || x.href);
    await Promise.allSettled([location.href, ...files].map((file) => fetch(file, { cache: "reload" }))); // or the browser may reuse its old copies
    location.reload();
    return true;
  }

  // events: state, token, refused, gone, down, renewing
  function live({ name, token, back, look }, events) {
    let socket, retry, heartbeat, heard, over = false, left = false, seated = back, tries = 0;
    function connect() {
      socket = new WebSocket(`${server.replace(/^http/, "ws")}/api/lobby`);
      const mine = socket;
      socket.onopen = async () => {
        heard = Date.now();
        const release = await build;
        if (mine !== socket || mine.readyState !== WebSocket.OPEN) return;
        mine.send(JSON.stringify({ do: "join", name, token, back, look, build: release }));
        heartbeat = setInterval(() => {
          if (Date.now() - heard > 45000) mine.close();
          else if (mine.readyState === WebSocket.OPEN) mine.send("ping");
        }, 20000);
      };
      socket.onmessage = ({ data }) => {
        heard = Date.now();
        if (data === "pong") return;
        const message = JSON.parse(data);
        if (message.stale) {
          over = true;
          events.renewing(name, !seated);
          renew(message.stale).then((going) => { if (!going && !left) { build = message.stale; over = false; connect(); } });
          return;
        }
        if (message.token) { token = message.token; events.token(token); }
        if (message.refused) events.refused(message.refused);
        if ("gone" in message) { over = true; events.gone(message.gone); }
        if (message.state) { tries = 0; back = false; seated = true; name = message.state.players.find((p) => p.id === message.state.you).name; events.state(message.state); }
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
      leave() { over = left = true; clearTimeout(retry); socket?.close(); }
    };
  }

  function practice(name, look, events, bots = 14) {
    const Game = JavlaGame;
    const game = Game.create("BOTS", JAVLA_AWARDS, JAVLA_MOMENT);
    const me = Game.join(game, name, null, "me", look);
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
          return game.wheel.open && !game.wheel.spin && p !== me && act(p, { do: "spin" });
        },
        roulette() {
          if (game.roulette.spin || Date.now() < game.roulette.opens) return false;
          const p = others.find((x) => !game.roulette.locked[x.id]);
          if (!p) return false;
          for (let i = 0; i < 1 + Math.random() * 3; i++) {
            const amount = any(Game.RULES.chips);
            if (Game.sum(game.roulette.bets[p.id]) + amount <= p.points + Game.RULES.maxDebt) act(p, { do: "bet", spot: any(Object.keys(Game.SPOTS).slice(-9).concat("7", "17")), amount });
          }
          return act(p, { do: "lock" });
        },
        race() {
          const p = !game.race.run && Date.now() >= game.race.opens && others.find((x) => !game.race.locked[x.id]);
          if (!p) return false;
          const amount = any([0, ...Game.RULES.chips]);
          if (amount) act(p, { do: "back", horse: Math.floor(Math.random() * Game.RULES.odds.length), amount });
          return act(p, { do: "lock" });
        },
        auction() {
          const { index, top } = game.award;
          const p = any(others);
          if (p.power === "clear" && Game.debtOf(p) && Math.random() < 0.3) return act(p, { do: "clearDebt", id: p.id });
          if (top && top.owner !== p.id && p.power === "steal" && Math.random() < 0.15) return act(p, { do: "steal" });
          if (p.wants?.index !== index) p.wants = { index, most: Math.random() ** 1.4 * Game.bidLimit(p) }; // how badly they want this one
          const amount = (top?.amount || 0) + any([1, 1, 2, 2, 5]) * Game.RULES.raise;
          if (Math.random() < 0.45 || top?.owner === p.id || amount > p.wants.most) return false;
          return act(p, { do: "bid", on: p.id, amount });
        },
        reveal() {
          const { index, speech } = game.award;
          const p = game.players.find((x) => x.id === game.categories[index].result.id);
          if (!speech?.ends || p === me || Date.now() < speech.ends - Game.TIMES.speech + 9000 || speech.said > 2) return false;
          const { pair, penalty, result } = game.categories[index];
          if (pair && !result.partner) return act(p, { do: "partner", id: any(game.players.filter((x) => x !== p)).id });
          if (result.punishment && !speech.punished) return act(p, { do: "move", move: "punish" });
          if (penalty && !speech.mooed) return act(p, { do: "move", move: "moo" });
          if (speech.said === speech.moves) return act(p, { do: "move", move: any(["raise", "bow", "cry"]) });
          if (Math.random() < 0.75) return false; // a pause, so there is time to read
          return act(p, { do: "say", line: any(["I'd like to thank my power supply.", "I practised this in the mirror. I have no mirror.", "This is worth every point I didn't have.", "To everyone who doubted me: fair.", "I was programmed to say I'm speechless.", "Mum, I made it. Mum is a toaster."]) });
        }
      }[game.phase]?.();
      if (moved) changed();
      else if (game.phase === "auction" || game.award?.speech?.ends) thinking = setTimeout(think, 900);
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
