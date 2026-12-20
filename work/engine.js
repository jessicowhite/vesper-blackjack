const ranks=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const ups=['2','3','4','5','6','7','8','9','10','A'];
const faces={H:'Hit',S:'Stand',D:'Double',P:'Split',FD:'Free double',FS:'Free split',R:'Surrender'};
const modes={free:'Infinite Free Bet',infinite:'Infinite Blackjack',classic:'Classic Blackjack'};
const val=r=>r==='A'?1:Math.min(10,ranks.indexOf(r)+1);
const weight=r=>val(r)===1||val(r)===10?-1:val(r)<7?1:0;
function score(cards){
  const raw=cards.reduce((a,r)=>a+val(r),0),soft=raw<=11&&cards.includes('A');
  return {raw,soft,total:raw+(soft?10:0)};
}
function preset(mode='free'){
  return {mode,decks:8,seats:1,me:0,h17:false,das:mode==='classic',late:false,peek:mode==='classic'?'both':'ace',
    charlie:mode!=='classic',push:mode==='free',lock:mode!=='classic',split:true};
}
// Replacement draws. Values are net units on the initial stake, with separate free-chip outcomes.
function strategy(rules,weights=null){
  const f=rules.mode==='free', cache=new Map(), dealers=new Map();
  const probs=weights||[0,1,1,1,1,1,1,1,1,1,4].map(v=>v/13);
  const next=(t,s,v)=>{let n=t+v;if(v===1&&n<=11)return [n+10,true];if(n>21&&s)return [n-10,false];return [n,s]};
  function dist(up){
    if(dealers.has(up))return dealers.get(up);
    const out=new Float64Array(25);
    const excluded=up===1&&rules.peek!=='none'?10:up===10&&rules.peek==='both'?1:0;
    const count=1-probs[excluded];
    function walk(t,s,p){
      if(t>17||t===17&&(!s||!rules.h17)){out[Math.min(t,23)]+=p;return}
      for(let i=1;i<=10;i++)if(probs[i])walk(...next(t,s,i),p*probs[i]);
    }
    for(let i=1;i<=10;i++)if(i!==excluded){
      const p=probs[i]/count;
      if(up+i===11&&(i===1||up===1))out[24]+=p;
      else walk(...next(up===1?11:up,up===1,i),p);
    }
    dealers.set(up,out);return out;
  }
  function solve(t,s,n,u,split=false,free=false,pair=0,only=false){
    if(t>21)return {a:'S',v:free?0:-1};
    if(rules.charlie&&n>=6)return {a:'S',v:1};
    const key=[t,+s,n,u,+split,+free,pair,+only].join('.');
    if(cache.has(key))return cache.get(key);
    const d=dist(u);
    let win=d[23]+(rules.push?0:d[22]),lose=d[24];
    for(let i=17;i<=21;i++){if(i<t)win+=d[i];if(i>t)lose+=d[i]}
    const best={a:'S',v:win-(free?0:lose),base:'S',values:{S:win-(free?0:lose)}};
    function offer(a,v){best.values[a]=v;if(v>best.v+1e-9){best.a=a;best.v=v}}
    if(!only&&t<21&&!(rules.lock&&!s&&t>=17)){
      const canD=n===2&&(!split||rules.das),fd=f&&canD&&!s&&t>=9&&t<=11;
      let hit=0,dbl=0;
      for(let i=1;i<=10;i++){
        const [z,b]=next(t,s,i),p=probs[i];
        if(!p)continue;
        hit+=p*solve(z,b,n+1,u,split,free).v;
        if(canD)dbl+=p*(solve(z,b,n+1,u,split,free,0,true).v+solve(z,b,n+1,u,split,fd,0,true).v);
      }
      offer('H',hit);best.base=best.a;
      if(canD)offer(fd?'FD':'D',dbl);
      if(n===2&&!split&&rules.late&&!(u===10&&rules.peek!=='both'||u===1&&rules.peek==='none'))offer('R',-.5);
    }
    if(pair&&!split&&rules.split&&n===2&&!only){
      let v=0;const fs=f&&pair!==10;
      for(let i=1;i<=10;i++){
        const [z,b]=next(pair===1?11:pair,pair===1,i),p=probs[i];
        if(!p)continue;
        v+=p*(solve(z,b,2,u,true,false,0,pair===1).v+solve(z,b,2,u,true,fs,0,pair===1).v);
      }
      offer(fs?'FS':'P',v);
    }
    cache.set(key,best);return best;
  }
  function play(t,s,n,u,split=false,free=false,pair=0){
    const a=solve(t,s,n,u,split,free,pair).a;
    // Close multi-deck basic-strategy decisions where replacement draws differ.
    if(rules.mode==='classic'&&!rules.charlie&&!rules.push&&n===2&&(!split||rules.das)&&s&&
      ((t===13&&u===5)||(t===15&&u===4)))return 'D';
    return a;
  }
  play.compare=solve;
  play.dealer=dist;
  return play;
}
// Hi-Lo alone gives (high - low) / unseen = true count / 52.
// Keep neutral ranks at their baseline share where possible. Within each
// group, spread probability equally over the ranks (four ten-value ranks).
function countMix(tc){
  const diff=Math.max(-1,Math.min(1,tc/52));
  const middle=Math.min(3/13,1-Math.abs(diff));
  const high=(1-middle+diff)/10,low=(1-middle-diff)/10;
  return [0,high,low,low,low,low,low,middle/3,middle/3,middle/3,4*high];
}
function compareHand(g,h){
  if(g.partial)return null;
  const {cfg,r}=g,seen=allCards(g),n=52*cfg.decks-seen.length;
  if(n<2)return null;
  const unseen=[0,...Array(9).fill(4*cfg.decks),16*cfg.decks];
  for(const rank of seen)unseen[val(rank)]--;
  const u=val(r.dealer[0]);
  if(u===1&&cfg.peek!=='none'&&unseen[10]===n||u===10&&cfg.peek==='both'&&unseen[1]===n)return null;
  const c=h.cards,{total,soft}=score(c);
  const pair=c.length===2&&!h.split&&cfg.split&&val(c[0])===val(c[1])?val(c[0]):0;
  const model=strategy(cfg,unseen.map(x=>x/n));
  const result=model.compare(total,soft,c.length,u,!!h.split,!!h.free,pair);
  const tc=metrics(g).tc;
  const estimate=strategy(cfg,countMix(tc));
  const tcAct=tc===0?strategy(cfg)(total,soft,c.length,u,!!h.split,!!h.free,pair):
    estimate.compare(total,soft,c.length,u,!!h.split,!!h.free,pair).a;
  let bust=0,make21=0;
  for(let i=1;i<=10;i++){
    const t=score([...c,i===1?'A':String(i)]).total;
    if(t>21)bust+=unseen[i];
    if(t===21)make21+=unseen[i]
  }
  const dealer=model.dealer(u);
  const dealerBust=dealer[23]+(cfg.push?0:dealer[22]);
  return {...result,tcAct,bust,make21,unseen,n,total,soft,dealerBust,push22:cfg.push?dealer[22]:0};
}
function freshHand(cards=[],extra={}){return {cards,...extra}}
function round(cfg){
  return {hands:Array.from({length:cfg.seats},()=>[freshHand()]),dealer:[],other:[],turn:'0:0',last:'0:0',finished:false};
}
function shoe(cfg=preset(),num=1){return {cfg,num,history:[],r:round(cfg),partial:false,midShoe:false}}
const idOf=(i,j)=>i+':'+j;
function getHand(r,id){
  if(!id||!id.includes(':'))return null;
  const [i,j]=id.split(':');return r.hands[i]?.[j];
}
function sequence(r){return r.hands.flatMap((hs,i)=>hs.map((h,j)=>idOf(i,j)))}
function cardList(r){return r.hands.flat().flatMap(h=>h.cards).concat(r.dealer,r.other)}
function allCards(g){return g.history.flatMap(cardList).concat(cardList(g.r))}
// Predict individual ranks, not blackjack values. Counts already contain
// all Hi-Lo information. Marginalize over the unknown hole card exactly.
function cardOdds(g){
  const {r,cfg}=g,seen=allCards(g),n=52*cfg.decks-seen.length;
  const counts=Array(13).fill(4*cfg.decks);
  for(const card of seen)counts[ranks.indexOf(card)]--;
  const hidden=r.dealer.length===1;
  const up=val(r.dealer[0]);
  const exclude=hidden&&!opening(r)&&cfg.peek!=='none'?
    (up===1?10:up===10&&cfg.peek==='both'?1:0):0;
  const played=r.hands.flat().some(h=>h.split||h.double||h.done||h.cards.length>2);
  const checked=!!exclude&&(r.peekClear??played);
  const available=counts.map((c,i)=>checked&&val(ranks[i])===exclude?0:c);
  const eligible=available.reduce((a,b)=>a+b,0);
  const issue=g.partial?'Partial shoe':n===0?'Shoe empty':!eligible?'Check the peek or card entries':'';
  const result={n,counts,hidden,exclude,checked,issue,hole:[],draw:[]};
  if(issue)return result;
  // Keep exact integer weights through ranking so equal odds always tie.
  const rankBy=weights=>{
    const sum=weights.reduce((a,b)=>a+b,0);
    return weights.map((w,i)=>({rank:ranks[i],p:sum?w/sum:0,w}))
      .filter(x=>x.w>0).sort((a,b)=>b.w-a.w);
  };
  if(hidden)result.hole=rankBy(available);
  if(!hidden||n>1)result.draw=rankBy(checked?counts.map((c,i)=>c*eligible-available[i]):counts);
  return result;
}
function metrics(g){
  // Missed ranks are still unknown. Include them with the undealt cards,
  // even when fewer physical decks remain at the table.
  const cards=allCards(g),seen=cards.length,rc=cards.reduce((a,b)=>a+weight(b),0),left=g.cfg.decks-seen/52;
  return {seen,rc,left,tc:left>0&&!g.partial?rc/left:null};
}
function opening(r){
  for(let i=0;i<r.hands.length;i++)if(!r.hands[i][0].cards.length)return idOf(i,0);
  if(!r.dealer.length)return 'dealer';
  for(let i=0;i<r.hands.length;i++)if(r.hands[i].length===1&&r.hands[i][0].cards.length<2)return idOf(i,0);
  return null;
}
function status(h,cfg){
  const {cards:c}=h,{total:t}=score(c);
  if(t>21)return 'Bust';
  if(cfg.charlie&&c.length>=6)return 'Six-card Charlie';
  if(t===21)return c.length===2&&!h.split?'Blackjack':'21';
  if(h.aces&&c.length>=2)return 'Split aces';
  if(h.double&&c.length>=3)return h.double;
  return h.done||'';
}
function dealerDone(r,cfg){
  const {total,soft}=score(r.dealer);
  return r.dealer.length>=2&&(total>17||total===17&&(!soft||!cfg.h17));
}
function advance(g){
  const {r,cfg}=g;
  const initial=opening(r);
  r.turn=initial||sequence(r).find(k=>!status(getHand(r,k),cfg))||'dealer';
  if(r.turn!=='other')r.last=r.turn;
  r.finished=dealerDone(r,cfg);
  if(r.finished)r.turn='dealer';
}
function cardsAt(r,id){return getHand(r,id)?.cards||r[id]}
function options(g){
  const {r,cfg}=g,h=getHand(r,r.turn),c=h?.cards||[],t=score(c);
  const ready=!!h&&!opening(r)&&c.length>=2&&!status(h,cfg)&&!h.double&&!r.finished;
  const two=ready&&c.length===2,free=cfg.mode==='free',u=val(r.dealer[0]);
  return {ready,split:two&&cfg.split&&!h.split&&val(c[0])===val(c[1]),double:two&&(!h.split||cfg.das)&&!(cfg.lock&&!t.soft&&t.total>=17),
    late:two&&!h.split&&cfg.late&&!(u===10&&cfg.peek!=='both'||u===1&&cfg.peek==='none'),
    fd:free&&!t.soft&&t.total>=9&&t.total<=11,fs:free&&val(c[0])!==10};
}
function change(g,a,v){
  const {r,cfg}=g,id=r.turn,h=getHand(r,id),o=options(g);
  if(a==='card'){
    if(!ranks.includes(v))return false;
    if(id!=='other'&&(r.finished||h&&status(h,cfg)))return false;
    if(h&&cfg.lock&&!score(h.cards).soft&&score(h.cards).total>=17&&!h.double)return false;
    if(allCards(g).filter(x=>x===v).length>=4*cfg.decks)return false;
    cardsAt(r,id).push(v);
    if(id!=='other')advance(g);
  }else if(a==='other'){
    if(id==='other')r.turn=r.last;else{r.last=id;r.turn='other'}
  }else if(a==='peekClear'){
    const odds=cardOdds(g);
    if(!odds.exclude||g.partial)return false;
    r.peekClear=!odds.checked;
  }else if(a==='next'){
    g.history.push(r);g.r=round(cfg);
  }else if(a==='partial'){g.partial=!g.partial}
  else if(a==='split'&&o.split){
    const [l,b]=h.cards,aces=l==='A';
    r.hands[Number(id.split(':')[0])]=[freshHand([l],{split:true,aces}),freshHand([b],{split:true,aces,free:o.fs})];
    advance(g);
  }else if(a==='double'&&o.double){h.double=o.fd?'Free double':'Double'}
  else if(a==='stand'&&o.ready||a==='late'&&o.late){h.done=a==='stand'?'Stand':'Surrender';advance(g)}
  else return false;
  return true;
}
