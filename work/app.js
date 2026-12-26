'use strict';
const $=id=>document.getElementById(id);
const icon=name=>'<svg class="ico" aria-hidden="true"><use href="#'+name+'"/></svg>';
const put=(id,s)=>$(id).innerHTML=s;
document.querySelectorAll('[data-icon]').forEach(e=>e.outerHTML=icon(e.dataset.icon));
const storageKey='vesper-table-v1';
let goldenRule=true,alertKey='';
let g=shoe(),back=[],mini=false,tab='hard',fixed=false,play,ruleKey='',timer,unsaved=false;
try{
  const data=JSON.parse(localStorage.getItem(storageKey));
  if(data){g=data.g;back=data.back;mini=data.mini;goldenRule=data.goldenRule!==false}
}catch{unsaved=true}
function save(){
  try{localStorage.setItem(storageKey,JSON.stringify({g,back,mini,goldenRule}))}
  catch{if(!unsaved)toast('Storage unavailable. Keep this tab open.');unsaved=true}
}
function toast(msg){clearTimeout(timer);$('toast').textContent=msg;$('toast').style.display='block';timer=setTimeout(()=>$('toast').style.display='none',3200)}
function snapshot(full=false){
  const item=full?{full:structuredClone(g)}:{r:structuredClone(g.r),partial:g.partial,rounds:g.history.length,cfg:g.cfg};
  back.push(item);if(back.length>500)back.shift()
}
function undo(){
  const item=back.pop();if(!item)return toast('Nothing to undo');
  if(item.full)g=item.full;
  else {g.history.length=item.rounds;g.r=item.r;g.cfg=item.cfg;g.partial=item.partial}
  fixed=false;save();draw()
}
function commit(a,v){
  if(a==='card'&&allCards(g).filter(r=>r===v).length>=4*g.cfg.decks)return toast('All '+v+' cards accounted for. Check the shoe or undo.');
  if(a==='next'&&!cardList(g.r).length)return toast('Enter a card first');
  const call=a==='card'?forecastCall(v):null;
  snapshot();
  if(!change(g,a,v)){
    back.pop();return toast(g.r.finished?'Round complete. Start a new round.':'That hand is closed to hits. Choose an action.')
  }
  if(call)(g.r.calls??=[]).push(call);
  fixed=false;save();draw()
}
const pretty=(n,dp=0)=>n==null?'—':(n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(dp);
const tone=n=>n>0?'pos':n<0?'neg':'';
const num=n=>String(n).padStart(2,'0');
function seatName(id,short=false){
  if(id==='dealer')return 'Dealer';
  if(id==='other')return 'Other cards';
  const [i,j]=id.split(':').map(Number),multi=g.cfg.seats>1,own=g.cfg.me===i;
  let name=multi?(own?(short?'You':'You · Seat '+(i+1)):(short?'S'+(i+1):'Seat '+(i+1))):'You';
  if(g.r.hands[i].length>1)name+=(short?' ':' · Hand ')+(j?'B':'A');
  return name
}
function rowCards(cards,min,hidden,active){
  let s=cards.map(c=>'<div class="card real '+(c==='10'?'ten':'')+'" data-r="'+c+'">'+c+'</div>').join('');
  for(let i=cards.length;i<min;i++)s+=hidden&&i===1?'<div class="card back" aria-label="Face down"><svg viewBox="0 0 40 44"><use href="#spade"/></svg></div>':'<div class="card ghost '+(i===cards.length?'first':'')+'">'+(active&&i===cards.length?icon('plus'):'')+'</div>';
  return '<div class="cards" data-n="'+Math.max(min,cards.length)+'">'+s+'</div>'
}
function personalStand(id){
  const {r,cfg}=g,h=getHand(r,id);
  return goldenRule&&!!h&&Number(id.split(':')[0])===cfg.me&&h.cards.length>=2&&
    !r.finished&&!h.double&&!status(h,cfg)&&[12,13].includes(score(h.cards).total)
}
function renderHand(id){
  const {r,cfg}=g,h=getHand(r,id),c=cardsAt(r,id),d=id==='dealer',active=r.turn===id&&!r.finished;
  const {total,soft}=score(c);
  const many=cfg.seats>=4,own=h&&+id.split(':')[0]===cfg.me;
  let tag=h?status(h,cfg)||h.double||'':'';
  if(tag==='21'||tag==='Split aces')tag='';
  if(h?.free)tag='Free'+(tag?' · '+tag:'');
  if(many)tag=tag.replace('Blackjack','BJ').replace('Six-card Charlie','6 cards');
  if(own&&!active&&!tag&&c.length>=2&&!opening(r)&&!r.finished&&r.turn!=='other'){
    const pair=c.length===2&&val(c[0])===val(c[1])?val(c[0]):0;
    const suggested=compareHand(g,h)?.a||play(total,soft,c.length,val(r.dealer[0]),!!h.split,!!h.free,pair);
    tag=faces[suggested];
  }
  const personal=personalStand(id);
  const totalText=(soft&&c.length>1&&total<21&&!many?'Soft ':'')+total;
  const label=seatName(id,many||mini&&h?.split)+(c.length?'<b>'+totalText+'</b>':'');
  const pick=h&&cfg.seats>1;
  const caption=pick?'<button class="label" data-a="takeSeat" data-v="'+id.split(':')[0]+'" aria-pressed="'+own+'" title="'+(own?'Your seat':'Make this my seat')+'">'+label+'</button>':'<div class="label">'+label+'</div>';
  return '<div class="hand '+(active?'active ':'')+(personal?'personal ':'')+(own?'mine':'')+'">'+caption+
    rowCards(c,2,d&&(c.length===0||r.turn!=='dealer'||opening(r)),active)+(tag?'<small>'+tag+'</small>':'')+'</div>'
}
function dealerLabel(){
  const {r,cfg}=g,t=score(r.dealer).total;
  return t===22&&cfg.push?'Push 22':t>21?'Bust':t===21&&r.dealer.length===2?'Blackjack':'Stand'
}
function fit(){
  const area=$('seats'),seats=g.cfg.seats;
  $('dealer').querySelector('.cards').style.removeProperty('--w');
  const cap=parseFloat(getComputedStyle($('dealer').querySelector('.card')).width);
  const w=Math.min(cap,Math.max(23,(area.clientWidth/seats-9)/1.46));
  area.style.setProperty('--w',w+'px');
  document.querySelectorAll('.cards').forEach(row=>{
    const count=+row.dataset.n,room=row.parentNode.clientWidth-5;
    let width=row.closest('#dealer')?cap:w;
    width=Math.min(width,Math.max(17,room/(1+.29*(count-1))));
    row.style.setProperty('--w',width+'px');
    const move=Math.min(8,(room-count*width)/(count-1));
    row.style.setProperty('--move',move+'px');
    row.classList.toggle('overlap',move<0);
    row.classList.toggle('tight',move<-.32*width);
  });
  const felt=area.closest('.felt'),y=($('dealer').offsetTop+$('dealer').offsetHeight+area.offsetTop)/2;
  felt.querySelector('.lines').style.height=y/.568+'px';
  felt.querySelector('.seal').style.top=y+'px';
}
function suggestion(){
  const {r,cfg}=g,id=r.turn,h=getHand(r,id),o=options(g),init=opening(r),who=seatName(id);
  if(id==='other')return ['Count only','Enter each additional exposed card once. Select Resume to return.'];
  if(r.finished)return ['Round complete','Dealer '+score(r.dealer).total+' · '+dealerLabel()+'  /  '+cardList(r).length+' cards counted'];
  if(init){
    if(id==='dealer')return ['Dealer upcard','Enter the face-up card only.'];
    const first=!h.cards.length;
    return [first?'First card':'Second card',cfg.seats===1?(first?'Enter your card, then the dealer’s upcard.':'Enter your next card to see the play.'):'Enter '+(first?'card 1':'card 2')+' for '+who+'.'];
  }
  if(id==='dealer'){
    const my=r.hands[cfg.me].map(h=>status(h,cfg)).join(' / ');
    return [r.dealer.length===1?'Reveal dealer card':'Dealer hits',my+' · Enter the next visible dealer card.'];
  }
  if(h.double||h.cards.length===1)return [h.double||'Split hand',who+' · Enter one card.'];
  const {total,soft}=score(h.cards),pair=o.split?val(h.cards[0]):0,u=val(r.dealer[0]);
  const a=play(total,soft,h.cards.length,u,!!h.split,!!h.free,pair);
  const kind=pair?'pairs':soft?'soft':'hard',key=pair||total;
  const name=pair?'Pair of '+(pair===1?'aces':pair+'s'):(soft?'Soft ':'Hard ')+total;
  const text=(cfg.seats>1?who+' · ':'')+name+' vs '+r.dealer[0]+(h.free?' · Free hand':a==='D'&&cfg.mode==='free'?' · Paid double':'');
  return [faces[a],text,a,kind,key]
}
function countLesson(){
  const m=metrics(g), cards=allCards(g), n=g.cfg.decks*52-m.seen;
  const lowDealt=cards.filter(c=>weight(c)===1).length;
  const highDealt=lowDealt-m.rc;
  const high=20*g.cfg.decks-highDealt,low=20*g.cfg.decks-lowDealt;
  const start=m.rc-cardList(g.r).reduce((s,c)=>s+weight(c),0);
  const change=pretty(start)+' → '+pretty(m.rc);
  const left=m.rc>0?'high':'low';
  const run=!m.seen?'Low cards add 1. High cards take 1 away.':
    !m.rc?'You’ve seen as many lows as highs.':
    'You’ve seen '+Math.abs(m.rc)+' more '+(m.rc>0?'lows than highs.':'highs than lows.');
  const diff=Math.abs(m.tc);
  const amount=diff<1?'Less than 1':diff===1?'1':'About '+Number(diff.toFixed(1));
  const truth=g.partial?'Missing cards make the mix uncertain.':
    !n?'No cards left. Start a new shoe.':!m.rc?'The unseen cards include equal numbers of highs and lows.':
    amount+' extra '+left+' '+(diff<=1||Number(diff.toFixed(1))===1?'card':'cards')+' per unseen deck.';
  const pct=x=>(100*x/n).toFixed(1)+'%';
  const mix=g.partial?'Partial shoe':!n?'Shoe empty':'High '+pct(high)+' · Low '+pct(low);
  return {m,n,high,low,highDealt,lowDealt,start,change,run,truth,mix,pct}
}
function countPlay(){
  const {r,cfg}=g,hands=r.hands[cfg.me];
  const j=hands.findIndex(h=>!status(h,cfg));
  const id=idOf(cfg.me,j),h=hands[j];
  const idle=message=>'<div class="playIdle"><b>Your plays</b><span>'+message+'</span></div>';
  if(r.finished)return idle('Round complete');
  if(!h)return idle('Your hand is complete');
  if(h.double)return idle('Double locked in · Enter one card');
  if(!r.dealer.length||h.cards.length<2){
    return idle(!h.cards.length?'Enter your cards and the dealer upcard':!r.dealer.length?'Waiting for the dealer upcard':'Waiting for your second card');
  }
  const {total,soft}=score(h.cards);
  const pair=cfg.split&&!h.split&&h.cards.length===2&&val(h.cards[0])===val(h.cards[1])?val(h.cards[0]):0;
  const c=comparison||compareHand(g,h);
  const base=comparison?.chartAct||play(total,soft,h.cards.length,val(r.dealer[0]),!!h.split,!!h.free,pair);
  const action=c?.a||base;
  const prefix=hands.length>1?'Hand '+(j?'B':'A'):cfg.seats>1?'Seat '+(cfg.me+1):'You';
  const hand=pair?h.cards.join(' + '):(soft?'Soft ':'Hard ')+total;
  const gold=personalStand(id);
  const ranked=c?Object.entries(c.values).sort((a,b)=>b[1]-a[1]):[];
  const gap=ranked.length>1?ranked[0][1]-ranked[1][1]:null;
  const close=gap!==null&&gap<.01;
  const margin=gap===null?'Only available move':gap<1e-9?'Tied for best return':
    (close?'Close call · ':'')+(gap<.0001?'&lt;0.01':(gap*100).toFixed(2))+' chips over '+faces[ranked[1][0]].toLowerCase();
  const note=!c?(g.partial?'Partial shoe · Basic only':'Count unavailable'):margin;
  const cell=(name,a,empty='',extra='')=>'<div class="'+extra+'"><span>'+name+'</span><b class="'+(a||'neutral')+'">'+(a?faces[a]:empty)+'</b></div>';
  return '<div class="countDecision '+action+'"><div class="callout"><small>'+(c?'Combined':'Basic only')+'</small><strong>'+faces[action].toUpperCase()+'</strong></div>'+
    '<div class="matchup"><b>'+prefix+' · '+hand+' vs '+r.dealer[0]+'</b><span>'+note+'</span></div></div>'+
    '<div class="playSources">'+cell('Basic',base)+cell('True count',c?.tcAct,'—')+
    cell('Golden rule',gold?'S':null,goldenRule?'—':'Off',gold?'goldActive':'')+'</div>'+
    (c?'<div class="returnLine"><span>Combined · Est. chips per 100 hands</span><b>'+pretty(c.v*100,2)+'</b></div>':'')
}
let inventoryView='coverage';
function showInsight(view){
  for(const b of document.querySelectorAll('[data-a="view"]'))b.setAttribute('aria-pressed',b.dataset.v===view);
  const chart=view==='basic';
  $('forecast').hidden=chart;
  document.querySelector('.chart').hidden=!chart;
  $('insightHelp').dataset.a=chart?'guide':'oddsInfo';
  $('insightHelp').setAttribute('aria-label',chart?'Strategy guide':'About card odds');
  fit();
}
// Follow the actual input target. A flip reveals a reserved card and consumes
// no new draw. Never attach another seat's cards to the player's total.
function oddsTarget(r,cfg){
  if(r.finished)return {type:'draw',label:'Next round'};
  if(r.turn==='other')return {type:'draw',label:'Next draw'};
  if(r.turn==='dealer'){
    if(!r.dealer.length)return {type:'draw',label:'Dealer upcard'};
    if(r.dealer.length===1)return {type:'hole',label:'Dealer flip'};
    return {type:'draw',label:'Dealer draw',dealer:true};
  }
  const h=getHand(r,r.turn);
  const t=score(h.cards);
  if(cfg.lock&&!t.soft&&t.total>=17&&!h.double)return {type:'',label:'Next draw'};
  const who=seatName(r.turn,true);
  const label=h.double?'Double · '+who:h.cards.length<2?'Draw · '+who:
    who==='You'?'If you hit':'If hit · '+who;
  return {type:'draw',label,hand:h};
}
function projectedTotal(rank,hand,dealer){
  const {r,cfg}=g,cards=dealer?r.dealer:hand?.cards;
  if(!cards?.length)return '';
  const next=cards.concat(rank),{total,soft}=score(next);
  let tone='',label=(soft?'Soft ':'→ ')+total;
  if(dealer&&cfg.push&&total===22){tone='even';label='Push 22'}
  else if(total>21){tone='over';label='Bust'}
  else if(!dealer&&cfg.charlie&&next.length>=6){tone='made';label='6 cards'}
  else if(total===21){
    tone='made';
    label=next.length===2&&!hand?.split?'BJ':'→ 21';
  }
  return '<small class="projection '+tone+'">'+label+'</small>';
}
// Use the forecast's integer weights so an exact 72% is never rounded down.
function rankCoverage(list){
  const total=list.reduce((sum,x)=>sum+x.w,0);
  if(!total)return null;
  let weight=0,k=0;
  while(weight*100<72*total)weight+=list[k++].w;
  return {inside:list.slice(0,k),outside:list.slice(k),p:weight/total,
    tied:list[k-1].w===list[k]?.w};
}
const oddsPercent=p=>(p*100).toFixed(2)+'%';
function coveragePanel(o,target){
  const type=target.type||'draw',summary=rankCoverage(o[type]);
  if(!summary)return '<div class="noPick">'+(g.partial?'Partial shoe · Coverage paused':o.issue||'No fresh card remains.')+'</div>';
  const {inside,outside,p}=summary;
  const title=type==='hole'?'Dealer flip':target.label;
  const chips=inside.map(x=>'<b>'+x.rank+'</b>').join('');
  const rest=outside.map(x=>x.rank).join(' · ');
  return '<button class="coverageBox '+type+'" data-a="coverage" data-v="'+type+'" aria-haspopup="dialog">'+
    '<span class="coverTop"><strong>'+title+' · '+inside.length+(inside.length===1?' rank':' ranks')+'</strong><em>'+oddsPercent(p)+' '+icon('arrow')+'</em></span>'+
    '<span class="coverCards">'+chips+'</span>'+
    '<span class="coverRest"><span>'+(rest?'Outside · '+rest:'All possible ranks')+'</span><span>'+oddsPercent(1-p)+'</span></span></button>';
}
function coverageDetail(type){
  const list=cardOdds(g)[type],summary=rankCoverage(list);
  if(!summary)return;
  const {inside,p,tied}=summary;
  const target=oddsTarget(g.r,g.cfg);
  const title=type==='hole'?'Dealer hole card':target.type==='draw'?target.label:'Next draw';
  let cumulative=0;
  const rows=list.map((x,i)=>{
    cumulative+=x.p;
    const projection=type==='hole'?projectedTotal(x.rank,null,true):projectedTotal(x.rank,target.hand,target.dealer);
    return '<tr class="'+(i===inside.length-1?'boundary':i<inside.length?'included':'')+'"><th scope="row">'+x.rank+'</th><td>'+oddsPercent(x.p)+'</td><td>'+oddsPercent(cumulative)+'</td><td>'+(projection||'—')+'</td></tr>';
  }).join('');
  show(title,'<div class="distribution"><p><strong>'+inside.length+(inside.length===1?' rank covers ':' ranks cover ')+oddsPercent(p)+'</strong> of the possible outcomes. The chance of a different rank is '+oddsPercent(1-p)+'.</p>'+
    '<p class="note">The highlighted row is where the total first reaches 72%.'+(tied?' Ranks tied at the cutoff are equally likely. Keypad order breaks the tie.':'')+'</p>'+
    '<table><thead><tr><th>Rank</th><th>Chance</th><th>Running total</th><th>Hand</th></tr></thead><tbody>'+rows+'</tbody></table>'+
    '<p class="note">In 1,040,095 simulated draws, the top three covered 25.85% and the top nine covered 72.61%. The adaptive list covered 75.57% by including 8–10 ranks. These results measure fresh draws only.</p></div>');
}
// Score each forecast against the card that followed it. Calls live on the
// round, so undo removes them with the card. Plays never read these scores.
const scoreNames={you:'You',seat:'Other seats',up:'Dealer upcard',flip:'Dealer flip',draw:'Dealer draw'};
function forecastCall(card){
  const {r,cfg}=g,{type}=oddsTarget(r,cfg);
  if(!type||r.turn==='other')return null;
  const list=cardOdds(g)[type],cover=rankCoverage(list);
  if(!cover)return null;
  const top=list.slice(0,3),names=rows=>rows.map(x=>x.rank);
  const to=r.turn==='dealer'?['up','flip'][r.dealer.length]||'draw':
    Number(r.turn.split(':')[0])===cfg.me?'you':'seat';
  return {to,mid:!!g.midShoe,card,p:list.find(x=>x.rank===card)?.p||0,
    top:names(top),topP:top.reduce((sum,x)=>sum+x.p,0),wide:names(cover.inside),wideP:cover.p};
}
const scoredCalls=()=>[...g.history,g.r].flatMap(r=>r.calls||[]);
const noScore=()=>({n:0,top:0,topP:0,wide:0,wideP:0});
function scores(){
  const out=structuredClone(g.past||{});
  for(const c of scoredCalls()){
    const t=out[(c.mid?'mid-':'')+c.to]??=noScore();
    t.n++;t.topP+=c.topP;t.wideP+=c.wideP;
    t.top+=Number(c.top.includes(c.card));t.wide+=Number(c.wide.includes(c.card));
  }
  return out;
}
function scoreTotal(all){
  return Object.values(all).reduce((sum,t)=>{for(const k in sum)sum[k]+=t[k];return sum},noScore());
}
// A new shoe drops its rounds. Keep their totals.
const nextShoe=(cfg,n)=>({...shoe(cfg,n),past:scores()});
const scoreRate=(x,n)=>(100*x/n).toFixed(1)+'%';
// Percentage points either side of expected that cover about 95% of luck.
function scoreMargin({n,topP}){
  const p=topP/n;
  return (196*Math.sqrt(p*(1-p)/n)).toFixed(1);
}
function scorePanel(){
  const t=scoreTotal(scores()),last=scoredCalls().at(-1);
  const paused=g.partial?'Partial shoe · Scoring paused':'';
  if(!t.n)return '<div class="noPick">'+(paused||'Enter a card to score its forecast.')+'</div>';
  let line=paused||'Totals carried over';
  if(last&&!paused){
    const [cls,text]=last.top.includes(last.card)?['pos','in top three']:last.wide.includes(last.card)?['near','in wide list']:['','missed'];
    line='Last scored '+last.card+' · <em class="'+cls+'">'+text+'</em>';
  }
  const row=(name,hits,p)=>'<span class="scoreRow"><span>'+name+'</span><span>'+hits+' / '+t.n+'</span><b>'+scoreRate(hits,t.n)+'</b><span>expected '+scoreRate(p,t.n)+'</span></span>';
  return '<button class="scoreBox" data-a="scores" aria-haspopup="dialog"><span class="scoreLast"><strong>'+line+'</strong>'+icon('arrow')+'</span>'+
    row('Top three',t.top,t.topP)+row('Wide list',t.wide,t.wideP)+'</button>';
}
function scoreDetail(){
  const all=scores(),t=scoreTotal(all);
  if(!t.n)return;
  const cell=(hits,p,n)=>'<td>'+scoreRate(hits,n)+'<small>exp. '+scoreRate(p,n)+'</small></td>';
  const row=(name,x,cls='')=>'<tr class="'+cls+'"><th scope="row">'+name+'</th><td>'+x.n+'</td>'+cell(x.top,x.topP,x.n)+cell(x.wide,x.wideP,x.n)+'</tr>';
  const section=(title,prefix)=>{
    const rows=Object.keys(scoreNames).filter(k=>all[prefix+k]).map(k=>[scoreNames[k],all[prefix+k]]);
    if(!rows.length)return '';
    return '<h3>'+title+'</h3><table class="scoreTable"><thead><tr><th>Card for</th><th>Cards</th><th>Top three</th><th>Wide list</th></tr></thead><tbody>'+
      rows.map(([name,x])=>row(name,x)).join('')+row('Total',scoreTotal(rows.map(x=>x[1])),'included')+'</tbody></table>';
  };
  show('Forecast scores','<div class="distribution"><p>The top three matched <strong>'+t.top+' of '+t.n+'</strong> cards ('+scoreRate(t.top,t.n)+'). The forecasts expected '+scoreRate(t.topP,t.n)+'.</p>'+
    '<p class="note">'+(t.n<30?'Too few cards to judge yet. Short runs swing a lot.':'With '+t.n+' cards, a gap of about '+scoreMargin(t)+' points either way is normal luck.')+'</p>'+
    section('Full shoe','')+section('Joined mid-shoe','mid-')+
    '<p class="note">Expected is the average chance the forecasts gave themselves. Other cards and partial shoes are not scored. Totals carry over to a new shoe. Scores never change the plays.</p>'+
    '<button class="secondary" data-a="scoreReset">Reset scores</button></div>');
}
function resetScores(){
  snapshot(true);
  delete g.past;
  for(const r of [...g.history,g.r])delete r.calls;
  modal.close();save();draw();focusAction();
  toast('Scores cleared. Press U to undo.');
}
function drawOdds(){
  const {r,cfg}=g,o=cardOdds(g),max=4*cfg.decks;
  const pct=oddsPercent;
  const target=oddsTarget(r,cfg);
  const peek=o.exclude&&!g.partial?'<button class="peek" data-a="peekClear" aria-pressed="'+o.checked+'" title="Toggle whether the dealer checked and ruled out blackjack">'+
    (o.checked?'✓ No blackjack':'Peek clear?')+'</button>':'';
  function group(type,title,list,empty){
    const top=list.slice(0,3),cut=top.at(-1);
    const tied=cut?list.filter(x=>x.w===cut.w).length:0;
    const extra=cut?list.slice(3).filter(x=>x.w===cut.w).length:0;
    const same=top.length>1&&top[0].w===cut.w;
    let tie='';
    if(same)tie=tied===13?'All 13 tied':tied+' tied for first';
    else if(extra)tie='+'+extra+' tied for '+(top[1].w===cut.w?'2nd':'3rd');
    else if(top.length>1&&top[0].w===top[1].w)tie='2 tied for first';
    else if(top.length===3&&top[1].w===top[2].w)tie='2 tied for second';
    const coverage=top.reduce((sum,x)=>sum+x.p,0);
    const subtitle=cut?(tie?tie+' · ':'')+'<button class="oddsMore" data-a="coverage" data-v="'+type+'" aria-haspopup="dialog" title="Show all ranks and 72% coverage">'+pct(coverage)+' total '+icon('chev')+'</button>':'';
    const cards=top.map(x=>{
      const lead=x.w===top[0].w&&x.w!==top[1]?.w;
      const result=type==='hole'?projectedTotal(x.rank,null,true):
        projectedTotal(x.rank,target.hand,target.dealer);
      return '<div class="pick'+(lead?' lead':'')+'"><b>'+x.rank+'</b><span>'+pct(x.p)+
        '<i><i style="width:'+pct(x.p)+'"></i></i>'+result+'</span></div>';
    }).join('');
    const isTarget=cards&&type===target.type;
    return '<div class="oddsGroup '+type+(isTarget?' current':'')+'"><div class="oddsHead"><strong>'+
      (isTarget?'<span class="nextMark" aria-label="Next card entry">'+icon('arrow')+'</span>':'')+title+'</strong>'+
      (type==='hole'?peek:'')+'<small title="Chance of any displayed rank">'+subtitle+'</small></div>'+
      (cards?'<div class="picks">'+cards+'</div>':'<div class="noPick">'+empty+'</div>')+'</div>';
  }
  const holeEmpty=r.dealer.length>1?'Revealed · '+r.dealer[1]:!o.hidden?'Waiting for the upcard':o.issue;
  const drawEmpty=g.partial?'Estimates paused · Use Join mid-shoe if you joined late':o.issue||'Only the hole card remains';
  put('predictions',group('hole',target.type==='hole'?target.label:'Dealer hole card',o.hole,holeEmpty)+
    group('draw',target.type==='hole'?'Next draw':target.label,o.draw,drawEmpty));
  const exposed=inventoryView==='seen';
  const tabBtn=(id,txt)=>'<button data-a="inventory" data-v="'+id+'" aria-pressed="'+(inventoryView===id)+'">'+txt+'</button>';
  const heading='<div class="stockHead">'+tabBtn('coverage','72% coverage')+tabBtn('shoe',g.midShoe?'Unseen':'Shoe')+tabBtn('seen','Exposed · '+cardList(r).length)+tabBtn('scores','Scores')+
    '<span>'+(g.partial?'Partial shoe':cfg.decks+'D · '+o.n+' unseen')+'</span></div>';
  let body;
  if(inventoryView==='coverage')body=coveragePanel(o,target);
  else if(inventoryView==='scores')body=scorePanel();
  else if(exposed){
    const cards=cardList(r);
    body=cards.length?'<div class="exposures">'+cards.map(x=>'<span><b>'+x+'</b><small class="'+tone(weight(x))+'">'+pretty(weight(x))+'</small></span>').join('')+'</div>':'<div class="noPick">No exposed cards this round</div>';
  }else if(g.partial)body='<div class="noPick">Rank totals require a complete count.</div>';
  else body='<div class="stocks">'+o.counts.map((n,i)=>'<div class="'+(n===0?'gone':'')+'"><span>'+ranks[i]+'</span><b>'+n+
    '</b><i style="width:'+pct(n/max)+'"></i></div>').join('')+'<div class="stockUnit">of '+max+'</div></div>';
  put('inventory',heading+body);
}
function drawCount(){
  const {m,change}=countLesson();
  const stat=(label,number,dp=0)=>'<div><span>'+label+'</span><strong class="'+tone(number)+'">'+pretty(number,dp)+'</strong></div>';
  const label=g.partial?'Partial shoe':'<b>'+m.left.toFixed(2)+'</b> decks '+(g.midShoe?'unseen':'left');
  const progress=g.midShoe?'<div class="joinHint">'+icon('shoe')+'At the shuffle, select New shoe</div>':
    '<div class="meter" style="--segment:'+(100/g.cfg.decks)+'%"><div style="width:'+(100*m.seen/(g.cfg.decks*52))+'%"></div></div>';
  put('stats','<div class="countNumbers">'+stat(g.partial||g.midShoe?'Observed count':'Running count',m.rc)+
    stat('True count <small>est.</small>',m.tc,2)+'</div>'+
    '<div id="countPlay" role="status" aria-atomic="true">'+countPlay()+'</div>'+
    '<div class="labelrow"><span><b>'+m.seen+'</b> '+(g.midShoe?'seen since joining':'cards seen')+'</span><span class="movement">Round <b>'+change+'</b></span><span>'+label+'</span></div>'+progress);
}
let comparison=null;
function explainMove(c){
  const {total,soft,n,unseen,bust,make21,a,values}=c;
  const pct=x=>(100*x/n).toFixed(1)+'%';
  if(a==='FS'||a==='P')return 'Splitting gives you two hands.'+(a==='FS'?' The house covers the second.':'');
  if(soft)return 'Your ace can count as 1. One hit can’t bust you.';
  if(total===11)return 'Cards that give you 21 · '+pct(unseen[10])+' now, 30.8% in a fresh shoe.';
  if(total<11)return 'No card can bust you. A ten gives you '+(total+10)+'.';
  if(!('H' in values))return 'You can’t hit a hard '+total+' at this table.';
  if(g.cfg.charlie&&getHand(g.r,g.r.turn).cards.length===5)return pct(n-bust)+' of unseen cards win by six-card Charlie.';
  return 'Bust on a hit · '+pct(bust)+' now, '+((total-8)*100/13).toFixed(1)+'% in a fresh shoe.';
}
function showComparison(chartAct){
  const {r,cfg}=g,h=getHand(r,r.turn),box=$('compare');
  const mine=chartAct&&h&&Number(r.turn.split(':')[0])===cfg.me;
  comparison=null;
  box.hidden=!mine;
  if(!mine){box.innerHTML='';return}
  const c=compareHand(g,h);
  if(!c){
    box.innerHTML='<b>No count adjustment</b><span>'+(g.partial?'Partial shoe. Too many unknown cards to adjust the play.':'Too few cards left to compare moves.')+'</span>';
    return
  }
  const changes=c.a!==chartAct;
  const ordered=Object.values(c.values).sort((a,b)=>b-a);
  const gap=ordered.length>1?ordered[0]-ordered[1]:null;
  comparison={...c,chartAct,changes,gap};
  box.innerHTML='<button data-a="explain" class="'+(changes?'different':'')+'"><b>'+(gap!==null&&gap<.01?'Close call':'Your hand')+'</b><span>'+
    explainMove(c)+'</span><em>Why '+icon('arrow')+'</em></button>'
}
function explain(){
  if(!comparison)return;
  const c=comparison,m=metrics(g);
  const actual=faces[c.a],base=faces[c.chartAct],scores=Object.entries(c.values).sort((a,b)=>b[1]-a[1]);
  const pct=x=>(100*x/c.n).toFixed(1)+'%';
  const keyPoint='Basic strategy says '+base.toLowerCase()+'. The true count estimate says '+faces[c.tcAct].toLowerCase()+'. With all recorded cards included, '+actual.toLowerCase()+' has the highest estimated return.';
  const reason=c.soft?'A ten makes the ace switch to 1, leaving you at '+c.total+'.':
    c.total<12?'A ten gives you '+(c.total+10)+'.':'A ten busts you. Aces count as 1 here.';
  const nextCard=('H' in c.values)?'<p>'+reason+' Out of '+c.n+' unseen cards, '+c.bust+' would bust you ('+pct(c.bust)+') and '+c.make21+' would give you 21 ('+pct(c.make21)+').</p>':'<p>You cannot hit a hard '+c.total+' under these table rules.</p>';
  const gap=c.gap;
  const dealer='<p>With '+(g.r.dealer[0]==='A'?'an ace':g.r.dealer[0])+' showing, the dealer would bust about '+(100*c.dealerBust).toFixed(1)+'% of the time if they play out the hand.'+
    (g.cfg.push?' Another '+(100*c.push22).toFixed(1)+'% ends on 22, which pushes.':'')+'</p>';
  const rows=scores.map(([a,v])=>{
    const tags=[a===c.a?'Combined':'',a===c.chartAct?'Basic':'',a===c.tcAct?'True count':'',a==='S'&&personalStand(g.r.turn)?'Golden rule':''].filter(Boolean);
    return '<div class="row '+(a===c.a?'gold':'')+'"><span>'+faces[a]+'<small>'+tags.join(' · ')+'</small></span><b>'+pretty(v*100,2)+'</b></div>'
  }).join('');
  show('Why '+actual.toLowerCase()+'?', '<h3>'+(c.soft?'Soft ':'Hard ')+c.total+' vs '+g.r.dealer[0]+' · True count '+pretty(m.tc,2)+'</h3><p>'+keyPoint+'</p>'+
    (personalStand(g.r.turn)?'<p class="gold">Your personal rule says Stand. The highlighted play still follows Combined.</p>':'')+
    nextCard+dealer+'<h3>Compare the plays</h3>'+
    '<p>Imagine playing this same hand 100 times, starting with one chip each time. These are the estimated chips gained or lost in total. Higher is better, even if every choice loses on average.</p>'+rows+
    (gap!==null&&gap<.01?'<p class="gold">Close call. Less than one chip separates the top two moves over 100 hands. Small changes could reverse them.</p>':'')+
    '<p class="note">Basic uses the standard chart for this table. True count uses an estimated mix of high and low cards. Combined applies the same hand and dealer rules to the unseen ranks. It uses the count information once and keeps that mix fixed for future draws. All returns are estimates.</p>')
}
function draw(){
  const {cfg,r}=g,id=r.turn,init=opening(r),o=options(g);
  if(ruleKey!==JSON.stringify(cfg)){ruleKey=JSON.stringify(cfg);play=strategy(cfg)}
  document.body.classList.toggle('mini',mini);put('compactBtn',icon(mini?'expand':'compact'));
  put('game',modes[cfg.mode]+icon('chev'));put('round','Round '+num(g.history.length+1));
  put('dealer',renderHand('dealer'));
  $('seats').className=cfg.seats>=4?'many':'';
  put('seats',r.hands.map((hands,i)=>'<div class="seat">'+hands.map((h,j)=>renderHand(idOf(i,j))).join('')+'</div>').join(''));
  put('seatInfo',icon('players')+'Add to table'+(cfg.seats>1?'<span>'+cfg.seats+' seats · You '+(cfg.me+1)+'</span>':''));
  $('other').className=id==='other'?'chosen':'';
  put('other',id==='other'?icon('check')+'Resume · '+r.other.length:icon('plus')+'Other cards'+(r.other.length?' ('+r.other.length+')':''));
  $('other').title='Count additional visible cards without changing a hand';
  const [headline,detail,chartAct,kind,key]=suggestion();
  showComparison(chartAct);
  const act=comparison?.a||chartAct;
  $('suggest').closest('.advice').classList.toggle('combined',!!comparison);
  put('suggest','<strong class="'+(act||'')+'">'+(act?faces[act]:headline)+'</strong>'+(chartAct?'<small class="basicTag">'+(comparison?'Combined':'Basic strategy')+'</small>':'')+'<span>'+detail+'</span>');
  const btn=(a,t,on,rec)=>'<button data-a="'+a+'" '+(on?'':'disabled')+' class="'+(rec?'rec':'')+'">'+t+'</button>';
  put('actions',id==='other'?btn('other','Resume',true,true):r.finished?btn('next','New round '+icon('arrow'),true,true):
    (o.late?btn('late','Surrender',true,act==='R'):'')+btn('split',o.split&&o.fs?'Free split':'Split',o.split,['FS','P'].includes(act))+btn('double',o.double&&o.fd?'Free double':'Double',o.double,['D','FD'].includes(act))+btn('stand','Stand',o.ready,act==='S'));
  put('target',r.finished&&id!=='other'?'Round closed':'<span>'+(id==='other'?'Counting':'Dealing to')+'</span>'+seatName(id));
  $('undo').disabled=!back.length;$('next').disabled=!cardList(r).length||id==='other';
  $('pad').querySelectorAll('button').forEach(b=>b.disabled=r.finished&&id!=='other');
  $('seats').classList.toggle('hasSplit',r.hands.some(h=>h.length>1));
  put('countInfo',(g.midShoe?'Mid-shoe':'Shoe '+num(g.num))+' · '+cfg.decks+' decks '+icon('info'));
  $('joinMid').setAttribute('aria-pressed',String(!!g.midShoe));
  put('joinMid',g.midShoe?icon('check')+'Mid-shoe'+icon('chev'):'Join mid-shoe');
  $('joinMid').title=g.midShoe?'Mid-shoe tracking options':'Start counting at a table already in play';
  drawCount();
  drawOdds();
  const reminder=document.querySelector('#countPlay .goldActive');
  const token=reminder&&o.ready&&personalStand(id)?id+'-'+getHand(r,id).cards.join('-'):'';
  if(token&&token!==alertKey)reminder.classList.add('pulse');
  alertKey=token;
  put('partial',g.partial?'<button data-a="count">Partial shoe</button>':'');
  if(!fixed)tab=kind||'hard';
  drawChart(kind,key);fit()
}
function drawChart(kind,key){
  const {r,cfg}=g,h=getHand(r,r.turn),up=val(r.dealer[0]),live=kind===tab;
  const current=live?key:null;
  put('tabs',['hard','soft','pairs'].map((x,i)=>'<button data-a="tab" data-v="'+x+'" class="'+(tab===x?'sel':'')+'">'+['Hard totals','Soft totals','Pairs'][i]+'</button>').join(''));
  let grid='<b class="axis">vs</b>'+ups.map(x=>'<b class="'+(up===val(x)?'lit':'')+'">'+x+'</b>').join('');
  let rows=tab==='hard'?[8,9,10,11,12,13,14,15,16,17]:tab==='soft'?[12,13,14,15,16,17,18,19,20]:[1,10,9,8,7,6,5,4,3,2];
  const codes=new Set();
  for(let k of rows){
    const pair=tab==='pairs'?k:0,s=tab==='soft'||pair===1;
    const t=pair?(pair===1?12:pair*2):k;
    const highlight=current!=null&&(k===current||tab==='hard'&&(k===8&&current<8||k===17&&current>17));
    const label=pair?(pair===1?'A,A':pair+','+pair):s?'A,'+(k===12?'A':k-11):k===8?'≤ 8':k===17?'17+':k;
    grid+='<b class="'+(highlight?'lit':'')+'">'+label+'</b>';
    for(let u of ups){
      const isFocus=highlight&&val(u)===up;
      let a=play(t,s,2,val(u),false,false,pair);
      if(highlight)a=play(score(h.cards).total,s,h.cards.length,val(u),!!h.split,!!h.free,pair);
      codes.add(a);
      grid+='<span class="'+a+(isFocus?' focus':'')+'" title="'+label+' vs '+u+' · '+faces[a]+'">'+a+'</span>';
    }
  }
  put('matrix',grid);
  put('legend',Object.keys(faces).filter(a=>codes.has(a)).map(a=>'<span><b class="'+a+'">'+a+'</b>'+faces[a]+'</span>').join(''))
}
put('pad',ranks.map(x=>'<button data-a="card" data-v="'+x+'" title="'+(x==='A'?'A or 1':x==='10'?'T or 0':x)+'">'+x+'<small class="'+(tone(weight(x))||'neutral')+'">'+pretty(weight(x))+'</small></button>').join(''));
window.addEventListener('resize',fit);

