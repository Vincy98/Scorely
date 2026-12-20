// Simulazioni CPU complete dei nuovi giochi (giochi.js): node tests/ng-harness.mjs
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../giochi.js',import.meta.url),'utf8');
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'✓ ':'✗ ')+n)};
const ctx={};
const fn=new Function('ctx',`
let pg={game:'',turn:0,over:false,msg:'',mode:'hard',win:undefined};
let state={match:{names:['A','B','C','D'],score:[0,0,0,0],goal:0,winner:null}};
let N2={on:false,seats:2,cpu:[],kick(){},kickPhases(){},autoMove(){}};
let N2_VIEW={},N2_SHADOW={},N2_SEND={},RULES={};
const window=globalThis;
const skShuffle=d=>{for(let i=d.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[d[i],d[j]]=[d[j],d[i]]}return d};
const esc=s=>String(s),toast=()=>{},confetti=()=>{},save=()=>{},render=()=>{},logMatch=()=>{};
const pgName=i=>state.match.names[i],pgDraw=()=>{},pgST=(f)=>0,pgFrame=h=>h;
const cardSVG=(r,s)=>'<svg>'+r+s+'</svg>',cardBack=()=>'<svg>back</svg>';
const SFX={slide(){},coin(){},dice(){}};
const addAll=a=>a.forEach((v,i)=>state.match.score[i]+=v);
${src}
ctx.NG=NG;ctx.pg=pg;ctx.state=state;ctx.ngInit=ngInit;ctx.ngView=ngView;ctx.ngShadow=ngShadow;
ctx.ngDeadwood=ngDeadwood;ctx.ngMeldOK=ngMeldOK;ctx.N2_VIEW=N2_VIEW;ctx.N2_SEND=N2_SEND;
ctx.setGame=(g,n)=>{pg.game=g;pg.over=false;pg.msg='';state.match.names=Array.from({length:n},(_,i)=>'P'+i);
state.match.score=Array(n).fill(g==='slot'?500:(g==='roulette'||g==='craps')?1000:0);
state.match.winner=null;ngInit()};
`);
fn(ctx);
const {NG,pg}=ctx;
ok('deadwood gin 0',ctx.ngDeadwood([{s:0,r:3},{s:1,r:3},{s:2,r:3},{s:0,r:5},{s:0,r:6},{s:0,r:7}])===0);
ok('meld scala asso alto',ctx.ngMeldOK([{s:1,r:12},{s:1,r:13},{s:1,r:1}]));
const GAMES=[['ginrummy',2],['presidente',4],['pesca',4],['asino',4],['uomonero',3],['burraco',2],
['gomoku',2],['mancala',2],['impiccato',3],['quiz',4],['anagrammi',3],['roulette',4],
['craps',4],['slot',3],['farkle',3],['bugiardi',4]];
for(const [g,n] of GAMES){
  let done=0;
  for(let trial=0;trial<8;trial++){
    ctx.setGame(g,n);let steps=0;
    while(!pg.over&&steps<6000){steps++;
      if(NG[g].simul){NG[g].simul(pg.ng);const x=pg.ng;
        if(x.phase==='bet'){for(let i=0;i<n;i++)if(!x.ready[i])NG[g].act(x,i,'ready',0,undefined);
          if(g==='craps'&&x.ready.every(Boolean))NG[g].act(x,x.shooter,'roll',0,undefined)}
        else if(x.phase==='end')NG[g].act(x,0,'next',0,undefined);
        else NG[g].cpu(x,x.shooter!==undefined?x.shooter:pg.turn);
        continue}
      NG[g].cpu(pg.ng,pg.turn);}
    if(pg.over)done++;
    else console.log('  non finito',g,'turno',pg.turn,'msg',pg.msg);
  }
  ok(g+' partite CPU complete '+done+'/8',done===8);
  ctx.setGame(g,n);const sh={};const priv=ctx.ngView(sh,1);
  const pub=JSON.stringify(sh.ng);
  ok(g+' vista ospite senza segreti',!sh.ng.hands&&!sh.ng.word&&sh.ng.ans===undefined&&
    (g!=='bugiardi'||!sh.ng.dice)&&priv.h.length===pg.ng.hands[1].length);
  ok(g+' online registrato',!!ctx.N2_VIEW[g]&&ctx.N2_SEND[g].ngAct===1);
  const R=j=>(1+j)%n;ctx.ngShadow(sh,priv,R,n,1);
  ok(g+' shadow mano propria',pg.ng.hands[0].length===priv.h.length);
}
console.log(`\n${pass} passati, ${fail} falliti`);process.exit(fail?1:0);
