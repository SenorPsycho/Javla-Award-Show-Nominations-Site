// The lobby server: one Durable Object holds the game that everyone shares, and
// everyone's live connection. The rules themselves are in ../game.js.
import { DurableObject } from "cloudflare:workers";
import "../game.js";
import "../categories.js";

const Game = globalThis.JavlaGame;
const DAY = 24 * 60 * 60 * 1000;
const EMPTY = 10 * 60 * 1000; // how long an empty lobby keeps its show

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/build") return new Response(env.RELEASE.id, { headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" } });
    if (pathname !== "/api/lobby") return new Response("Not found", { status: 404 });
    if (request.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
    return env.LOBBY.getByName("everyone").fetch(request);
  }
};

export class Lobby extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // Answers keep-alive pings without waking the lobby up.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    ctx.blockConcurrencyWhile(async () => {
      this.game = (await ctx.storage.get("game")) || null;
      if (!this.game) return;
      if (this.game.phase === "lobby") this.game.categories = Game.freshAwards(globalThis.JAVLA_AWARDS); // the list may have changed
      if (this.game.version !== Game.VERSION) { // saved under older rules: back to the lobby, with everyone still in it
        const { code, host, players, nextId } = this.game;
        this.game = { ...Game.create(code, globalThis.JAVLA_AWARDS, globalThis.JAVLA_MOMENT), host, presenter: host, players, nextId };
        for (const p of players) Game.dressUp(this.game, p, p);
      }
      // After a restart, only people with a live connection are really here.
      const here = new Set(ctx.getWebSockets().map((ws) => ws.deserializeAttachment()?.id));
      for (const p of this.game.players) p.online = here.has(p.id);
    });
  }

  async fetch() {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 20000) return;
    let message;
    try { message = JSON.parse(raw); } catch { return; }
    const now = Date.now();
    // Everyone has to run the same show, so a page from before the last update gets the new one first.
    // The oldest pages can't do that by themselves and get asked to.
    if (message?.do === "join" && message.build !== null && message.build !== this.env.RELEASE.id) {
      ws.send(JSON.stringify(message.build ? { stale: this.env.RELEASE.id } : { gone: "The show was updated. Refresh the page (F5) to get back in." }));
      return ws.close(4005, "Old page");
    }
    if (message?.do === "join" && message.back && !this.game?.players.some((p) => p.token === message.token)) {
      ws.send(JSON.stringify({ gone: "" })); // a returning visitor whose show is over
      return ws.close(4004, "No seat");
    }
    if (!this.game) {
      if (message?.do !== "join") return;
      this.game = Game.create("LIVE", globalThis.JAVLA_AWARDS, globalThis.JAVLA_MOMENT);
    }
    try {
      Game.tick(this.game, now);
      const seat = ws.deserializeAttachment();
      if (message?.do === "join") {
        if (seat) return;
        const player = Game.join(this.game, message.name, message.token, crypto.randomUUID(), message.look);
        ws.serializeAttachment({ id: player.id });
        ws.send(JSON.stringify({ token: player.token }));
      } else if (seat) Game.act(this.game, seat.id, message, now);
      else return;
    } catch (error) {
      if (!(error instanceof Game.Refused)) throw error;
      ws.send(JSON.stringify({ refused: error.message }));
      return;
    }
    await this.save();
    this.share();
  }

  async webSocketClose(ws) {
    const seat = ws.deserializeAttachment();
    if (!this.game || !seat) return;
    // The same person may still be here in another tab.
    if (this.ctx.getWebSockets().some((other) => other !== ws && other.readyState === WebSocket.OPEN && other.deserializeAttachment()?.id === seat.id)) return;
    Game.setOnline(this.game, seat.id, false, Date.now());
    await this.save();
    this.share();
  }
  webSocketError(ws) { return this.webSocketClose(ws); }

  async alarm() {
    if (!this.game) return;
    if (!this.game.timer && !this.game.players.some((p) => p.online)) { // left empty: the next person in starts fresh
      this.game = null;
      await this.ctx.storage.deleteAll();
      return;
    }
    Game.tick(this.game, Date.now());
    await this.save();
    this.share();
  }

  async save() {
    await this.ctx.storage.put("game", this.game);
    const idle = this.game.players.some((p) => p.online) ? DAY : EMPTY;
    await this.ctx.storage.setAlarm(this.game.timer ? this.game.timer.at : Date.now() + idle);
  }
  share() {
    const now = Date.now();
    const seats = new Set(this.game.players.map((p) => p.id));
    for (const ws of this.ctx.getWebSockets()) {
      const seat = ws.deserializeAttachment();
      if (!seat || ws.readyState !== WebSocket.OPEN) continue;
      if (seats.has(seat.id)) ws.send(JSON.stringify({ state: Game.view(this.game, seat.id, now) }));
      else {
        ws.send(JSON.stringify({ gone: "You're no longer in this lobby." }));
        ws.close(4003, "Removed");
      }
    }
  }
}
