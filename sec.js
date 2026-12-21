/* Scorely: sicurezza stanze online (vedi commento nel file). */
/*SEC-BEGIN*/
/* Sicurezza stanze (tappa 5): i topic ntfy sono pubblici, quindi il codice
   stanza NON compare piu' nel nome del topic (topic = hash del codice) e
   ogni messaggio viaggia cifrato AES-GCM con chiave derivata dal codice
   (HKDF-SHA256): chi osserva il topic senza codice non legge mani/azioni
   ne' puo' falsificarle (tag di autenticazione). In piu' host e ospiti
   firmano ECDSA P-256: la chiave pubblica dell'host viaggia in hi2/hello,
   quella dell'ospite in join2/join; poi viene pinnata per uid/ruolo, cosi'
   un partecipante non puo' impersonare un altro giocatore gia' entrato.
   Limite onesto: chi possiede il codice stanza puo' entrare come nuovo
   ospite; i vecchi codici da 6 caratteri restano deboli (30 bit). */
const secEnc=new TextEncoder(),secDec=new TextDecoder();
const secB64=b=>{let s='';const u=new Uint8Array(b);for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)};
const secUnb64=s=>{const t=atob(s),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i);return u};
const secHash=s=>{let h1=0xdeadbeef,h2=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677)}h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);return (h2>>>0).toString(16).padStart(8,'0')+(h1>>>0).toString(16).padStart(8,'0')};
const secTopic=(kind,code)=>'scorely'+kind+'-'+secHash(kind+'|'+code)+secHash(code+'|'+kind+'|scorely');
const secKeys={};
/* deriveBits+importKey invece di deriveKey: stessa chiave HKDF, ma evita
   il percorso deriveKey che su Safari/WebKit puo' restare appeso. */
const secKeyFor=(kind,code)=>{const k=kind+'|'+code;if(!secKeys[k])secKeys[k]=crypto.subtle.importKey('raw',secEnc.encode(code),'HKDF',false,['deriveBits']).then(km=>crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:secEnc.encode('scorely-v1'),info:secEnc.encode(kind)},km,256)).then(bits=>crypto.subtle.importKey('raw',bits,{name:'AES-GCM',length:256},false,['encrypt','decrypt']));return secKeys[k]};
const secKeyPair=async()=>{const kp=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);return{priv:kp.privateKey,pub:secB64(await crypto.subtle.exportKey('spki',kp.publicKey))}};
const secSignRaw=async(priv,raw)=>secB64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},priv,secEnc.encode(raw)));
const secVerifyRaw=async(pub,raw,sig)=>{try{if(!pub||!sig)return false;const k=await crypto.subtle.importKey('spki',secUnb64(pub),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);return await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},k,secUnb64(sig),secEnc.encode(raw))}catch(e){return false}};
const secSeal=async(kind,code,obj,priv)=>{const raw=JSON.stringify(obj),iv=crypto.getRandomValues(new Uint8Array(12)),key=await secKeyFor(kind,code);const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:secEnc.encode(kind)},key,secEnc.encode(raw));const env={e:1,iv:secB64(iv),ct:secB64(ct)};if(priv)env.sig=await secSignRaw(priv,raw);return JSON.stringify(env)};
const secOpen=async(kind,code,msg)=>{try{const env=JSON.parse(msg);if(!env||env.e!==1||typeof env.iv!=='string'||typeof env.ct!=='string')return null;const key=await secKeyFor(kind,code);const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:secUnb64(env.iv),additionalData:secEnc.encode(kind)},key,secUnb64(env.ct));const raw=secDec.decode(pt),d=JSON.parse(raw);return d&&typeof d==='object'&&!Array.isArray(d)?{d,raw,sig:typeof env.sig==='string'?env.sig:''}:null}catch(e){return null}};
const secQueues={};
/* ntfy.sh: messaggi oltre 4096 byte diventano allegati e il testo viene
   troncato: le viste cifrate grandi (base64 +33%) si perdevano e l'ospite
   non riceveva mai la partita. Ora i corpi lunghi viaggiano a pezzi. */
const secChunkSplit=body=>{if(body.length<=3400)return[body];
const id=secHash(body.length+'|'+Math.random()+'|'+Date.now()),parts=[];
for(let i=0;i<body.length;i+=3000)parts.push(body.slice(i,i+3000));
return parts.map((d,p)=>JSON.stringify({chunk:id,p,t:parts.length,d}))};
const secChunkBuf={};
const secReassemble=(kind,code,msg)=>{if(!msg.startsWith('{"chunk"'))return msg;
try{const c=JSON.parse(msg);if(!c||typeof c.chunk!=='string'||!Number.isInteger(c.p)||!Number.isInteger(c.t)||c.t<2||c.t>40||typeof c.d!=='string')return null;
const k=kind+'|'+code+'|'+c.chunk,b=secChunkBuf[k]||(secChunkBuf[k]={t:c.t,parts:{},at:Date.now()});
b.parts[c.p]=c.d;if(Object.keys(b.parts).length<c.t)return null;
delete secChunkBuf[k];let out='';for(let i=0;i<c.t;i++){if(typeof b.parts[i]!=='string')return null;out+=b.parts[i]}return out}catch(e){return null}};
/* Limiti ntfy.sh gratuiti: 250 messaggi/giorno per IP e burst limitato.
   Prima gli errori 429 venivano ingoiati e l'online sembrava morto senza
   spiegazione, mentre seek/annunci continuavano a consumare quota. Ora:
   stop temporaneo agli invii dopo un 429 e avviso visibile all'utente. */
let secBlockedUntil=0,secErrAt=0;
const secNotifyErr=msg=>{const now=Date.now();if(now-secErrAt<20000)return;secErrAt=now;try{if(typeof window!=='undefined'&&window.secErrHandler)window.secErrHandler(msg)}catch(e){}};
const secPost=(kind,code,obj,priv,keepalive)=>{const k=kind+'|'+code;const run=async()=>{try{
if(!keepalive&&Date.now()<secBlockedUntil)return false;
const body=await secSeal(kind,code,obj,priv);
for(const part of secChunkSplit(body)){const r=await fetch(NTFY+secTopic(kind,code),{method:'POST',body:part,keepalive:!!keepalive});
if(r.status===429){const ra=parseInt(r.headers&&r.headers.get&&r.headers.get('retry-after'),10);secBlockedUntil=Date.now()+(Number.isFinite(ra)&&ra>0?Math.min(ra,3600)*1000:60000);secNotifyErr('⚠️ Limite messaggi online raggiunto: aspetta qualche minuto o cambia rete (Wi-Fi/dati) e riprova');return false}
if(!r.ok){secNotifyErr('⚠️ Connessione online non riuscita: controlla la rete e riprova');return false}}
return true}catch(e){secNotifyErr('⚠️ Connessione online non riuscita: controlla la rete e riprova');return false}};secQueues[k]=(secQueues[k]||Promise.resolve()).then(run,run);return secQueues[k]};
const secOn=(es,fn)=>{let q=Promise.resolve();es.onmessage=e=>{q=q.then(()=>fn(e)).catch(()=>{})}};
/*SEC-END*/
