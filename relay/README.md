# Scorely relay (prototipo, non attivo)

Relay WebSocket proprio per l'online di Scorely, in sostituzione di ntfy.sh.

## Perché

- ntfy.sh gratuito: **250 messaggi/giorno per IP**, burst 60 poi 1 ogni 5s,
  messaggi max 4.096 byte (da qui chunking e quota bruciata in attesa).
- Cloudflare Workers Free + Durable Objects: **100.000 richieste/giorno**,
  messaggi WebSocket in ingresso conteggiati 20:1, socket idle ibernati
  senza consumo di duration, frame fino a 64 KB in questo prototipo.
- Le buste restano cifrate AES-GCM e firmate ECDSA lato client (`sec.js`):
  il relay inoltra solo testo cifrato, il codice stanza non viaggia mai
  (il nome stanza è l'hash già usato come topic ntfy).

## Attivazione (serve account Cloudflare gratuito, senza carta)

1. Account su cloudflare.com (piano Workers Free).
2. `cd relay && npx wrangler login && npx wrangler deploy`
   → URL tipo `https://scorely-relay.<account>.workers.dev`
3. In `sec.js` impostare `SCORLY_RELAY='wss://scorely-relay.<account>.workers.dev'`
4. Bump cache service worker, merge, entrambi i telefoni ricaricano.

Finché `SCORLY_RELAY` è vuoto il client usa ntfy come oggi: questo
prototipo non cambia il comportamento in produzione.

## Limiti del prototipo

- Max 16 socket per stanza, frame max 64 KB, replay ultimo frame 10 minuti.
- Origini accettate: GitHub Pages di Scorely e localhost.
- Nessuna autenticazione sul relay: chi conosce l'hash topic può connettersi,
  ma senza codice stanza non legge né falsifica nulla (AES-GCM + firme).
  Un abuso potrebbe consumare quota: aggiungere rate-limit per IP se serve.
