// The lobby server: one Durable Object per lobby, holding that lobby's game and
// everyone's live connection. The rules themselves are in ../game.js.
import { DurableObject } from "cloudflare:workers";
import "../game.js";

const Game = globalThis.JavlaGame;
const DAY = 24 * 60 * 60 * 1000;
const LETTERS = "ABCDEFGHJKMNPQRSTVWXYZ";
const headers = { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" };

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/lobby" && request.method === "POST") {
      const raw = await request.text();
      if (raw.length > 20000) return Response.json({ error: "Too many awards." }, { status: 413, headers });
      let categories;
      try { ({ categories } = JSON.parse(raw)); } catch { return Response.json({ error: "Bad request." }, { status: 400, headers }); }
      const token = crypto.randomUUID();
      for (let tries = 0; tries < 5; tries++) {
        const code = Array.from(crypto.getRandomValues(new Uint8Array(5)), (n) => LETTERS[n % LETTERS.length]).join("");
        if (await env.LOBBY.getByName(code).open(code, token, categories)) return Response.json({ code, token }, { headers });
      }
      return Response.json({ error: "Try again." }, { status: 503, headers });
    }
    const match = pathname.match(/^\/api\/lobby\/([A-Z]{5})$/);
    if (match) {
      if (request.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
      return env.LOBBY.getByName(match[1]).fetch(request);
    }
    return new Response("Not found", { status: 404 });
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
      // After a restart, only people with a live connection are really here.
      const here = new Set(ctx.getWebSockets().map((ws) => ws.deserializeAttachment()?.id));
      for (const p of this.game.players) p.online = here.has(p.id);
    });
  }

  async open(code, token, categories) {
    if (this.game) return false;
    this.game = Game.create(code, token, categories);
    await this.save();
    return true;
  }

  async fetch() {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    if (!this.game) {
      server.send(JSON.stringify({ gone: "There's no lobby with that code. Ask the host for a new link." }));
      server.close(4004, "No lobby");
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    if (!this.game || typeof raw !== "string" || raw.length > 20000) return;
    let message;
    try { message = JSON.parse(raw); } catch { return; }
    const now = Date.now();
    try {
      Game.tick(this.game, now);
      const seat = ws.deserializeAttachment();
      if (message?.do === "join") {
        if (seat) return;
        const player = Game.join(this.game, message.name, message.token, crypto.randomUUID());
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
    if (!this.game.timer && !this.ctx.getWebSockets().length) { // empty for a day: forget the lobby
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
    await this.ctx.storage.setAlarm(this.game.timer ? this.game.timer.at : Date.now() + DAY);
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
