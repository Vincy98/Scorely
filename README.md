# 🎮 Scorely — Carte, Giochi & Segnapunti

**Scorely** è una web app gratuita per giocare e segnare i punti, direttamente dal browser, senza installare niente e senza registrarsi.

👉 **Provala subito: https://vincy98.github.io/Scorely/**

## Cosa puoi fare

- **45 giochi giocabili** contro il computer o in compagnia: Scopa, Cirulla, Scopone scientifico, Briscola, Tressette, Scala 40, Ramino, Uno, Skyjo, Cuori, Poker, Blackjack, Baccarat, Rubamazzetto, Sette e mezzo, Solitario, Monopoli, Backgammon, Scacchi, Dama, Othello, Forza 4, Tris, Battaglia navale, Domino, Yahtzee, Tombola, Memory, Non t'arrabbiare, Gin Rummy, Presidente, Pesca, Asino, Uomo nero e Burraco (semplificato), Gomoku, Mancala, Impiccato, Quiz, Anagrammi, Roulette, Craps, Slot, Farkle e Dadi bugiardi.
- **Stanze online con codice** (2–8 giocatori): crea una stanza, condividi il codice o il link WhatsApp e gioca con gli amici in tempo reale. Online anche Blackjack, Sette e mezzo e Baccarat al tavolo col banco, Rubamazzetto e Memory. I posti liberi possono essere coperti dal computer.
- **Diretta spettatori**: condividi un codice e chi vuole può guardare la partita in corso.
- **Segnapunti per 92 sport e giochi** (padel, tennis, calcio, biliardo e molti altri), con set, tie-break, timer, cronologia e condivisione del risultato come immagine.
- **Profilo locale** con nome e avatar emoji, livelli, XP, vittorie, serie di giorni e obiettivi da sbloccare. Nessun account: tutto resta sul tuo dispositivo.
- **Funziona offline**: Scorely è una PWA installabile — aggiungila alla schermata Home e usala come un'app, anche senza connessione (le stanze online richiedono internet).
- Temi grafici, suoni, musica d'ambiente, vibrazione, varianti di regole per ogni gioco e statistiche personali.

## Come si usa

1. Apri https://vincy98.github.io/Scorely/ da telefono o computer.
2. Scegli nome e avatar (facoltativo).
3. Tocca un gioco per giocare subito, oppure crea una stanza online e invita gli amici con il codice.
4. Per installarla: dal browser scegli "Aggiungi alla schermata Home".

## Tecnologia

`index.html` con la logica dei giochi, `app.css` con gli stili e `giochi.js` con i nuovi giochi, `sec.js` con la sicurezza delle stanze online, più manifest e service worker per l'uso offline. Le stanze online comunicano tramite MQTT pubblico su WebSocket (broker EMQX, nessun account) con messaggi cifrati AES-GCM e firmati ECDSA; nessun server proprio e nessun dato personale raccolto. (ntfy.sh dal 16/12/2026 blocca la pubblicazione dalle pagine web, quindi non è più utilizzabile.) Controlli automatici: `node tests/run.mjs` e `node tests/ng-harness.mjs`.

---

Fatta con ❤️ da [Vincy98](https://github.com/Vincy98)
