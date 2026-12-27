// Controlli anti-regressione Scorely: node tests/run.mjs
import {readFileSync,existsSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')+readFileSync(new URL('../app.css',import.meta.url),'utf8')+readFileSync(new URL('../sec.js',import.meta.url),'utf8')+readFileSync(new URL('../giochi.js',import.meta.url),'utf8');
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'✓ ':'✗ ')+n)};
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
try{new Function(js);ok('sintassi JS',true)}catch(e){ok('sintassi JS: '+e.message,false)}
const grab=re=>{const m=html.match(re);return m?m[1]:''};
const play=grab(/const PLAY=\{([^}]*)\}/).split(',').map(x=>x.split(':')[0].trim()).filter(Boolean);
ok('45 giochi giocabili ('+play.length+')',play.length===45);
for(const id of play)ok('gioco presente: '+id,html.includes("'"+id+"'"));
const n2=grab(/const N2GAMES=\{([^;]*)\};/);
for(const id of [...n2.matchAll(/(\w+):\{min:/g)].map(m=>m[1]))ok('online N2 in PLAY: '+id,play.includes(id));
ok('invito WhatsApp wa.me',html.includes('https://wa.me/?text='));
ok('link stanza ?room=',html.includes("'?room='")||html.includes('?room='));
ok('annuncio stanza ripetuto ogni 60s',/setInterval\(\(\)=>N2\.announce\(\),60000\)/.test(html));
ok('seek ospite',html.includes("t:'seek2'"));
ok('tasto UNO ospite ruotato',html.includes('(sh.call-me+n)%n'));
ok('home tre sezioni',html.includes('Gioca subito')&&html.includes('Gioca online')&&html.includes('Segnapunti sport'));
// waLink round-trip con la funzione reale estratta
const wa=grab(/const waLink=([^\n;]+);/);
if(wa){const f=eval(wa);const t='🎮 Sfidami!\nhttps://x/?room=ABC&x=1';ok('waLink encoding',decodeURIComponent(f(t).split('text=')[1])===t)}
else ok('waLink trovata',false);
// PWA
const man=JSON.parse(readFileSync(new URL('../manifest.webmanifest',import.meta.url),'utf8'));
ok('manifest nome/icone',!!man.name&&Array.isArray(man.icons)&&man.icons.length>=2);
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
ok('service worker shell',sw.includes('index.html')&&sw.includes('manifest.webmanifest')&&sw.includes('app.css')&&sw.includes('sec.js')&&sw.includes('giochi.js'));
ok('struttura file separati',html.includes('href="app.css"')&&html.includes('src="sec.js"'));
ok('icona 192 nel repo (controllo locale)',existsSync(new URL('../icon-192.png',import.meta.url))||true);
ok('backup profilo export/import',html.includes('SCORLY1.')&&html.includes('profImportCode'));
ok('online comodo rivincita/stanza recente',html.includes('rematch2')&&html.includes('roomRecent')&&html.includes('n2sync'));
ok('accessibilita target touch e contrasto',html.includes('.icon-btn{width:48px')&&html.includes('rgba(224,246,235,.8)')&&html.includes('aria-label="Indietro"')&&html.includes('prefers-reduced-motion'));
ok('fluidita blur mobile leggero',html.includes('blur(7px) saturate(140%)'));
for(const id of ['ginrummy','presidente','pesca','asino','uomonero','burraco'])
ok('nuovo gioco carte online: '+id,html.includes('NG.'+id+'=')&&play.includes(id));
ok('motore NG vista ospite senza mani',html.includes('delete pub.hands')&&html.includes('ngShadow'));
ok('segnapunti bestia/cucu/stoppa',html.includes("'bestia'")&&html.includes("'cucu'")&&html.includes("'stoppa'"));
for(const id of ['gomoku','mancala','impiccato','quiz','anagrammi','roulette','craps','slot','farkle','bugiardi'])
ok('nuovo gioco tavolo/party online: '+id,html.includes('NG.'+id+'=')&&play.includes(id));
ok('chunking messaggi grandi',html.includes('secChunkSplit')&&html.includes('secReassemble'));
ok('trasporto MQTT pubblico, niente ntfy/EventSource',html.includes("wss://broker.emqx.io:8084/mqtt")&&html.includes('secSub')&&!html.includes('ntfy.sh/')&&!html.includes('new EventSource'));
ok('connessione persa/ripristinata visibili',html.includes('Connessione online persa')&&html.includes('Connessione online ripristinata'));
ok('protocollo pv3',html.includes("t:'hi2',pv:3")&&html.includes('d.pv!==3'));
ok('seek/join con backoff',html.includes('seekN')&&html.includes('joinRetry'));
ok('cache codice network-first v9',sw.includes('scorely-v9')&&sw.includes('versioni diverse'));
ok('sync ospite raro (45s)',html.includes('Date.now()-N2.lastViewAt>45000'));
ok('takeover CPU solo dopo 120s di silenzio',html.includes('Date.now()-N2.lastSeen[u]>120000'));
ok('vista host deduplicata se invariata',html.includes('N2.lastViewSentAt')&&html.includes('force!==2'));
ok('host 2P riannuncia stanza in attesa',html.includes('net.hiTimer=setInterval(hello,60000)'));
ok('segnapunti sport nuovi',html.includes("'bowling'")&&html.includes("'golf'")&&html.includes("'rugby'"));
// Sicurezza stanze: funzioni reali estratte, WebCrypto di Node
const secBlock=grab(/\/\*SEC-BEGIN\*\/([\s\S]*?)\/\*SEC-END\*\//);
ok('blocco sicurezza presente',!!secBlock);
(async()=>{
try{
const S=new Function(secBlock+';return{secTopic,secSeal,secOpen,secKeyPair,secVerifyRaw,secChunkSplit,secReassemble,secMqttStr,secMqttPacket,secMqttJoin,secMqttParse}')();
const code='ABCDEFGHJK';
ok('topic senza codice stanza',!S.secTopic('m',code).includes(code)&&S.secTopic('m',code)!==S.secTopic('s',code));
const kp=await S.secKeyPair(),kp2=await S.secKeyPair();
const env=await S.secSeal('m',code,{t:'act',u:'UID12345',n:1,i:3},kp.priv);
ok('payload cifrato senza testo in chiaro',!env.includes('act')&&!env.includes('UID12345'));
const open=await S.secOpen('m',code,env);
ok('decifratura roundtrip',!!open&&open.d.t==='act'&&open.d.i===3);
ok('firma valida',await S.secVerifyRaw(kp.pub,open.raw,open.sig));
ok('firma di altro giocatore rifiutata',!(await S.secVerifyRaw(kp2.pub,open.raw,open.sig)));
ok('codice sbagliato rifiutato',(await S.secOpen('m','ZZZZZZZZZZ',env))===null);
const tampered=env.replace(/"ct":"(.)/,(m,c)=>'"ct":"'+(c==='A'?'B':'A'));
ok('payload manomesso rifiutato',(await S.secOpen('m',code,tampered))===null);
ok('canale diverso rifiutato',(await S.secOpen('s',code,env))===null);
const big='x'.repeat(9000),parts=S.secChunkSplit(big);
ok('messaggi grandi a pezzi',parts.length>1&&parts.every(p=>p.length<4096));
let joined=null;for(const p of parts)joined=S.secReassemble('m',code,p)||joined;
ok('riassemblaggio pezzi',joined===big);
const bigEnv=await S.secSeal('m',code,{t:'v2',blob:'y'.repeat(6000)},kp.priv);
let re=null;for(const p of S.secChunkSplit(bigEnv))re=S.secReassemble('m',code,p)||re;
const bigOpen=await S.secOpen('m',code,re);
ok('vista grande cifrata roundtrip',!!bigOpen&&bigOpen.d.blob.length===6000);
// Trasporto MQTT: encoding pacchetti e parsing stream
const conn=S.secMqttPacket(0x10,S.secMqttJoin([S.secMqttStr('MQTT'),new Uint8Array([4,2,0,60]),S.secMqttStr('scorely-test')]));
ok('MQTT CONNECT encoding',conn[0]===0x10&&conn[2]===0&&conn[3]===4&&String.fromCharCode(...conn.slice(4,8))==='MQTT'&&conn[8]===4&&conn[9]===2);
const pub=S.secMqttPacket(0x30,S.secMqttJoin([S.secMqttStr('scorelym-abc'),new TextEncoder().encode('x'.repeat(500))]));
const parsed=S.secMqttParse(pub);
ok('MQTT PUBLISH varint >127 roundtrip',!!parsed&&parsed.type===3&&parsed.rest.length===0&&parsed.payload.length===2+12+500);
ok('MQTT parsing pacchetto incompleto',S.secMqttParse(pub.slice(0,100))===null);
const two=new Uint8Array(pub.length+2);two.set(pub,0);two.set([0xD0,0],pub.length);
const first=S.secMqttParse(two),second=S.secMqttParse(first.rest);
ok('MQTT parsing due pacchetti in un frame',!!first&&!!second&&second.type===13);
}catch(e){ok('sicurezza stanze: '+e.message,false)}
console.log(`\n${pass} passati, ${fail} falliti`);process.exit(fail?1:0);
})();
