// The connection to the lobby. It offers send() and leave(), and reports what happens through events.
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
    if (!server) queueMicrotask(() => events.gone("Live lobbies aren't switched on yet."));
    else connect();
    return {
      send(message) {
        if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
        else events.refused("Reconnecting. Try again in a moment.");
      },
      leave() { over = left = true; clearTimeout(retry); socket?.close(); }
    };
  }
  return { live };
})();
