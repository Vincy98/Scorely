/* Scorely: sicurezza stanze online (vedi commento nel file). */
/*SEC-BEGIN*/
/* Sicurezza stanze (tappa 5): i topic MQTT sono pubblici, quindi il codice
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
/* I corpi lunghi viaggiano a pezzi: nato per il limite 4096 byte di
   ntfy.sh, resta anche su MQTT (nessun limite pratico, ma spezzare non
   costa nulla e protegge da eventuali limiti del broker). */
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
/* Trasporto: MQTT pubblico su WebSocket (broker EMQX, nessun account).
   ntfy.sh dal 16/12/2026 blocca la pubblicazione dalle pagine web di
   altri siti (anti-abuso): l'online da GitHub Pages era morto. Client
   MQTT 3.1.1 minimo, una sola connessione condivisa per tutti i topic
   (diretta, 2P classico, multiplayer, viste): CONNECT clean session
   keepalive 60, SUBSCRIBE/PUBLISH QoS0, PINGREQ ogni 45s, coda degli
   invii finche' non connesso, riconnessione con backoff e
   re-subscribe automatica. QoS0 come prima con ntfy (best effort):
   annunci, seek e sync periodici coprono le eventuali perdite.
   Errori mai silenziosi: avviso visibile a connessione persa e a
   connessione ripristinata. */
const secBroker='wss://broker.emqx.io:8084/mqtt';
let secErrAt=0;
const secNotifyErr=msg=>{const now=Date.now();if(now-secErrAt<20000)return;secErrAt=now;try{if(typeof window!=='undefined'&&window.secErrHandler)window.secErrHandler(msg)}catch(e){}};
const secMqttStr=s=>{const b=secEnc.encode(s),o=new Uint8Array(2+b.length);o[0]=b.length>>8;o[1]=b.length&255;o.set(b,2);return o};
const secMqttPacket=(type,payload)=>{let len=payload.length;const hdr=[type];do{let d=len%128;len=Math.floor(len/128);if(len>0)d|=128;hdr.push(d)}while(len>0);const o=new Uint8Array(hdr.length+payload.length);o.set(hdr,0);o.set(payload,hdr.length);return o};
const secMqttJoin=parts=>{let n=0;for(const p of parts)n+=p.length;const o=new Uint8Array(n);let x=0;for(const p of parts){o.set(p,x);x+=p.length}return o};
/* Parsing pacchetti in arrivo: ritorna {type,payload,rest} o null se
   il buffer non contiene ancora un pacchetto completo. */
