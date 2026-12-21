/* Scorely relay — prototipo Cloudflare Workers + Durable Objects.
   Una stanza = un Durable Object (nome = topic hash già usato dal client,
   il codice stanza non viaggia mai in chiaro). I frame sono le buste
   AES-GCM già prodotte da sec.js: il relay non può leggerle, le inoltra
   agli altri socket della stanza e basta.
   WebSocket Hibernation: socket idle non consumano duration.
   Ultimo frame conservato 10 minuti e rigiocato a chi entra con
   ?replay=1 (annuncio host / ultima vista), come il "since" di ntfy ma
   senza quota giornaliera per IP. */
const MAX_SOCKETS = 16;          // giocatori + spettatori per stanza
const MAX_FRAME = 65536;         // viste cifrate grandi: niente chunking
const REPLAY_TTL_MS = 10 * 60 * 1000;
const ALLOWED_ORIGINS = [
  'https://vincy98.github.io',
  'http://localhost', 'http://127.0.0.1',
];
const topicOk = t => typeof t === 'string' && /^scorely[a-z]+-[0-9a-f]{32}$/.test(t);

export class ScorelyRoom {
  constructor(state) {
    this.state = state;
    // ping/pong gestiti all'edge senza svegliare l'oggetto
    try { state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); } catch (e) {}
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (request.headers.get('Upgrade') !== 'websocket')
      return new Response('websocket required', { status: 426 });
    const sockets = this.state.getWebSockets();
    if (sockets.length >= MAX_SOCKETS)
      return new Response('room full', { status: 429 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.state.acceptWebSocket(server); // hibernation API
    if (url.searchParams.get('replay') === '1') {
      const last = await this.state.storage.get('last');
      if (last && Date.now() - last.at < REPLAY_TTL_MS) {
        try { server.send(JSON.stringify({ event: 'message', message: last.body, time: Math.floor(last.at / 1000), replay: 1 })); } catch (e) {}
      }
    }
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, message) {
    if (message === 'ping') return; // auto-response, di norma non arriva qui
    if (typeof message !== 'string' || message.length > MAX_FRAME) return;
    // frame opaco cifrato: conserva l'ultimo per il replay, inoltra agli altri
    await this.state.storage.put('last', { body: message, at: Date.now() });
    const frame = JSON.stringify({ event: 'message', message, time: Math.floor(Date.now() / 1000) });
    for (const peer of this.state.getWebSockets()) {
      if (peer === ws) continue;
      try { peer.send(frame); } catch (e) { try { peer.close(1011, 'send failed'); } catch (_) {} }
    }
  }
  webSocketClose(ws) { try { ws.close(); } catch (e) {} }
  webSocketError(ws) { try { ws.close(); } catch (e) {} }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/health') return new Response('ok');
    const origin = request.headers.get('Origin') || '';
    if (origin && !ALLOWED_ORIGINS.some(o => origin === o || origin.startsWith(o + ':')))
      return new Response('origin not allowed', { status: 403 });
    const topic = url.searchParams.get('room') || '';
    if (!topicOk(topic)) return new Response('bad room', { status: 400 });
    const id = env.ROOMS.idFromName(topic);
    return env.ROOMS.get(id).fetch(request);
  },
};
