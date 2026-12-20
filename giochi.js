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
if(x.word)pub.masked=x.word.split('').map(c=>x.guessed.includes(c)?c:'_').join(' ');
if(x.dice&&pg.game==='bugiardi'){pub.diceCounts=x.dice.map(d=>d.length);delete pub.dice}
(x.secret||[]).forEach(k=>delete pub[k]);delete pub.sel;sh.ng=pub;
return{h:x.hands[s],dice:x.dice?x.dice[s]:undefined}}
function ngShadow(sh,p,R,n,me){const x=ngClone(sh.ng);
(x.rot||[]).forEach(f=>{if(Array.isArray(x[f]))x[f]=Array.from({length:n},(_,j)=>x[f][R(j)])});
(x.vals||[]).forEach(f=>{if(Number.isInteger(x[f])&&x[f]>=0)x[f]=(x[f]-me+n)%n});
if(Array.isArray(x.finished))x.finished=x.finished.map(v=>(v-me+n)%n);
if(Array.isArray(x.melds))x.melds.forEach(m=>{if(Number.isInteger(m.owner))m.owner=(m.owner-me+n)%n});
(x.rot7||[]).forEach(f=>{if(Array.isArray(x[f])&&n===2)x[f]=x[f].slice(7).concat(x[f].slice(0,7))});
x.hands=Array.from({length:n},(_,j)=>j===0?(p.h||[]):Array.from({length:(x.oc||[])[R(j)]||0},(_,k)=>({s:0,r:1,id:-1-k})));
if(x.diceCounts)x.dice=Array.from({length:n},(_,j)=>j===0?(p.dice||[]):Array(x.diceCounts[R(j)]||0).fill(1));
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
/* ================= GOMOKU ================= */
NG.gomoku={min:2,max:2,
init(x){x.board=Array(169).fill(-1);x.turn=0;x.last=-1;x.rot=[];x.secret=[];
pg.msg='Gomoku: allinea 5 pedine in fila su griglia 13×13.'},
act(x,seat,a,i){if(pg.turn!==seat||a!=='cell'||x.board[i]!== -1)return;
x.board[i]=seat;x.last=i;
if(ngGomWin(x.board,i,seat))return ngHandWin(seat,seat===0?[10,0]:[0,10],'🏆 '+pgName(seat)+' allinea 5!');
if(!x.board.includes(-1)){pg.over=true;pg.msg='Patta';pgDraw();return}ngNext(x)},
cpu(x,seat){const b=x.board,empty=b.map((v,i)=>v<0?i:-1).filter(i=>i>=0);
const score=(i,p)=>{b[i]=p;let best=0;const r=Math.floor(i/13),c=i%13;
for(const[dr,dc]of[[0,1],[1,0],[1,1],[1,-1]]){let n=1,open=0;
for(const s of[1,-1]){let rr=r+dr*s,cc=c+dc*s;while(rr>=0&&rr<13&&cc>=0&&cc<13&&b[rr*13+cc]===p){n++;rr+=dr*s;cc+=dc*s}
if(rr>=0&&rr<13&&cc>=0&&cc<13&&b[rr*13+cc]<0)open++}
best=Math.max(best,n*10+open)}b[i]=-1;return best};
let bi=empty[0],bs=-1;for(const i of empty){const s=score(i,seat)*1.1+score(i,1-seat);
if(s>bs){bs=s;bi=i}}ngAct(seat,'cell',bi)},
draw(x){return `<div class="ngboard" style="grid-template-columns:repeat(13,1fr)">${x.board.map((v,i)=>
`<button class="ngcell ${v===0?'p0':v===1?'p1':''} ${i===x.last?'last':''}" data-action="ngAct" data-a="cell" data-i="${i}" aria-label="casella ${i+1}">${v<0?'':'●'}</button>`).join('')}</div>
<p class="hint">Tu sei ${'●'} azzurro · allinea 5 pedine</p>`}};
function ngGomWin(b,i,p){const r=Math.floor(i/13),c=i%13;
return[[0,1],[1,0],[1,1],[1,-1]].some(([dr,dc])=>{let n=1;
for(const s of[1,-1]){let rr=r+dr*s,cc=c+dc*s;while(rr>=0&&rr<13&&cc>=0&&cc<13&&b[rr*13+cc]===p){n++;rr+=dr*s;cc+=dc*s}}
return n>=5})}
/* ================= MANCALA ================= */
NG.mancala={min:2,max:2,
init(x){x.pits=[4,4,4,4,4,4,0,4,4,4,4,4,4,0];x.turn=0;x.rot7=['pits'];x.secret=[];
pg.msg='Mancala: semina le pietre dalla tua buca; ultima nel magazzino = rigiochi.'},
act(x,seat,a,i){if(pg.turn!==seat||a!=='pit')return;const base=seat*7;
if(i<0||i>5||!x.pits[base+i])return;let stones=x.pits[base+i];x.pits[base+i]=0;let pos=base+i;
while(stones){pos=(pos+1)%14;if(pos===(1-seat)*7+6)continue;x.pits[pos]++;stones--}
const own=pos>=base&&pos<base+6,opp=12-pos;
if(own&&x.pits[pos]===1&&x.pits[opp]>0){x.pits[base+6]+=x.pits[opp]+1;x.pits[opp]=0;x.pits[pos]=0;
pg.msg='💥 Cattura di '+pgName(seat)+'!'}
const sideEmpty=s=>x.pits.slice(s*7,s*7+6).every(v=>!v);
if(sideEmpty(0)||sideEmpty(1)){[0,1].forEach(s=>{for(let k=0;k<6;k++){x.pits[s*7+6]+=x.pits[s*7+k];x.pits[s*7+k]=0}});
const pts=[x.pits[6],x.pits[13]],w=pts[0]===pts[1]?-1:(pts[0]>pts[1]?0:1);
return ngHandWin(w,pts,'🏁 Magazzini '+pts[0]+' a '+pts[1]+(w>=0?' · vince '+pgName(w):' · pari'))}
if(pos===base+6){pg.msg='🔁 Ultima pietra nel magazzino: '+pgName(seat)+' rigioca';return}
ngNext(x)},
cpu(x,seat){const base=seat*7,opts=[0,1,2,3,4,5].filter(i=>x.pits[base+i]);
let bi=opts[0],bs=-1;for(const i of opts){const copy=x.pits.slice();let st=copy[base+i];copy[base+i]=0;let pos=base+i;
while(st){pos=(pos+1)%14;if(pos===(1-seat)*7+6)continue;copy[pos]++;st--}
const s=copy[base+6]+(pos===base+6?3:0);if(s>bs){bs=s;bi=i}}
ngAct(seat,'pit',bi)},
draw(x){const pit=(i,mine)=>`<button class="ngpit" ${mine?`data-action="ngAct" data-a="pit" data-i="${i}"`:''} aria-label="buca ${x.pits[i]} pietre">${'🪨'.repeat(Math.min(x.pits[i],6))}<b>${x.pits[i]}</b></button>`;
return `<div class="ngmancala"><div class="ngstore">${esc(pgName(1))}<b>${x.pits[13]}</b></div>
<div class="ngpits">${[12,11,10,9,8,7].map(i=>pit(i,false)).join('')}
${[0,1,2,3,4,5].map(i=>pit(i,pg.turn===0&&!pg.over)).join('')}</div>
<div class="ngstore">${esc(pgName(0))}<b>${x.pits[6]}</b></div></div>
<p class="hint">Tocca una tua buca (riga sotto) per seminare in senso antiorario.</p>`}};
/* ================= IMPICCATO ================= */
const NG_WORDS=['NAPOLI','CALCIO','PIZZA','MARE','SOLE','LUNA','STELLA','FIUME','MONTE','BOSCO','GIARDINO','BICICLETTA','CHITARRA','FARFALLA','ARCobaleno'.toUpperCase(),'COMPUTER','TELEFONO','AEROPLANO','TRENINO','CASTELLO','DRAGO','TESORO','AVVENTURA','AMICIZIA','FAMIGLIA','SCUOLA','LIBRO','MUSICA','DANZA','CUCINA'];
NG.impiccato={min:2,max:4,
init(x,n){x.word=NG_WORDS[Math.floor(Math.random()*NG_WORDS.length)];
x.guessed=[];x.errors=0;x.pts=Array(n).fill(0);x.turn=0;x.rot=['pts'];x.secret=['word'];
pg.msg='Impiccato: indovina le lettere, 6 errori e siete impiccati!'},
act(x,seat,a,i,v){if(pg.turn!==seat||a!=='letter')return;const L=String(v||'').toUpperCase();
if(!/^[A-Z]$/.test(L)||x.guessed.includes(L))return;x.guessed.push(L);
const hits=x.word.split('').filter(c=>c===L).length;
if(hits){x.pts[seat]+=hits*10;pg.msg='✅ '+pgName(seat)+': '+L+' c’è ×'+hits+' (+'+hits*10+')';
if(x.word.split('').every(c=>x.guessed.includes(c))){
x.pts[seat]+=30;const w=x.pts.indexOf(Math.max(...x.pts));
return ngHandWin(w,x.pts,'🎉 Parola indovinata: '+x.word+' · vince '+pgName(w))}return}
x.errors++;pg.msg='❌ '+pgName(seat)+': niente '+L+' ('+x.errors+'/6)';
if(x.errors>=6){const w=x.pts.indexOf(Math.max(...x.pts));
return ngHandWin(w,x.pts,'💀 Impiccati! Era '+x.word+' · vince '+pgName(w))}
ngNext(x)},
cpu(x,seat){const freq='EAIONLRTSCMPDUVGHFBZQ'.split('');
const L=freq.find(c=>!x.guessed.includes(c))||'A';ngAct(seat,'letter',0,L)},
draw(x){const shown=x.word?x.word.split('').map(c=>x.guessed.includes(c)?c:'_').join(' '):
x.masked||'';
const gallows=['🙂','😐','😟','😖','😱','💀','☠️'][Math.min(x.errors,6)];
return `<div class="ngmid"><div class="ngword">${esc(shown)}</div><div class="nginfo">${gallows} Errori ${x.errors}/6 · Punti ${x.pts.join(' · ')}</div></div>
<div class="ngletters">${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(L=>
`<button class="mini" data-action="ngAct" data-a="letter" data-v="${L}" ${x.guessed.includes(L)||pg.turn!==0?'disabled':''}>${L}</button>`).join('')}</div>`}};
/* ================= QUIZ ================= */
const NG_QUIZ=[['Qual è la capitale d’Italia?',['Roma','Milano','Napoli','Torino'],0],
['Quanti giocatori in campo per squadra nel calcio?',['9','10','11','12'],2],
['Che colore si ottiene mescolando blu e giallo?',['Viola','Verde','Arancione','Rosa'],1],
['Quanto fa 7 × 8?',['54','56','63','48'],1],
['Quale pianeta è il più vicino al Sole?',['Venere','Marte','Mercurio','Terra'],2],
['In che anno l’uomo è sbarcato sulla Luna?',['1959','1969','1979','1989'],1],
['Qual è l’animale più grande del mondo?',['Elefante','Balena azzurra','Giraffa','Squalo bianco'],1],
['Quante corde ha una chitarra classica?',['4','5','6','7'],2],
['Quale fiume passa per Roma?',['Po','Arno','Tevere','Adige'],2],
['Che gas respiriamo per vivere?',['Azoto','Ossigeno','Elio','Idrogeno'],1],
['Quanti minuti in 2 ore e mezza?',['120','140','150','180'],2],
['Quale strumento misura la temperatura?',['Barometro','Termometro','Altimetro','Cronometro'],1],
['Di che colore è la maglia del Napoli?',['Rosso','Azzurro','Verde','Giallo'],1],
['Qual è il contrario di “veloce”?',['Lento','Forte','Alto','Chiaro'],0],
['Quanti lati ha un esagono?',['5','6','7','8'],1],
['Quale frutto tiene lontano il medico, secondo il detto?',['Pera','Mela','Banana','Uva'],1],
['In quale continente si trova il Sahara?',['Asia','Africa','America','Oceania'],1],
['Quanto fa 100 ÷ 4 + 5?',['20','25','30','45'],2],
['Quale animale fa “muu”?',['Pecora','Mucca','Cavallo','Maiale'],1],
['Che forma ha la Terra, quasi?',['Piatta','Sfera','Cubo','Piramide'],1],
['Quanti giorni ha febbraio in un anno bisestile?',['28','29','30','31'],1],
['Quale colore è in mezzo all’arcobaleno?',['Rosso','Verde','Viola','Blu'],1],
['Chi ha dipinto la Gioconda?',['Michelangelo','Raffaello','Leonardo da Vinci','Caravaggio'],2],
['Quante zampe ha un ragno?',['6','8','10','4'],1]];
NG.quiz={min:2,max:4,
init(x,n){x.qs=skShuffle(NG_QUIZ.slice()).slice(0,10);x.qi=0;x.pts=Array(n).fill(0);
x.turn=0;x.rot=['pts'];x.secret=['qs','ans'];ngQuizSet(x);
pg.msg='Quiz: 10 domande a turno, 10 punti a risposta giusta.'},
act(x,seat,a,i){if(pg.turn!==seat||a!=='ans')return;
if(i===x.ans){x.pts[seat]+=10;pg.msg='✅ '+pgName(seat)+' giusto! (+10)'}
else pg.msg='❌ '+pgName(seat)+' sbagliato: era “'+x.opts[x.ans]+'”';
x.qi++;if(x.qi>=x.qs.length){const w=x.pts.indexOf(Math.max(...x.pts));
return ngHandWin(w,x.pts,'🏆 Quiz finito '+x.pts.join(' a ')+' · vince '+pgName(w))}
ngQuizSet(x);ngNext(x)},
cpu(x,seat){const right=Math.random()<(pg.mode==='hard'?.8:.55);
ngAct(seat,'ans',right?x.ans:(x.ans+1+Math.floor(Math.random()*3))%4)},
draw(x){return `<div class="ngmid"><div class="nginfo">Domanda ${x.qi+1}/10 · Punti ${x.pts.join(' · ')}</div></div>
<div class="ngquestion">${esc(x.q||'')}</div>
<div class="ngopts">${(x.opts||[]).map((o,i)=>ngBtn('ans',esc(o),i,undefined,pg.turn===0?'go':'')).join('')}</div>
<p class="hint">${pg.turn===0?'Tocca la risposta giusta':'Risponde '+esc(pgName(pg.turn))}</p>`}};
function ngQuizSet(x){const cur=x.qs[x.qi];if(!cur)return;
const order=skShuffle([0,1,2,3]);x.q=cur[0];x.opts=order.map(i=>cur[1][i]);x.ans=order.indexOf(cur[2])}
/* ================= ANAGRAMMI ================= */
const NG_ANAG=[['MARE',['MARE','AMER','ARME','REMA']],['SOLE',['SOLE','LOSE','SELO']],
['CASA',['CASA','ACSA']],['LIBRO',['LIBRO','BOLRI']],['PIZZA',['PIZZA']],
['NOTTE',['NOTTE','TENTO','NETTO']],['FIORE',['FIORE','FERIO']],
['TRENO',['TRENO','TORNE','NOTRE']],['AMICO',['AMICO','COMIA']],
['GATTO',['GATTO','GOTTA']],['LUNA',['LUNA','NULA']],['VENTO',['VENTO','NOVET']]];
NG.anagrammi={min:2,max:4,
init(x,n){x.rounds=skShuffle(NG_ANAG.slice()).slice(0,5);x.ri=0;x.pts=Array(n).fill(0);
x.tried=Array(n).fill(false);x.found=[];x.turn=0;x.rot=['pts','tried'];x.secret=['rounds'];
ngAnagSet(x);pg.msg='Anagrammi: forma una parola con le lettere. 5 giri, punti = lunghezza.'},
act(x,seat,a,i,v){if(pg.turn!==seat||a!=='word')return;
const w=String(v||'').toUpperCase().replace(/[^A-Z]/g,'');x.tried[seat]=true;
const letters=x.letters.split(''),ok=w.length>=3&&w.split('').every(c=>{
const k=letters.indexOf(c);if(k<0)return false;letters.splice(k,1);return true});
if(ok&&!x.found.includes(w)){x.found.push(w);x.pts[seat]+=w.length*5;
pg.msg='✅ '+pgName(seat)+': '+w+' (+'+w.length*5+')'}
else pg.msg='❌ '+pgName(seat)+': “'+w+'” non vale';
if(x.tried.every(Boolean)){x.ri++;
if(x.ri>=x.rounds.length){const w2=x.pts.indexOf(Math.max(...x.pts));
return ngHandWin(w2,x.pts,'🏆 Anagrammi finiti '+x.pts.join(' a ')+' · vince '+pgName(w2))}
x.tried=Array(x.n).fill(false);x.found=[];ngAnagSet(x);
pg.msg+=' · Nuove lettere!'}
ngNext(x);while(x.tried[x.turn]&&!pg.over)ngNext(x)},
cpu(x,seat){const valid=x.rounds[x.ri][1].filter(w=>!x.found.includes(w));
ngAct(seat,'word',0,Math.random()<.75&&valid.length?valid[0]:'XYZ')},
draw(x){return `<div class="ngmid"><div class="ngword">${esc((x.letters||'').split('').join(' '))}</div>
<div class="nginfo">Giro ${x.ri+1}/5 · Punti ${x.pts.join(' · ')}${x.found.length?' · Trovate: '+esc(x.found.join(', ')):''}</div></div>
${pg.turn===0&&!pg.over?`<div class="ngbtns"><input id="ngWord" class="search" maxlength="12" placeholder="La tua parola" autocomplete="off" style="max-width:220px">
<button class="mini go" data-action="ngWord">Invia</button></div>`:`<p class="hint">Tocca a ${esc(pgName(pg.turn))}</p>`}`}};
function ngAnagSet(x){const cur=x.rounds[x.ri];x.letters=skShuffle(cur[0].split('')).join('')}
/* ================= ROULETTE / CRAPS / SLOT (fiches) ================= */
function ngChipsInit(x,n,start){const m=state.match;
for(let i=0;i<n;i++)if(!m.score[i]||m.score[i]<=0)m.score[i]=start;
x.bets=Array(n).fill(0);x.ready=Array(n).fill(false);x.rot=['bets','ready'];x.secret=[]}
NG.roulette={min:2,max:6,
init(x,n){ngChipsInit(x,n,1000);x.choice=Array(n).fill('red');x.rot.push('choice');
x.phase='bet';x.turn=0;x.result=-1;pg.msg='Roulette: scegli puntata e tipo, poi Pronto. Rosso/nero pari-dispari paga 1:1, dozzina 2:1, numero secco 35:1.'},
simul(x){if(x.phase!=='bet')return;let ch=false;
for(let i=0;i<x.n;i++)if(ngCpuSeat(i)&&!x.ready[i]){x.bets[i]=[25,50,50,100][Math.floor(Math.random()*4)];
x.choice[i]=['red','black','even','odd','dozen'][Math.floor(Math.random()*5)];x.ready[i]=true;ch=true}
if(ch)ngRouletteMaybe(x)},
act(x,seat,a,i,v){if(a==='next'&&x.phase==='end'){x.phase='bet';x.ready=Array(x.n).fill(false);x.result=-1;
pg.msg='Nuovo giro: puntate!';pgDraw();ngCpuSchedule();return}
if(x.phase!=='bet'||x.ready[seat])return;
if(a==='chip'){x.bets[seat]=Math.min(+v||50,state.match.score[seat])}
else if(a==='choice'){x.choice[seat]=String(v)}
else if(a==='ready'){if(!x.bets[seat])x.bets[seat]=50;x.ready[seat]=true;ngRouletteMaybe(x)}
pgDraw()},
cpu(x,seat){ngAct(seat,'ready')},
draw(x){const reds=[1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
const col=x.result===0?'🟢':reds.includes(x.result)?'🔴':'⚫';
return `<div class="ngmid"><div class="ngbig">${x.result>=0?col+' '+x.result:'🎡'}</div>
<div class="nginfo">${x.bets.map((b,i)=>esc(pgName(i))+': '+(x.ready[i]?'✅':'⏳')+' €'+b+' '+esc(x.choice[i])).join(' · ')}</div></div>
${x.phase==='bet'&&!x.ready[0]?`<div class="ngbtns">${[10,25,50,100].map(v=>ngBtn('chip','€'+v,0,v,x.bets[0]===v?'go':'')).join('')}</div>
<div class="ngbtns">${[['red','🔴 Rosso'],['black','⚫ Nero'],['even','Pari'],['odd','Dispari'],['dozen','1ª dozzina'],['7','Numero 7']].map(([v,l])=>ngBtn('choice',l,0,v,x.choice[0]===v?'go':'')).join('')}
${ngBtn('ready','✅ Pronto',undefined,undefined,'go')}</div>`:''}
${x.phase==='end'?`<div class="ngbtns">${ngBtn('next','🔁 Nuovo giro',undefined,undefined,'go')}</div>`:''}`}};
function ngRouletteMaybe(x){if(!x.ready.every(Boolean))return;
const reds=[1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
x.result=Math.floor(Math.random()*37);x.phase='end';
for(let i=0;i<x.n;i++){const c=x.choice[i],b=x.bets[i];let mult=-1;
if(c==='red'&&reds.includes(x.result))mult=1;else if(c==='black'&&x.result&&!reds.includes(x.result))mult=1;
else if(c==='even'&&x.result&&x.result%2===0)mult=1;else if(c==='odd'&&x.result%2===1)mult=1;
else if(c==='dozen'&&x.result>=1&&x.result<=12)mult=2;else if(c==='7'&&x.result===7)mult=35;
state.match.score[i]+=mult*b}
pg.msg='🎡 Esce '+(x.result===0?'0 verde':x.result);
const w=state.match.score.findIndex(s=>s>=2000);
if(w>=0)return ngFinish(w,'🏆 '+pgName(w)+' arriva a €'+state.match.score[w]+' e vince!');
const solvent=state.match.score.map((s,i)=>s>0?i:-1).filter(i=>i>=0);
if(solvent.length===1)return ngFinish(solvent[0],'🏆 '+pgName(solvent[0])+' resta l’unico con fiches e vince!');
save();render();pgDraw()}
NG.craps={min:2,max:6,
init(x,n){ngChipsInit(x,n,1000);x.phase='bet';x.shooter=0;x.point=0;x.dice=[0,0];x.turn=0;
x.vals=['shooter'];pg.msg='Craps semplificato: tutti puntano sulla Pass Line, il tiratore lancia. 7/11 vince subito, 2/3/12 perde; altrimenti fai il punto prima del 7.'},
simul(x){if(x.phase!=='bet')return;let ch=false;
for(let i=0;i<x.n;i++)if(ngCpuSeat(i)&&!x.ready[i]){x.bets[i]=[25,50,50,100][Math.floor(Math.random()*4)];x.ready[i]=true;ch=true}
if(ch)pgDraw()},
act(x,seat,a,i,v){if(a==='next'&&x.phase==='end'){x.phase='bet';x.ready=Array(x.n).fill(false);
x.point=0;x.shooter=(x.shooter+1)%x.n;x.turn=x.shooter;pg.msg='Nuovo giro: puntate! Tira '+pgName(x.shooter);
pgDraw();ngCpuSchedule();return}
if(x.phase==='bet'&&a==='roll'&&seat===x.shooter&&x.ready.every(Boolean)){x.phase='roll'}
else if(x.phase==='bet'){if(x.ready[seat])return;
if(a==='chip')x.bets[seat]=Math.min(+v||50,state.match.score[seat]);
else if(a==='ready'){if(!x.bets[seat])x.bets[seat]=50;x.ready[seat]=true}
pgDraw();return}
if(a!=='roll'||seat!==x.shooter)return;
x.dice=[1+Math.floor(Math.random()*6),1+Math.floor(Math.random()*6)];
const sum=x.dice[0]+x.dice[1];SFX.dice&&SFX.dice();
let win=null;
if(!x.point){if(sum===7||sum===11)win=true;else if([2,3,12].includes(sum))win=false;
else{x.point=sum;pg.msg='🎲 Punto: '+sum+' — rifallo prima del 7!'}}
else{if(sum===x.point)win=true;else if(sum===7)win=false;
else pg.msg='🎲 '+sum+'… punto ancora '+x.point}
if(win!==null){x.phase='end';
for(let i=0;i<x.n;i++)state.match.score[i]+=(win?1:-1)*x.bets[i];
pg.msg=(win?'🎉 Pass Line vince! ':'💥 Craps! ')+'Dadi '+x.dice.join('+')+'='+sum;
const w=state.match.score.findIndex(s=>s>=2000);
if(w>=0)return ngFinish(w,'🏆 '+pgName(w)+' vince la partita!');
const solvent=state.match.score.map((s,i)=>s>0?i:-1).filter(i=>i>=0);
if(solvent.length===1)return ngFinish(solvent[0],'🏆 '+pgName(solvent[0])+' resta l’unico con fiches e vince!');
save();render()}
pgDraw()},
cpu(x,seat){if(x.phase==='bet')return ngAct(seat,'ready');
if(seat===x.shooter)ngAct(seat,'roll')},
draw(x){return `<div class="ngmid"><div class="ngbig">${x.dice[0]?'🎲 '+x.dice.join(' + '):'🎲'}</div>
<div class="nginfo">Tiratore: <b>${esc(pgName(x.shooter))}</b>${x.point?' · Punto <b>'+x.point+'</b>':''}<br>
${x.bets.map((b,i)=>esc(pgName(i))+': '+(x.ready[i]?'✅':'⏳')+' €'+b).join(' · ')}</div></div>
${x.phase==='bet'&&!x.ready[0]?`<div class="ngbtns">${[10,25,50,100].map(v=>ngBtn('chip','€'+v,0,v,x.bets[0]===v?'go':'')).join('')}${ngBtn('ready','✅ Pronto',undefined,undefined,'go')}</div>`:''}
${x.phase!=='bet'&&x.phase!=='end'&&x.shooter===0?`<div class="ngbtns">${ngBtn('roll','🎲 Lancia i dadi',undefined,undefined,'go')}</div>`:''}
${x.phase==='bet'&&x.ready.every(Boolean)&&x.shooter===0?`<div class="ngbtns">${ngBtn('roll','🎲 Lancia i dadi',undefined,undefined,'go')}</div>`:''}
${x.phase==='end'?`<div class="ngbtns">${ngBtn('next','🔁 Nuovo giro',undefined,undefined,'go')}</div>`:''}`}};
NG.slot={min:2,max:4,
init(x,n){ngChipsInit(x,n,500);x.reels=['🍒','🍋','🔔'];x.spins=Array(n).fill(0);
x.rot.push('spins');x.turn=0;pg.msg='Slot: 10 giri a testa, €25 a giro. Tre uguali pagano grosso, due ciliegie pagano piccolo.'},
act(x,seat,a){if(pg.turn!==seat||a!=='spin')return;
const syms=['🍒','🍋','🔔','⭐','💎','7️⃣'];
x.reels=[0,1,2].map(()=>syms[Math.floor(Math.random()*syms.length)]);
state.match.score[seat]-=25;x.spins[seat]++;
const[r1,r2,r3]=x.reels;let win=0;
if(r1===r2&&r2===r3)win={'🍒':100,'🍋':150,'🔔':250,'⭐':400,'💎':750,'7️⃣':1000}[r1];
else if([r1,r2,r3].filter(s=>s==='🍒').length===2)win=50;
state.match.score[seat]+=win;
pg.msg=x.reels.join(' ')+(win?' · 🎉 +€'+win:' · niente');
if(x.spins.every(s=>s>=10)){const w=state.match.score.indexOf(Math.max(...state.match.score));
return ngFinish(w,'🏆 Slot finita: vince '+pgName(w)+' con €'+state.match.score[w])}
save();render();ngNext(x)},
cpu(x,seat){ngAct(seat,'spin')},
draw(x){return `<div class="ngmid"><div class="ngbig">${x.reels.join(' ')}</div>
<div class="nginfo">${x.spins.map((s,i)=>esc(pgName(i))+': '+s+'/10 giri').join(' · ')}</div></div>
${pg.turn===0&&!pg.over?`<div class="ngbtns">${ngBtn('spin','🎰 Gira (€25)',undefined,undefined,'go')}</div>`:''}
<p class="hint">Tre 7️⃣ = €1000 · tre 💎 = €750 · due 🍒 = €50</p>`}};
/* ================= FARKLE ================= */
function ngFarkleScore(dice){const counts={};dice.forEach(d=>counts[d]=(counts[d]||0)+1);
let score=0;const used=[];
if(dice.length===6&&Object.keys(counts).length===6)return{score:1500,used:dice.slice()};
for(const d of[1,2,3,4,5,6]){const c=counts[d]||0;
if(c>=3){score+=(d===1?1000:d*100)*(c===3?1:c===4?2:c===5?4:8);for(let i=0;i<c;i++)used.push(d)}
else if(d===1){score+=c*100;for(let i=0;i<c;i++)used.push(1)}
else if(d===5){score+=c*50;for(let i=0;i<c;i++)used.push(5)}}
return{score,used}}
NG.farkle={min:2,max:6,
init(x,n){x.dice=[1,2,3,4,5,6];x.held=[];x.turnScore=0;x.pts=Array(n).fill(0);
x.phase='roll';x.turn=0;x.rot=['pts'];x.secret=[];
pg.msg='Farkle: lancia, tieni i dadi che fanno punti, rilancia o incassa. Se non esce niente punti, perdi il turno! Primo a 1000.'},
act(x,seat,a,i,v){if(pg.turn!==seat)return;
if(a==='roll'&&x.phase==='roll'){const n=6-x.held.length;
x.dice=Array.from({length:n},()=>1+Math.floor(Math.random()*6));SFX.dice&&SFX.dice();
const sc=ngFarkleScore(x.dice);
if(!sc.score){x.turnScore=0;x.held=[];x.phase='roll';
pg.msg='💥 Farkle! '+pgName(seat)+' perde i punti del turno';return ngNext(x)}
x.phase='pick';pg.msg='🎲 '+pgName(seat)+': seleziona i dadi da tenere';return}
if(a==='keep'&&x.phase==='pick'){const ids=String(v||'').split(',').map(Number)
.filter(k=>x.dice[k]!==undefined);
const picked=ids.map(k=>x.dice[k]),sc=ngFarkleScore(picked);
if(!picked.length||!sc.score||sc.used.length!==picked.length){
if(seat===0)toast('Seleziona solo dadi che fanno punti (1, 5, tris+)');return}
x.turnScore+=sc.score;x.held=x.held.concat(picked);
if(x.held.length===6)x.held=[];
x.phase='roll';pg.msg='🎲 '+pgName(seat)+' tiene +'+sc.score+' (turno '+x.turnScore+'): rilancia o incassa';return}
if(a==='bank'&&x.phase==='roll'&&x.turnScore>0){x.pts[seat]+=x.turnScore;
pg.msg='🏦 '+pgName(seat)+' incassa '+x.turnScore+' (totale '+x.pts[seat]+')';
x.turnScore=0;x.held=[];
if(x.pts[seat]>=1000)return ngHandWin(seat,x.pts,'🏆 '+pgName(seat)+' vince a Farkle con '+x.pts[seat]+'!');
return ngNext(x)}},
cpu(x,seat){if(x.phase==='roll'){
if(x.turnScore>=300||(x.turnScore>0&&6-x.held.length<=2))return ngAct(seat,'bank');
return ngAct(seat,'roll')}
const sc=ngFarkleScore(x.dice),ids=[];const need=sc.used.slice();
x.dice.forEach((d,i)=>{const k=need.indexOf(d);if(k>=0){ids.push(i);need.splice(k,1)}});
ngAct(seat,'keep',0,ids.join(','))},
draw(x){const die=d=>'⚀⚁⚂⚃⚄⚅'[d-1];
return `<div class="ngmid"><div class="nginfo">Turno: <b>${x.turnScore}</b> · Totali ${x.pts.join(' · ')}<br>
Tenuti: ${x.held.map(die).join(' ')||'—'}</div>
<div class="ngdice">${x.dice.map((d,i)=>`<button class="ngdie ${NGSEL.includes(i)?'sel':''}" data-action="ngSel" data-i="${i}" aria-label="dado ${d}">${die(d)}</button>`).join('')}</div>
${pg.turn===0&&!pg.over?`<div class="ngbtns">
${x.phase==='roll'?ngBtn('roll','🎲 Lancia',undefined,undefined,'go'):ngBtn('keep','✋ Tieni selezionati',0,NGSEL.join(','),'go')}
${x.phase==='roll'&&x.turnScore>0?ngBtn('bank','🏦 Incassa '+x.turnScore):''}</div>`:''}</div>
<p class="hint">1=100, 5=50, tris=100×faccia (tre 1=1000), scala=1500.</p>`}};
/* ================= DADI BUGIARDI ================= */
NG.bugiardi={min:2,max:4,
init(x,n){x.dice=Array.from({length:n},()=>Array.from({length:5},()=>1+Math.floor(Math.random()*6)));
x.counts=Array(n).fill(5);x.bid=null;x.turn=0;x.rot=['counts'];x.secret=[];
pg.msg='Dadi bugiardi: rilancia la dichiarazione (quantità o faccia) o dubita. Gli 1 sono jolly. Chi sbaglia perde un dado.'},
act(x,seat,a){if(pg.turn!==seat||!x.counts[seat])return;
const alive=x.counts.filter(c=>c>0).length,total=x.counts.reduce((p,c)=>p+c,0);
if(a==='bidq'||a==='bidf'){const cur=x.bid||{q:0,f:1};
const bid=a==='bidq'?{q:cur.q+1,f:cur.f}:{q:Math.max(1,cur.q),f:cur.f+1};
if(bid.f>6||bid.q>total){if(seat===0)toast('Dichiarazione impossibile');return}
x.bid={q:bid.q,f:bid.f,by:seat};
pg.msg='🎲 '+pgName(seat)+' dichiara: almeno '+bid.q+' × '+bid.f;return ngNext(x)}
if(a!=='doubt'||!x.bid)return;
const actual=x.dice.flat().filter(d=>d===x.bid.f||d===1).length;
const liar=actual<x.bid.q,loser=liar?x.bid.by:seat;
x.counts[loser]--;x.out=x.counts.map(c=>c<=0);pg.msg=(liar?'🤥 Bugia! ':'✅ Vero! ')+'Ce n’erano '+actual+
' · '+pgName(loser)+' perde un dado';
x.dice=x.counts.map(c=>Array.from({length:c},()=>1+Math.floor(Math.random()*6)));
x.bid=null;
const left=x.counts.map((c,i)=>c>0?i:-1).filter(i=>i>=0);
if(left.length===1)return ngHandWin(left[0],x.counts.map(c=>c*10),'🏆 '+pgName(left[0])+' resta in piedi a Dadi bugiardi!');
x.turn=loser;pg.turn=loser;if(!x.counts[x.turn])ngNext(x)},
cpu(x,seat){if(!x.bid)return ngAct(seat,'bidq');
const total=x.counts.reduce((p,c)=>p+c,0),expected=total/3;
if(x.bid.q>expected+1.5||(x.bid.f===6&&x.bid.q>expected))return ngAct(seat,'doubt');
ngAct(seat,x.bid.f<6&&Math.random()<.5?'bidf':'bidq')},
draw(x){const die=d=>'⚀⚁⚂⚃⚄⚅'[d-1];
return `${ngOppHTML(x,i=>' · 🎲 '+x.counts[i]+' dadi')}
<div class="ngmid"><div class="nginfo">${x.bid?'Dichiarazione: almeno <b>'+x.bid.q+' × '+x.bid.f+'</b> di '+esc(pgName(x.bid.by)):'Nessuna dichiarazione: apri tu'}
<br>I tuoi dadi: <span class="ngbig2">${(x.dice[0]||[]).map(die).join(' ')}</span></div>
${pg.turn===0&&!pg.over?`<div class="ngbtns">${ngBtn('bidq','⬆ Quantità +1',undefined,undefined,'go')}
${ngBtn('bidf','⬆ Faccia +1')}${x.bid?ngBtn('doubt','🤥 Dubito!'):''}</div>`:''}</div>
<p class="hint">Gli 1 contano come jolly per qualsiasi faccia.</p>`}};
Object.assign(RULES,{
gomoku:[['🎯','Scopo','Allinea 5 pedine in fila su griglia 13×13.'],['🎮','Come si gioca','A turno occupa una casella libera.']],
mancala:[['🎯','Scopo','Più pietre nel tuo magazzino a fine partita.'],['🪨','Semina','Prendi le pietre di una tua buca e distribuiscile una a una in senso antiorario, saltando il magazzino avversario.'],['🔁','Extra','Ultima pietra nel magazzino = rigiochi. Ultima in buca tua vuota = catturi quella di fronte.']],
impiccato:[['🎯','Scopo','Indovinare la parola prima di 6 errori.'],['🔤','Punti','10 punti per ogni lettera trovata, +30 a chi completa. Lettera giusta = rigiochi.']],
quiz:[['🎯','Scopo','Più risposte giuste su 10 domande a turno.'],['🧠','Punti','10 punti a risposta corretta.']],
anagrammi:[['🎯','Scopo','Formare parole con le lettere date, 5 giri.'],['🔤','Punti','5 punti per lettera della parola trovata.']],
roulette:[['🎯','Scopo','Arrivare a €2000.'],['🎡','Pagamenti','Rosso/nero e pari/dispari 1:1, dozzina 2:1, numero secco 35:1. Lo 0 verde fa perdere tutto.']],
craps:[['🎯','Scopo','Arrivare a €2000 con la Pass Line.'],['🎲','Come si gioca','Primo lancio: 7/11 vince, 2/3/12 perde, altrimenti diventa il punto da rifare prima del 7.']],
slot:[['🎯','Scopo','Più fiches dopo 10 giri a testa (€25 a giro).'],['🎰','Pagamenti','Tre uguali da €100 a €1000, due ciliegie €50.']],
farkle:[['🎯','Scopo','Primo a 1000 punti incassati.'],['🎲','Punti','1=100, 5=50, tris=100×faccia, scala=1500.'],['💥','Farkle','Lancio senza punti = perdi i punti del turno.']],
bugiardi:[['🎯','Scopo','Restare l’ultimo con dadi.'],['🎲','Come si gioca','Dichiara quanti dadi di una faccia ci sono in totale (1=jolly), rilancia o dubita: chi sbaglia perde un dado.']]});
ngRegister();
