// Usage: node simulate.cjs path/to/Vesper.html seed output_directory
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const html=fs.readFileSync(process.argv[2]||'outputs/Vesper.html','utf8');
const [engine,ui]=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]);
const piece=(a,b)=>ui.slice(ui.indexOf(a),ui.indexOf(b,ui.indexOf(a)+1));
const pick=ui.split('\n').find(s=>s.includes('act=')&&s.includes('comparison?.a||chartAct'));
assert.ok(pick.includes('comparison?.a'));
const seed=Number(process.argv[3]||require('node:crypto').randomBytes(4).readUInt32LE()),out=process.argv[4]||'work';
const run=new Function('fs','path','assert','seed','out',engine+'\n'+
 piece('function personalStand','function renderHand')+piece('function seatName','function rowCards')+
 piece('function suggestion','function countLesson')+piece('function explainMove','function explain()')+
 '\nfunction preferred(o,id,chartAct){'+pick+' return act}\n'+
 main.toString().slice(main.toString().indexOf('{')+1,-1));
run(fs,path,assert,seed,out);
function main(){
  const cfg=preset('free'),play=strategy(cfg),goldenRule=true;
  let g,comparison=null,deck,cut,pos,shoeID=0,gameID=0,s=seed;
  const $=()=>({}),icon=()=>'',rounds=[],decisions=[],shoes=[],combinedLog=[];
  function rand(){
    s=(s+0x6D2B79F5)>>>0;
    let t=Math.imul(s^(s>>>15),1|s);
    t^=t+Math.imul(t^(t>>>7),61|t);
    return ((t^(t>>>14))>>>0)/4294967296
  }
  function shuffle(){
    deck=Array.from({length:416},(_,i)=>ranks[i%13]);
    for(let i=415;i>0;i--){let j=Math.floor(rand()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
    cut=188+Math.floor(rand()*41);pos=0;g=shoe(cfg,++shoeID);
    shoes.push({shoe:shoeID,cut,first:gameID,deck:deck.join(' ')})
  }
  const draw=(obj,card)=>{assert(change(obj,'card',card),String(card));};
  const count=cards=>cards.reduce((a,b)=>a+weight(b),0);
  function settle(h,d){
    const t=score(h.cards).total,u=score(d).total,bj=d.length===2&&u===21;
    const loss=h.free?0:h.double==='Double'?-2:-1,win=h.double?2:1;
    let kind,pay;
    if(t>21){kind='Bust';pay=loss}
    else if(h.cards.length>=6){kind='Six-card Charlie';pay=win}
    else if(!h.split&&h.cards.length===2&&t===21){kind=bj?'Blackjack tie':'Blackjack';pay=bj?0:1.5}
    else if(bj){kind='Dealer blackjack';pay=loss}
    else if(u===22){kind='Dealer 22';pay=0}
    else if(u>22){kind='Dealer bust';pay=win}
    else if(t===u){kind='Tie';pay=0}
    else if(t>u){kind='Higher total';pay=win}
    else{kind='Dealer higher';pay=loss}
    const outcome=['Bust','Dealer blackjack','Dealer higher'].includes(kind)?'Loss':pay===0?'Push':'Win';
    return {kind,pay,outcome,t}
  }
  assert.equal(settle({cards:['10','A']},['10','6','6']).pay,1.5)
  assert.equal(settle({cards:['8','8','4'],double:'Free double'},['K','9']).pay,2)
  assert.equal(settle({cards:['8','8','K'],free:true},['K','9']).pay,0)
  assert.equal(settle({cards:['2','2','2','2','2','2']},['10','A']).pay,1)
  assert.equal(settle({cards:['K','9']},['K','6','6']).pay,0)
  console.log('seed',seed,'heads-up',cfg);
  const clone=obj=>({...obj,r:structuredClone(obj.r)});
  while(++gameID<=10000){
    if(!g||pos>=cut)shuffle();
    const start=pos,before=metrics(g);
    assert.equal(before.seen,start);
    const openingCards=deck.slice(start,start+4),hole=openingCards[3],up=openingCards[1];
    for(const c of openingCards.slice(0,3))draw(g,c);
    const origin=g,peek=up==='A'&&val(hole)===10,cache=new Map(),logs=[],otherLog=[];
    function branch(state,index,policy,forced=null,log=null){
      const saved=g;g=state;
      const r=state.r,actions=[],snapshots=[];
      if(!peek)while(r.turn!=='dealer'){
        const id=r.turn,h=getHand(r,id),o=options(g);
        if(!o.ready){draw(g,deck[index++]);continue}
        const k=index+'|'+JSON.stringify(r.hands);
        let dec=cache.get(k);
        if(!dec){
          const basic=suggestion()[2];showComparison(basic);
          assert(comparison);
          const c=comparison;assert.equal(c.n,416-index+1);
          const defaultMove=preferred(o,id,basic);
          dec={c,basic,defaultMove,gold:personalStand(id),rc:metrics(g).rc,tc:metrics(g).tc};
          cache.set(k,dec)
        }
        const {c,basic,defaultMove,gold,rc,tc}=dec;
        const a=forced||(policy==='default'?defaultMove:policy==='basic'?basic:policy==='tc'?c.tcAct:c.a);
        forced=null;assert(Object.hasOwn(c.values,a));actions.push(a);
        if(log){
          const info={round:gameID,shoe:shoeID,step:log.length+1,hand:h.split?id.endsWith('0')?'A':'B':'Main',free:!!h.free,
            cards:h.cards.join(' '),total:c.total,soft:c.soft,dealer:up,rc,tc,basic,tcPlay:c.tcAct,combined:c.a,gold,played:a,
            bustChance:c.bust/c.n,make21:c.make21/c.n,dealerBust:c.dealerBust,hitEV:c.values.H??null,standEV:c.values.S,
            bestEV:c.v,gap:c.gap,options:c.values,drawn:['H','FD','D'].includes(a)?deck[index]:'',immediateBust:a==='H'&&score([...h.cards,deck[index]]).total>21,
            explanation:explainMove(c)};
          log.push(info);
          if([basic,c.tcAct,c.a,a].includes('H'))snapshots.push({state:clone(state),index,info});
        }
        if(a==='H')draw(g,deck[index++]);
        else if(a==='S')assert(change(g,'stand'));
        else if(a==='P'||a==='FS')assert(change(g,'split'));
        else if(a==='D'||a==='FD')assert(change(g,'double'));
        else throw Error(a);
      }
      if(peek)r.dealer.push(hole);else draw(g,hole);
      const hands=r.hands[0];
      const needDealer=hands.some(h=>!['Bust','Blackjack','Six-card Charlie'].includes(status(h,cfg)));
      if(needDealer)while(!dealerDone(r,cfg))draw(g,deck[index++]);
      const settled=hands.map(h=>settle(h,r.dealer)),net=settled.reduce((sum,h)=>sum+h.pay,0);
      g=saved;
      return {state,index,net,actions:actions.join(' '),settled,snapshots}
    }
    const result=branch(clone(origin),start+4,'default',null,logs);
    const {state,index,net,settled,actions}=result;
    const replay=policy=>branch(clone(origin),start+4,policy);
    // Always use the selected policy after a hypothetical draw, even if both originally stood.
    const alt=branch(clone(origin),start+4,'combined',null,otherLog);
    const bas=logs.some(d=>d.played!==d.basic)?replay('basic'):result;
    const tc=logs.some(d=>d.played!==d.tcPlay)?replay('tc'):result;
    const r=state.r;
    function finishLog(logs,result,policy){
    const {settled,net}=result,r=result.state.r;
    for(const d of logs){
      const which=d.hand==='B'?1:0;
      const split=['FS','P'].includes(d.played);
      d.handNet=split?net:settled[which].pay;
      d.outcome=split?(net>0?'Win':net<0?'Loss':'Push'):settled[which].outcome;
      d.reason=split?'Split round':settled[which].kind;
      d.final=split?settled.map(h=>h.t).join(' / '):String(settled[which].t);
      d.dealerCards=r.dealer.join(' ');d.dealerTotal=score(r.dealer).total;d.roundNet=net
    }
    for(const {state:pre,index:cursor,info:d} of result.snapshots){
      const h=d.played==='H'?result:branch(clone(pre),cursor,policy,'H');
      const st=d.played==='S'?result:branch(clone(pre),cursor,policy,'S');
      const j=d.hand==='B'?1:0;
      d.hitNet=h.net;d.standNet=st.net;d.hitMinusStand=h.net-st.net;
      d.ifHitCard=deck[cursor];d.ifHitResult=h.settled[j].outcome;d.ifStandResult=st.settled[j].outcome;
      d.ifStandDealer=st.state.r.dealer.join(' ');
      d.ifHitBust=score([...getHand(pre.r,pre.r.turn).cards,deck[cursor]]).total>21;
    }
    }
    finishLog(logs,result,'default');
    if(result!==alt)finishLog(otherLog,alt,'combined');
    combinedLog.push(...(result===alt?logs:otherLog));
    decisions.push(...logs);
    pos=index;g=state;
    assert.equal(allCards(g).length,pos);assert.equal(metrics(g).rc,count(deck.slice(0,pos)));
    assert.deepEqual(cardList(r).sort(),deck.slice(start,pos).sort());
    rounds.push({round:gameID,shoe:shoeID,cut,start,rc:before.rc,tc:before.tc,opening:openingCards.join(' '),
      player:r.hands[0].map(h=>h.cards.join(' ')).join(' / '),dealer:r.dealer.join(' '),dealerTotal:score(r.dealer).total,
      result:settled.map(h=>h.kind).join(' / '),net,actions,basicNet:bas.net,basicMoves:bas.actions,tcNet:tc.net,tcMoves:tc.actions,
      combinedNet:alt.net,combinedMoves:alt.actions,endRC:metrics(g).rc,used:pos-start});
    assert(change(g,'next'));
    if(gameID%2000===0)console.log('finished',gameID)
  }
  fs.writeFileSync(path.join(out,'run.json'),JSON.stringify({seed,cfg,rounds,decisions,shoes,combinedLog}));
  console.log('Done',rounds.length,decisions.length,shoes.length,rounds.reduce((s,r)=>s+r.net,0));
}
