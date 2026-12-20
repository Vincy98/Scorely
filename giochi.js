/* Nuovi giochi Scorely: motore generico host-autorevole.
   Locale vs computer oppure stanza online N2 (messaggi cifrati/firmati da sec.js).
   L'host tiene lo stato vero in pg.ng; all'ospite viaggia solo la vista pubblica
   (mani avversarie = conteggi, segreti rimossi) + la sua mano privata. */
const NG={};
let NGSEL=[];
const ngSeats=()=>N2.on?N2.seats:state.match.names.length;
const ngCpuSeat=p=>N2.on?!!N2.cpu[p]:(pg.mode!=='pvp'&&p>0);
const ngClone=o=>JSON.parse(JSON.stringify(o));
function ngDeck(decks,jokers){const d=[];let id=0;for(let k=0;k<(decks||1);k++)for(let s=0;s<4;s++)for(let r=1;r<=13;r++)d.push({s,r,id:id++});for(let j=0;j<(jokers||0);j++)d.push({s:4,r:0,id:id++});return skShuffle(d)}
const ngSort=h=>h.sort((a,b)=>(a.s-b.s)||(a.r-b.r));
const ngRank=r=>r===0?'🃏':r===1?'A':r===11?'J':r===12?'Q':r===13?'K':''+r;
const ngSuit=s=>['♦','♥','♠','♣',''][s];
const ngCard=c=>`<div class="tc">${c.r===0?'<div class="ngjoker">🃏</div>':cardSVG(c.r,c.s,'fr')}</div>`;
const ngBtn=(a,label,i,v,cls)=>`<button class="mini ${cls||''}" data-action="ngAct" data-a="${a}"${i!==undefined?` data-i="${i}"`:''}${v!==undefined?` data-v="${esc(String(v))}"`:''}>${label}</button>`;
function ngHandHTML(x,opt){opt=opt||{};const h=x.hands[0]||[];
return `<div class="nghand">${h.map((c,i)=>`<button class="ngc ${NGSEL.includes(i)?'sel':''} ${opt.play&&opt.play(c,i)?'play':''}" data-action="${opt.sel?'ngSel':'ngAct'}" ${opt.sel?`data-i="${i}"`:`data-a="card" data-i="${i}"`} aria-label="${ngRank(c.r)}${ngSuit(c.s)}">${ngCard(c)}</button>`).join('')||'<span class="hint">Mano vuota</span>'}</div>`}
function ngOppHTML(x,extra){return `<div class="opp">${x.hands.map((h,i)=>i===0?'':`<div class="op ${pg.turn===i&&!pg.over?'on':''}"><b>${esc(pgName(i))}</b><span>${h.length} carte${extra?extra(i):''}</span></div>`).join('')}</div>`}
function ngInit(){const g=pg.game,n=ngSeats();NGSEL=[];
pg.ng={n,deck:[],hands:Array.from({length:n},()=>[]),sel:[],phase:'play',rot:[],vals:[],secret:[]};
NG[g].init(pg.ng,n);pg.turn=pg.ng.turn||0;pg.over=false;
if(!pg.msg)pg.msg='Tocca a '+pgName(pg.turn);
ngCpuSchedule();}
function ngAct(seat,a,i,v){const x=pg.ng;if(!x||pg.over)return;
NG[pg.game].act(x,seat,a,i,v);pg.turn=x.turn!==undefined?x.turn:pg.turn;
pgDraw();ngCpuSchedule();}
function ngCpuSchedule(){const x=pg.ng;if(!x||pg.over||!NG[pg.game])return;
if(NG[pg.game].simul){NG[pg.game].simul(x);return}
const seat=pg.turn;if(!ngCpuSeat(seat))return;
pgST(()=>{if(pg.over||pg.turn!==seat||!pg.ng)return;NG[pg.game].cpu(pg.ng,seat)},750);}
function ngNext(x){let t=x.turn;for(let k=0;k<x.n;k++){t=(t+1)%x.n;if(!x.out||!x.out[t])break}x.turn=t;pg.turn=t;
pg.msg=pg.over?pg.msg:'Tocca a '+pgName(t)}
function ngFinish(w,msg){pg.over=true;pg.win=w;if(w>=0){state.match.winner=w;confetti()}
pg.msg=msg;logMatch(state.match);save();render();pgDraw()}
function ngHandWin(w,pts,msg){/* mano vinta: punti in classifica, nuova mano con pgNew dall'utente */
pg.over=true;pg.win=w;pg.msg=msg;if(pts)addAll(pts);confetti();pgDraw();
const m=state.match;if(m.goal&&Math.max(...m.score)>=m.goal){const win=m.score.indexOf(Math.max(...m.score));state.match.winner=win;logMatch(m);save();render()}}
/* vista ospite */
function ngView(sh,s){const x=pg.ng,pub=ngClone(x);
pub.oc=x.hands.map(h=>h.length);delete pub.hands;pub.dk=x.deck?x.deck.length:0;delete pub.deck;
(x.secret||[]).forEach(k=>delete pub[k]);delete pub.sel;sh.ng=pub;
return{h:x.hands[s],dice:x.dice?x.dice[s]:undefined}}
function ngShadow(sh,p,R,n,me){const x=ngClone(sh.ng);
(x.rot||[]).forEach(f=>{if(Array.isArray(x[f]))x[f]=Array.from({length:n},(_,j)=>x[f][R(j)])});
(x.vals||[]).forEach(f=>{if(Number.isInteger(x[f])&&x[f]>=0)x[f]=(x[f]-me+n)%n});
if(Array.isArray(x.finished))x.finished=x.finished.map(v=>(v-me+n)%n);
if(Array.isArray(x.melds))x.melds.forEach(m=>{if(Number.isInteger(m.owner))m.owner=(m.owner-me+n)%n});
x.hands=Array.from({length:n},(_,j)=>j===0?(p.h||[]):Array.from({length:(x.oc||[])[R(j)]||0},(_,k)=>({s:0,r:1,id:-1-k})));
x.deck=Array.from({length:x.dk||0},(_,k)=>({s:0,r:1,id:-100-k}));
if(x.dice&&p.dice)x.dice[0]=p.dice;
pg.ng=x}
/* registrazione online per ogni gioco NG */
function ngRegister(){Object.keys(NG).forEach(g=>{
N2_VIEW[g]=(sh,s)=>ngView(sh,s);
N2_SHADOW[g]=(sh,p,R,n,me)=>ngShadow(sh,p,R,n,me);
N2_SEND[g]={ngAct:1};});}
const _ngKick=N2.kick;N2.kick=function(){if(NG[pg.game])return ngCpuSchedule();_ngKick()};
const _ngKickPh=N2.kickPhases;N2.kickPhases=function(){if(NG[pg.game])return ngCpuSchedule();_ngKickPh()};
const _ngAuto=N2.autoMove;N2.autoMove=function(seat){if(NG[pg.game]){NG[pg.game].cpu(pg.ng,seat);pg.msg='⏱ Tempo scaduto: mossa automatica';N2.queueView(true);return}_ngAuto(seat)};
/* ---------- utilità combinazioni (gin/burraco) ---------- */
function ngMeldOK(cards){/* tris o scala, max 1 jolly; asso basso o alto nelle scale */
if(cards.length<3)return false;const jok=cards.filter(c=>c.r===0),nat=cards.filter(c=>c.r>0);
if(jok.length>1)return false;
if(nat.every(c=>c.r===nat[0].r)&&new Set(nat.map(c=>c.s)).size===nat.length&&cards.length<=4)return true;
if(!nat.every(c=>c.s===nat[0].s))return false;
for(const aceHigh of[false,true]){const rs=nat.map(c=>c.r===1&&aceHigh?14:c.r).sort((a,b)=>a-b);
if(new Set(rs).size!==rs.length)continue;
const span=rs[rs.length-1]-rs[0]+1;if(span<=cards.length&&span>=3&&rs[0]>=1&&rs[rs.length-1]<=14)return true}
return false}
function ngDeadwood(hand){const val=c=>c.r===0?25:Math.min(c.r,10);
let best=hand.reduce((a,c)=>a+val(c),0);
(function rec(rest,dead){if(dead>=best)return;if(!rest.length){best=dead;return}
const first=rest[0],others=rest.slice(1);
rec(others,dead+val(hand[first]));
const subsets=[];(function pick(k,cur){if(cur.length>=2)subsets.push(cur.slice());
for(let i=k;i<others.length;i++){cur.push(others[i]);pick(i+1,cur);cur.pop()}})(0,[]);
for(const sub of subsets){const combo=[first].concat(sub);
if(ngMeldOK(combo.map(i=>hand[i])))rec(rest.filter(x=>!combo.includes(x)),dead)}
})(hand.map((_,i)=>i),0);
return best}
/* ================= GIN RUMMY ================= */
NG.ginrummy={min:2,max:2,
init(x){x.deck=ngDeck(1,0);x.hands=[0,1].map(()=>ngSort(x.deck.splice(0,10)));
x.disc=[x.deck.pop()];x.phase='draw';x.turn=0;x.rot=[];x.secret=[];
pg.msg='Gin Rummy: pesca dal mazzo o dallo scarto, poi scarta. Bussare con scarto ≤10.'},
act(x,seat,a,i){if(pg.turn!==seat)return;const h=x.hands[seat];
if(x.phase==='draw'){if(a==='deck'&&x.deck.length)h.push(x.deck.pop());
else if(a==='disc'&&x.disc.length)h.push(x.disc.pop());else return;
ngSort(h);x.phase='discard';pg.msg=pgName(seat)+': scarta una carta (o bussa)';}
else if(x.phase==='discard'){
if(a==='knock'){const dw=ngDeadwood(h);if(dw>10){if(seat===0)toast('Scarto '+dw+': puoi bussare solo con ≤10');return}
const opp=1-seat,odw=ngDeadwood(x.hands[opp]);
let pts,msg;if(dw===0){pts=25+odw;msg='🎉 GIN di '+pgName(seat)+'! +'+pts}
else if(odw>dw){pts=odw-dw;msg='✊ '+pgName(seat)+' bussa ('+dw+' contro '+odw+'): +'+pts}
else{pts=25+(dw-odw);msg='💥 Sottotaglio! '+pgName(opp)+' vince +'+pts;
const arr=[0,0];arr[opp]=pts;return ngHandWin(opp,arr,msg)}
const arr=[0,0];arr[seat]=pts;return ngHandWin(seat,arr,msg)}
if(a!=='card'||!h[i])return;x.disc.push(h.splice(i,1)[0]);
if(x.deck.length<=2){pg.over=true;pg.msg='Mazzo finito: mano patta';pgDraw();return}
x.phase='draw';ngNext(x)}},
cpu(x,seat){const h=x.hands[seat];
if(x.phase==='draw'){const top=x.disc[x.disc.length-1];
const take=top&&ngDeadwood(h.concat(top))<ngDeadwood(h)-2;
return ngAct(seat,take?'disc':'deck')}
const dw=ngDeadwood(h);if(dw<=7||(dw<=10&&x.deck.length<14))return ngAct(seat,'knock');
let bi=0,bd=1e9;h.forEach((c,i)=>{const d=ngDeadwood(h.filter((_,k)=>k!==i))+Math.min(c.r,10)*.1;
if(d<bd){bd=d;bi=i}});ngAct(seat,'card',bi)},
draw(x){const my=pg.turn===0&&!pg.over;
return `${ngOppHTML(x)}<div class="ngmid">
<button class="ngpile" data-action="ngAct" data-a="deck" aria-label="Pesca dal mazzo">${cardBack()}<span>${x.dk!==undefined?x.dk:x.deck.length}</span></button>
<button class="ngpile" data-action="ngAct" data-a="disc" aria-label="Prendi lo scarto">${x.disc.length?ngCard(x.disc[x.disc.length-1]):'—'}</button>
<div class="nginfo">Scarto in mano: <b>${ngDeadwood(x.hands[0])}</b>${x.phase==='discard'&&my?ngBtn('knock','✊ Bussa / Gin',undefined,undefined,'go'):''}</div></div>
${ngHandHTML(x)}<p class="hint">${my?(x.phase==='draw'?'Pesca dal mazzo o prendi lo scarto':'Tocca una carta per scartarla'):'Aspetta il tuo turno'}</p>`}};
/* ================= PRESIDENTE ================= */
NG.presidente={min:2,max:4,
init(x,n){x.deck=ngDeck(1,0);x.hands=Array.from({length:n},()=>[]);
x.deck.forEach((c,i)=>x.hands[i%n].push(c));x.hands.forEach(ngSort);
x.pile=[];x.pileN=0;x.pileR=0;x.last=-1;x.passes=0;x.finished=[];x.out=Array(n).fill(false);
x.turn=x.hands.findIndex(h=>h.some(c=>c.r===3&&c.s===1));if(x.turn<0)x.turn=0;
x.rot=['out'];x.vals=['last'];x.secret=[];
pg.msg='Presidente: gioca carte uguali più alte di quelle in tavola, o passa.'},
act(x,seat,a,i,v){if(pg.turn!==seat||x.out[seat])return;const h=x.hands[seat];
if(a==='pass'){if(!x.pile.length)return;x.passes++;
const alive=x.out.filter(o=>!o).length;
if(x.passes>=alive-1){x.pile=[];x.pileN=0;x.pileR=0;x.passes=0;
if(x.out[x.last]){x.turn=x.finished.length?x.turn:x.turn;ngNext(x)}else{x.turn=x.last;pg.turn=x.turn}
pg.msg='Giro chiuso: apre '+pgName(x.turn);return}
return ngNext(x)}
if(a!=='play')return;const ids=String(v||'').split(',').map(Number).filter(k=>h[k]);
if(!ids.length)return;const cards=ids.map(k=>h[k]),r=cards[0].r;
if(!cards.every(c=>c.r===r))return;
const val=r===1?14:r===2?15:r,pileVal=x.pileR===1?14:x.pileR===2?15:x.pileR;
if(x.pile.length&&(cards.length!==x.pileN||val<=pileVal)){if(seat===0)toast('Servono '+x.pileN+' carte uguali più alte');return}
ids.sort((p,q)=>q-p).forEach(k=>h.splice(k,1));
x.pile=cards;x.pileN=cards.length;x.pileR=r;x.last=seat;x.passes=0;NGSEL=[];
if(!h.length){x.out[seat]=true;x.finished.push(seat);
const titles=['👑 Presidente','🥈 Vicepresidente','🧹 Vice-asino','💩 Asino'];
pg.msg=pgName(seat)+' chiude: '+titles[Math.min(x.finished.length-1,3)];
const alive=x.out.map((o,k)=>o?-1:k).filter(k=>k>=0);
if(alive.length<=1){x.finished.push(alive[0]);const pts=Array(x.n).fill(0);
x.finished.forEach((s,k)=>pts[s]=Math.max(0,(x.n-1-k))*10);
return ngHandWin(x.finished[0],pts,'👑 '+pgName(x.finished[0])+' è il Presidente!')}
x.pile=[];x.pileN=0;x.pileR=0;return ngNext(x)}
if(r===2){x.pile=[];x.pileN=0;x.pileR=0;pg.msg='💥 Il 2 chiude il giro: riapre '+pgName(seat);return}
ngNext(x)},
cpu(x,seat){const h=x.hands[seat],by={};h.forEach((c,i)=>{(by[c.r]=by[c.r]||[]).push(i)});
const val=r=>r===1?14:r===2?15:r;
const opts=Object.keys(by).map(Number).filter(r=>x.pile.length?
(by[r].length>=x.pileN&&val(r)>(x.pileR===1?14:x.pileR===2?15:x.pileR)):true)
.sort((p,q)=>val(p)-val(q));
if(!opts.length)return ngAct(seat,'pass');
const r=opts[0],need=x.pile.length?x.pileN:Math.min(by[r].length,pg.mode==='hard'?by[r].length:1);
ngAct(seat,'play',0,by[r].slice(0,need).join(','))},
draw(x){const my=pg.turn===0&&!pg.over;
return `${ngOppHTML(x,i=>x.out[i]?' · fuori':'')}
<div class="ngmid"><div class="ngpile2">${x.pile.length?x.pile.map(ngCard).join(''):'<span class="hint">Tavolo libero: apri tu</span>'}</div>
${my?`<div class="ngbtns">${ngBtn('play','▶ Gioca selezionate',0,NGSEL.join(','),'go')}${x.pile.length?ngBtn('pass','⏭ Passo'):''}</div>`:''}</div>
${ngHandHTML(x,{sel:true})}<p class="hint">Seleziona carte uguali (il 2 è il più forte e chiude il giro), poi Gioca.</p>`}};
/* ================= PESCA (Go Fish) ================= */
NG.pesca={min:2,max:4,
init(x,n){x.deck=ngDeck(1,0);const each=n===2?7:5;
x.hands=Array.from({length:n},()=>ngSort(x.deck.splice(0,each)));
x.books=Array.from({length:n},()=>[]);x.ask=-1;x.turn=0;
x.rot=['books'];x.vals=['ask'];x.secret=[];
x.hands.forEach((h,s)=>ngPescaBooks(x,s));
pg.msg='Pesca: scegli un avversario, poi tocca un valore che hai in mano.'},
act(x,seat,a,i){if(pg.turn!==seat)return;
if(a==='ask'){if(i===seat||!x.hands[i]||!x.hands[i].length)return;x.ask=i;
pg.msg=pgName(seat)+' chiede a '+pgName(i)+': tocca il valore';return}
if(a!=='card'||x.ask<0)return;const h=x.hands[seat];if(!h[i])return;
const r=h[i].r,target=x.ask;x.ask=-1;
const got=x.hands[target].filter(c=>c.r===r);
if(got.length){x.hands[target]=x.hands[target].filter(c=>c.r!==r);
h.push(...got);ngSort(h);ngPescaBooks(x,seat);x.dry=0;
pg.msg='🎣 '+pgName(seat)+' prende '+got.length+' × '+ngRank(r)+' da '+pgName(target)+' e rigioca!';
if(ngPescaEnd(x))return;return}
pg.msg='🐟 Pesca! '+pgName(target)+' non ha '+ngRank(r);x.dry=(x.dry||0)+1;
if(!x.deck.length&&x.dry>x.n*13){const pts=x.books.map(b=>b.length*10),w=pts.indexOf(Math.max(...pts));return ngHandWin(w,pts,'📚 Libri finiti: vince '+pgName(w))}
if(x.deck.length){h.push(x.deck.pop());ngSort(h);ngPescaBooks(x,seat)}
if(ngPescaEnd(x))return;ngNext(x)},
cpu(x,seat){const h=x.hands[seat];if(!h.length)return ngNext(x);
const counts={};h.forEach(c=>counts[c.r]=(counts[c.r]||0)+1);
const r=+Object.keys(counts).sort((p,q)=>counts[q]-counts[p])[0];
let target=-1,best=-1;x.hands.forEach((oh,i)=>{if(i!==seat&&oh.length>best){best=oh.length;target=i}});
x.ask=target;ngAct(seat,'card',h.findIndex(c=>c.r===r))},
draw(x){const my=pg.turn===0&&!pg.over;
return `${ngOppHTML(x,i=>' · 📚 '+x.books[i].length+' libri')}
<div class="ngmid"><div class="nginfo">Mazzo: <b>${x.dk!==undefined?x.dk:x.deck.length}</b> · Tuoi libri: <b>${x.books[0].map(ngRank).join(' ')||'—'}</b></div>
${my&&x.ask<0?`<div class="ngbtns">${x.hands.map((h,i)=>i===0||!h.length?'':ngBtn('ask','Chiedi a '+esc(pgName(i)),i)).join('')}</div>`:''}
${my&&x.ask>=0?`<div class="sc-info">Chiedi a ${esc(pgName(x.ask))}: tocca un valore in mano</div>`:''}</div>
${ngHandHTML(x)}<p class="hint">Quattro carte uguali = un libro. Chi ne fa di più vince.</p>`}};
function ngPescaBooks(x,s){const counts={};x.hands[s].forEach(c=>counts[c.r]=(counts[c.r]||0)+1);
Object.keys(counts).forEach(r=>{if(counts[r]===4){x.hands[s]=x.hands[s].filter(c=>c.r!==+r);x.books[s].push(+r)}})}
function ngPescaEnd(x){const total=x.books.reduce((a,b)=>a+b.length,0);
if(total<13&&x.hands.some(h=>h.length))return false;
const pts=x.books.map(b=>b.length*10),w=pts.indexOf(Math.max(...pts));
ngHandWin(w,pts,'📚 '+pgName(w)+' vince con '+x.books[w].length+' libri!');return true}
/* ================= ASINO + UOMO NERO (coppie) ================= */
function ngPairsInit(x,n,special){x.deck=ngDeck(1,0).filter(c=>!(c.r===special.r&&c.s!==special.s));
/* resta una sola carta speciale: chi la tiene alla fine perde */
x.hands=Array.from({length:n},()=>[]);x.deck.forEach((c,i)=>x.hands[i%n].push(c));
x.hands.forEach((h,s)=>ngDropPairs(x,s));x.turn=0;x.rot=[];x.secret=[]}
function ngDropPairs(x,s){const counts={};x.hands[s].forEach(c=>counts[c.r]=(counts[c.r]||0)+1);
const kept={};x.hands[s]=x.hands[s].filter(c=>counts[c.r]%2===1&&!kept[c.r]&&(kept[c.r]=1));ngSort(x.hands[s])}
function ngPairsEnd(x,loseMsg){const alive=x.hands.map((h,i)=>h.length?i:-1).filter(i=>i>=0);
if(alive.length>1)return false;const loser=alive[0];
const pts=x.hands.map((_,i)=>i===loser?0:10);
const w=pts.indexOf(Math.max(...pts));
ngHandWin(w,pts,loseMsg.replace('{n}',pgName(loser)));return true}
NG.asino={min:2,max:4,
init(x,n){ngPairsInit(x,n,{r:11,s:2});pg.msg='Asino: le coppie si scartano da sole. Scegli una carta coperta del giocatore dopo di te; chi resta con il Fante di picche è l’Asino!'},
act(x,seat,a,i){if(pg.turn!==seat||a!=='take')return;
let next=(seat+1)%x.n;while(!x.hands[next].length&&next!==seat)next=(next+1)%x.n;
if(next===seat||!x.hands[next][i])return;
x.hands[seat].push(x.hands[next].splice(i,1)[0]);ngDropPairs(x,seat);
pg.msg=pgName(seat)+' prende una carta da '+pgName(next);
if(ngPairsEnd(x,'🫏 {n} resta con l’Asino!'))return;ngNext(x);
while(!x.hands[x.turn].length&&!pg.over)ngNext(x)},
cpu(x,seat){let next=(seat+1)%x.n;while(!x.hands[next].length&&next!==seat)next=(next+1)%x.n;
ngAct(seat,'take',Math.floor(Math.random()*x.hands[next].length))},
draw(x){let next=1%x.n;while(next!==0&&!x.hands[next].length)next=(next+1)%x.n;
return `${ngOppHTML(x)}<div class="ngmid"><div class="nginfo">🫏 Carta Asino: <b>Fante di picche</b></div>
${pg.turn===0&&!pg.over?`<div class="ngbtns">${x.hands[next].map((_,i)=>ngBtn('take','🎴 Carta '+(i+1)+' di '+esc(pgName(next)),i)).join('')}</div>`:''}</div>
${ngHandHTML(x)}<p class="hint">Le coppie si scartano automaticamente. Scegli una carta coperta del giocatore successivo.</p>`}};
NG.uomonero={min:2,max:4,
init(x,n){ngPairsInit(x,n,{r:11,s:2});pg.msg='Uomo nero: le coppie si scartano da sole. Pesca una carta coperta dal giocatore prima di te; chi resta col Fante di picche è l’Uomo nero!'},
act(x,seat,a){if(pg.turn!==seat||a!=='draw')return;
let prev=(seat-1+x.n)%x.n;while(!x.hands[prev].length&&prev!==seat)prev=(prev-1+x.n)%x.n;
if(prev===seat)return;
const k=Math.floor(Math.random()*x.hands[prev].length);
x.hands[seat].push(x.hands[prev].splice(k,1)[0]);ngDropPairs(x,seat);
pg.msg=pgName(seat)+' pesca da '+pgName(prev);
if(ngPairsEnd(x,'🖤 {n} è l’Uomo nero!'))return;ngNext(x);
while(!x.hands[x.turn].length&&!pg.over)ngNext(x)},
cpu(x,seat){ngAct(seat,'draw')},
draw(x){const prev=(0-1+x.n)%x.n;
return `${ngOppHTML(x)}<div class="ngmid"><div class="nginfo">🖤 Uomo nero: <b>Fante di picche</b></div>
${pg.turn===0&&!pg.over?ngBtn('draw','🎴 Pesca da '+esc(pgName(prev)),undefined,undefined,'go'):''}</div>
${ngHandHTML(x)}<p class="hint">Le coppie si scartano automaticamente.</p>`}};
/* ================= BURRACO semplificato 2P ================= */
const ngBurVal=c=>c.r===0?30:c.r===2?20:c.r===1?15:c.r>=11?10:5;
NG.burraco={min:2,max:2,
init(x){x.deck=ngDeck(2,4);x.hands=[0,1].map(()=>ngSort(x.deck.splice(0,11)));
x.pile=[x.deck.pop()];x.melds=[];x.phase='draw';x.turn=0;x.rot=[];x.secret=[];
pg.msg='Burraco semplificato: pesca o prendi tutto lo scarto, cala combinazioni (burraco = 7+ carte), scarta. Chiusura solo con un burraco.'},
act(x,seat,a,i,v){if(pg.turn!==seat)return;const h=x.hands[seat];
if(x.phase==='draw'){if(a==='deck')h.push(x.deck.pop());
else if(a==='pile'){h.push(...x.pile);x.pile=[]}else return;
ngSort(h);x.phase='play';pg.msg=pgName(seat)+': cala o scarta';return}
if(a==='meld'){const ids=String(v||'').split(',').map(Number).filter(k=>h[k]);
const cards=ids.map(k=>h[k]);
if(!ngMeldOK(cards)){if(seat===0)toast('Combinazione non valida: tris o scala, max 1 jolly/2');return}
if(h.length-cards.length<2&&cards.length<7&&!x.melds.some(m=>m.owner===seat&&m.cards.length>=7)){if(seat===0)toast('Senza burraco devi tenere almeno 2 carte');return}
ids.sort((p,q)=>q-p).forEach(k=>h.splice(k,1));
x.melds.push({owner:seat,cards});NGSEL=[];
pg.msg='🃏 '+pgName(seat)+' cala '+cards.length+' carte'+(cards.length>=7?' · BURRACO!':'');return}
if(a==='attach'){const m=x.melds[i];if(!m||m.owner!==seat)return;
const ids=String(v||'').split(',').map(Number).filter(k=>h[k]);
const cards=ids.map(k=>h[k]);
if(!cards.length||!ngMeldOK(m.cards.concat(cards))){if(seat===0)toast('Non si attacca così');return}
if(h.length-cards.length<2&&m.cards.length+cards.length<7&&!x.melds.some(mm=>mm.owner===seat&&mm.cards.length>=7)){if(seat===0)toast('Senza burraco devi tenere almeno 2 carte');return}
ids.sort((p,q)=>q-p).forEach(k=>h.splice(k,1));m.cards.push(...cards);NGSEL=[];
pg.msg='🧩 '+pgName(seat)+' attacca alla combinazione ('+m.cards.length+' carte)';return}
if(a!=='card'||!h[i])return;
const hasBur=x.melds.some(m=>m.owner===seat&&m.cards.length>=7);
if(h.length===1&&!hasBur){if(seat===0)toast('Per chiudere serve prima un burraco (7+ carte calate)');return}
x.pile.push(h.splice(i,1)[0]);NGSEL=[];
if(!h.length||!x.deck.length){const pts=[0,0];
[0,1].forEach(s=>{pts[s]=x.melds.filter(m=>m.owner===s)
.reduce((sum,m)=>sum+m.cards.reduce((t,c)=>t+ngBurVal(c),0)+(m.cards.length>=7?(m.cards.some(c=>c.r===0||c.r===2)?100:200):0),0)
-x.hands[s].reduce((t,c)=>t+ngBurVal(c),0)+(s===seat&&!h.length?100:0)});
const w=pts[0]===pts[1]?-1:(pts[0]>pts[1]?0:1);
return ngHandWin(w,pts,'🏁 Mano chiusa: '+pts[0]+' a '+pts[1]+(w>=0?' · vince '+pgName(w):' · pari'))}
x.phase='draw';ngNext(x)},
cpu(x,seat){const h=x.hands[seat];
if(x.phase==='draw'){const top=x.pile[x.pile.length-1];
const useful=top&&h.filter(c=>c.r===top.r).length>=2;
return ngAct(seat,useful?'pile':'deck')}
/* cerca una combinazione da calare */
for(let a=0;a<h.length;a++)for(let b=a+1;b<h.length;b++)for(let c=b+1;c<h.length;c++)
if(ngMeldOK([h[a],h[b],h[c]])&&(h.length-3>=2||x.melds.some(m=>m.owner===seat&&m.cards.length>=7)))return ngAct(seat,'meld',0,[a,b,c].join(','));
const hasBur=x.melds.some(m=>m.owner===seat&&m.cards.length>=7);
let bi=h.length-1;h.forEach((c,i)=>{if(ngBurVal(c)<ngBurVal(h[bi]))bi=i});
if(h.length===1&&!hasBur){/* non può chiudere: scarta comunque solo se possibile, altrimenti pesca prossimo giro */
return ngAct(seat,'card',0)}
ngAct(seat,'card',bi)},
draw(x){const my=pg.turn===0&&!pg.over;
const melds=x.melds.map((m,i)=>`<div class="ngmeld ${m.owner===0?'mine':''}"><b>${esc(pgName(m.owner))}</b>${m.cards.map(ngCard).join('')}
${my&&x.phase==='play'&&m.owner===0?ngBtn('attach','🧩 Attacca selezionate',i,NGSEL.join(',')):''}</div>`).join('');
return `${ngOppHTML(x)}<div class="ngmid">
<button class="ngpile" data-action="ngAct" data-a="deck" aria-label="Pesca dal mazzo">${cardBack()}<span>${x.dk!==undefined?x.dk:x.deck.length}</span></button>
<button class="ngpile" data-action="ngAct" data-a="pile" aria-label="Prendi lo scarto">${x.pile.length?ngCard(x.pile[x.pile.length-1]):'—'}<span>${x.pile.length}</span></button>
${my&&x.phase==='play'?ngBtn('meld','🃏 Cala selezionate',0,NGSEL.join(','),'go')+(NGSEL.length===1?ngBtn('card','🗑 Scarta selezionata',NGSEL[0]):''):''}</div>
<div class="ngmelds">${melds||'<span class="hint">Nessuna combinazione calata</span>'}</div>
${ngHandHTML(x,{sel:true})}<p class="hint">${my?(x.phase==='draw'?'Pesca dal mazzo o prendi tutto lo scarto':'Seleziona e cala, oppure tocca una carta per scartarla (doppio tocco seleziona)'):'Aspetta il tuo turno'}</p>`}};
Object.assign(RULES,{
ginrummy:[['🎯','Scopo','Mano con scarto (carte fuori combinazione) più basso; partita a 100.'],['🃏','Turno','Pesca dal mazzo o dallo scarto, poi scarta.'],['✊','Bussare','Con scarto ≤10 puoi bussare: vinci la differenza. Gin (scarto 0) = +25 bonus. Sottotaglio = +25 all’avversario.']],
presidente:[['🎯','Scopo','Restare senza carte per primo: Presidente! Ultimo = Asino.'],['🃏','Come si gioca','Gioca carte uguali più alte di quelle in tavola (stesso numero di carte) o passa. Il 2 è il più forte e chiude il giro.']],
pesca:[['🎯','Scopo','Fare più libri (4 carte uguali) degli altri.'],['🎣','Come si gioca','Chiedi un valore che hai in mano a un avversario: se ce l’ha te lo dà e rigiochi, altrimenti “Pesca!” dal mazzo.']],
asino:[['🎯','Scopo','Non restare con il Fante di picche, la carta Asino.'],['🃏','Come si gioca','Le coppie si scartano da sole; a turno scegli una carta coperta del giocatore successivo.']],
uomonero:[['🎯','Scopo','Non restare con il Fante di picche, l’Uomo nero.'],['🃏','Come si gioca','Le coppie si scartano da sole; a turno peschi una carta coperta dal giocatore prima di te.']],
burraco:[['🎯','Scopo','Più punti calando combinazioni; burraco = combinazione da 7+ carte.'],['🃏','Turno','Pesca dal mazzo o prendi tutto lo scarto, cala/attacca, scarta.'],['⚠️','Semplificato','2 giocatori, senza pozzetto: chiusura solo con un burraco fatto. Burraco pulito 200, sporco 100, chiusura +100.']]});
ngRegister();