const secMqttParse=buf=>{if(buf.length<2)return null;let mult=1,len=0,i=1,ok=false;
while(i<buf.length&&i<5){const d=buf[i++];len+=(d&127)*mult;mult*=128;if(!(d&128)){ok=true;break}}
if(!ok||buf.length<i+len)return null;
return{type:buf[0]>>4,payload:buf.slice(i,i+len),rest:buf.slice(i+len)}};
const secConn={ws:null,ready:false,buf:new Uint8Array(0),queue:[],subs:{},delay:2000,ping:null,reconnect:null,lost:false,subSeq:0};
const secSubCount=()=>Object.keys(secConn.subs).reduce((n,t)=>n+secConn.subs[t].length,0);
const secSendSub=topic=>{const id=++secConn.subSeq&0xffff||1;secConn.ws.send(secMqttPacket(0x82,secMqttJoin([new Uint8Array([id>>8,id&255]),secMqttStr(topic),new Uint8Array([0])])))};
const secPublishRaw=(topic,body)=>{secConn.ws.send(secMqttPacket(0x30,secMqttJoin([secMqttStr(topic),secEnc.encode(body)])))};
const secScheduleReconnect=()=>{clearTimeout(secConn.reconnect);secConn.reconnect=setTimeout(secEnsure,secConn.delay);secConn.delay=Math.min(secConn.delay*2,15000)};
function secEnsure(){
if(secConn.ws&&(secConn.ws.readyState===0||secConn.ws.readyState===1))return;
clearTimeout(secConn.reconnect);
let ws;try{ws=new WebSocket(secBroker,'mqtt')}catch(e){secScheduleReconnect();return}
secConn.ws=ws;ws.binaryType='arraybuffer';secConn.buf=new Uint8Array(0);
ws.onopen=()=>{const vh=secMqttJoin([secMqttStr('MQTT'),new Uint8Array([4,2,0,60])]);
try{ws.send(secMqttPacket(0x10,secMqttJoin([vh,secMqttStr('scorely-'+secHash(''+Date.now()+Math.random()))])))}catch(e){try{ws.close()}catch(_){}}};
ws.onmessage=ev=>{const d=new Uint8Array(ev.data),nb=new Uint8Array(secConn.buf.length+d.length);
nb.set(secConn.buf,0);nb.set(d,secConn.buf.length);secConn.buf=nb;
for(;;){const p=secMqttParse(secConn.buf);if(!p)break;secConn.buf=p.rest;secMqttHandle(p.type,p.payload)}};
ws.onerror=()=>{try{ws.close()}catch(e){}};
ws.onclose=()=>{if(secConn.ws===ws)secConn.ws=null;secConn.ready=false;clearInterval(secConn.ping);
for(const t in secConn.subs)for(const h of secConn.subs[t]){try{h.onerror&&h.onerror()}catch(e){}}
if(secSubCount()>0||secConn.queue.length){secConn.lost=true;secNotifyErr('⚠️ Connessione online persa: riprovo da solo tra pochi secondi…');secScheduleReconnect()}};
}
function secMqttHandle(type,payload){
if(type===2){/* CONNACK */
if(payload.length>=2&&payload[1]!==0){secNotifyErr('⚠️ Il servizio online ha rifiutato la connessione. Riprovo…');try{secConn.ws&&secConn.ws.close()}catch(e){}return}
secConn.ready=true;secConn.delay=2000;
for(const t in secConn.subs)try{secSendSub(t)}catch(e){}
clearInterval(secConn.ping);
secConn.ping=setInterval(()=>{if(secConn.ready&&secConn.ws&&secConn.ws.readyState===1)try{secConn.ws.send(secMqttPacket(0xC0,new Uint8Array(0)))}catch(e){}},45000);
const q=secConn.queue;secConn.queue=[];
for(const item of q)try{secPublishRaw(item.topic,item.body)}catch(e){secConn.queue.push(item)}
for(const t in secConn.subs)for(const h of secConn.subs[t]){try{h.onopen&&h.onopen()}catch(e){}}
if(secConn.lost){secConn.lost=false;secErrAt=0;secNotifyErr('✅ Connessione online ripristinata')}
}else if(type===3){/* PUBLISH */
if(payload.length<2)return;const tlen=(payload[0]<<8)|payload[1];
if(payload.length<2+tlen)return;
const topic=secDec.decode(payload.slice(2,2+tlen)),msg=secDec.decode(payload.slice(2+tlen));
const hs=secConn.subs[topic];if(!hs)return;
const ev={data:JSON.stringify({event:'message',message:msg,time:Date.now()/1000})};
for(const h of hs.slice()){try{h.onmessage&&h.onmessage(ev)}catch(e){}}
}}
/* Sostituto di EventSource: stessa interfaccia (onmessage/onopen/
   onerror/close) sopra la connessione MQTT condivisa. */
const secSub=(kind,code)=>{const topic=secTopic(kind,code);
const h={onmessage:null,onopen:null,onerror:null,close(){const hs=secConn.subs[topic];if(!hs)return;
const i=hs.indexOf(h);if(i>=0)hs.splice(i,1);
if(!hs.length){delete secConn.subs[topic];
if(secConn.ready&&secConn.ws&&secConn.ws.readyState===1){const id=++secConn.subSeq&0xffff||1;
try{secConn.ws.send(secMqttPacket(0xA2,secMqttJoin([new Uint8Array([id>>8,id&255]),secMqttStr(topic)])))}catch(e){}}}
if(secSubCount()===0&&!secConn.queue.length&&secConn.ws){const ws=secConn.ws;secConn.ws=null;secConn.ready=false;clearInterval(secConn.ping);clearTimeout(secConn.reconnect);try{ws.close()}catch(e){}}}};
(secConn.subs[topic]=secConn.subs[topic]||[]).push(h);
if(secConn.ready&&secConn.ws&&secConn.ws.readyState===1){try{secSendSub(topic)}catch(e){}setTimeout(()=>{try{h.onopen&&h.onopen()}catch(e){}},0)}
else secEnsure();
return h};
const secPost=(kind,code,obj,priv,keepalive)=>{const k=kind+'|'+code;const run=async()=>{try{
const body=await secSeal(kind,code,obj,priv),topic=secTopic(kind,code);
for(const part of secChunkSplit(body)){
if(secConn.ready&&secConn.ws&&secConn.ws.readyState===1){try{secPublishRaw(topic,part);continue}catch(e){}}
secConn.queue.push({topic,body:part});if(secConn.queue.length>1000)secConn.queue.shift();secEnsure()}
return true}catch(e){secNotifyErr('⚠️ Connessione online non riuscita: controlla la rete e riprova');return false}};secQueues[k]=(secQueues[k]||Promise.resolve()).then(run,run);return secQueues[k]};
const secOn=(es,fn)=>{let q=Promise.resolve();es.onmessage=e=>{q=q.then(()=>fn(e)).catch(()=>{})}};
/*SEC-END*/
