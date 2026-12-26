const modal=$('modal');
const footer=(a,label)=>'<div class="dialogfoot"><button data-a="close">Cancel</button><button class="primary" data-a="'+a+'">'+label+'</button></div>';
function show(title,body){
  modal.innerHTML='<div class="flex"><h2>'+title+'</h2><button class="icon" data-a="close" aria-label="Close">'+icon('close')+'</button></div>'+body;
  if(!modal.open)modal.showModal();modal.scrollTop=0
}
function select(k,name,value,opts){
  return '<label>'+name+'<select id="c_'+k+'">'+opts.map(([a,b])=>'<option value="'+a+'" '+(a==value?'selected':'')+'>'+b+'</option>').join('')+'</select></label>'
}
function rules(cfg,personal=goldenRule){
  const f=cfg.mode==='free',seats=Array.from({length:7},(_,i)=>[i+1,(i+1)+(i===0?' · '+(cfg.mode==='classic'?'Heads up':'Shared hand'):' players')]);
  const toggle=(k,name)=>'<label>'+name+'<input id="c_'+k+'" type="checkbox" '+(cfg[k]?'checked':'')+'></label>';
  show('Table rules','<label class="ruleSwitch"><span><b>Golden rule</b>Stand on all 12s and 13s<small>My seat only, including soft hands and pairs. Reminder only.</small></span><input id="goldenRule" type="checkbox" '+(personal?'checked':'')+'></label>'+
    select('mode','Game',cfg.mode,Object.entries(modes))+
    select('seats','Distinct player hands',cfg.seats,seats)+
    select('me','My seat',cfg.me,seats.slice(0,cfg.seats).map((_,i)=>[i,'Seat '+(i+1)]))+
    '<p class="note">'+(cfg.mode!=='classic'?'Infinite shares one opening hand. Use more seats only when separate hands are physically dealt. ':'')+'Seat 1 is dealt first. Changing the number of players after the dealer gets a card closes the round and keeps the count.</p>'+
    select('decks','Decks in shoe',cfg.decks,[4,5,6,7,8].map(n=>[n,n]))+
    select('h17','Dealer on soft 17',+cfg.h17,[[0,'Stand'],[1,'Hit']])+
    select('peek','Dealer checks blackjack',cfg.peek,[['ace','Ace only'],['both','Ace and ten'],['none','No peek']])+
    toggle('split','Allow one split')+toggle('das','Double after split')+toggle('late','Late surrender')+
    toggle('charlie','Six-card Charlie')+toggle('push','Dealer 22 pushes')+toggle('lock','No hits on hard 17 or higher')+
    '<p class="note">'+(f?'Free double on two-card hard 9–11. Free split on non-ten pairs. ':'')+'One draw per split ace. Presets are estimates. Check the in-game rules. Changing game or deck count starts a new shoe.</p>'+footer('apply','Apply rules'));
  $('c_mode').onchange=()=>rules(preset($('c_mode').value),$('goldenRule').checked);
  $('c_seats').onchange=()=>{
    const n=+$('c_seats').value,me=Math.min(n-1,+$('c_me').value);
    put('c_me',Array.from({length:n},(_,i)=>'<option value="'+i+'">Seat '+(i+1)+'</option>').join(''));$('c_me').value=me
  }
}
function apply(){
  const cfg={};
  for(const [k,val] of Object.entries(g.cfg)){
    const el=$('c_'+k);
    cfg[k]=el.type==='checkbox'?el.checked:k==='h17'?!!+el.value:typeof val==='number'?+el.value:el.value
  }
  goldenRule=$('goldenRule').checked;
  if(Object.keys(cfg).every(k=>cfg[k]===g.cfg[k])){
    modal.close();save();draw();focusAction();return
  }
  const fresh=cfg.mode!==g.cfg.mode||cfg.decks!==g.cfg.decks;
  snapshot(fresh);
  if(fresh)g=nextShoe(cfg,g.num+(metrics(g).seen?1:0));
  else adjustSeats(cfg);
  modal.close();save();fixed=false;draw()
}
function canResize(n){
  const {r}=g;
  return !r.dealer.length&&!r.other.length&&r.hands.slice(n).every(hs=>!hs[0].cards.length)
}
function adjustSeats(cfg){
  const {r}=g;
  if(cfg.seats!==g.cfg.seats){
    if(canResize(cfg.seats)){
      r.hands=Array.from({length:cfg.seats},(_,i)=>r.hands[i]||[freshHand()]);
    }else{
      g.history.push(r);g.r=round(cfg)
    }
  }
  g.cfg=cfg;advance(g)
}
function table(n=g.cfg.seats,me=g.cfg.me){
  const row=(action,len,k)=>'<div class="seatRow">'+Array.from({length:len},(_,i)=>
    '<button data-a="'+action+'" data-v="'+(i+1)+'" aria-pressed="'+(i+1===k)+'">'+(i+1)+'</button>').join('')+'</div>';
  const close=n!==g.cfg.seats&&!canResize(n);
  show('Add to table','<p>Choose the total number of players, including you. The dealer is separate.</p>'+
    '<h3>Players at the table</h3>'+row('players',7,n)+
    '<h3>My seat</h3>'+row('seatPick',n,me+1)+
    '<p class="note">Seat 1 gets the first card. You can also click a seat label on the felt to make it yours.</p>'+
    (g.cfg.mode==='classic'?'':'<p class="note">For Infinite, use one seat when everyone shares the same opening cards. Add seats only for separately dealt hands.</p>')+
    (close?'<p class="gold">This closes the current round. All cards already entered stay in the count.</p>':'')+
    footer('seatApply',close?'Start next round':'Apply seats'))
}
const chosen=k=>+modal.querySelector('[data-a="'+k+'"][aria-pressed="true"]').dataset.v;
function saveSeats(seats,me){
  modal.close();
  if(g.cfg.seats===seats&&g.cfg.me===me)return;
  snapshot();
  const cfg={...g.cfg,seats,me};
  if(g.cfg.seats===seats)g.cfg=cfg;
  else adjustSeats(cfg);
  fixed=false;save();draw();
  toast('You’re in seat '+(me+1)+' of '+seats+'.')
}
function joinMidShoe(){
  const seen=metrics(g).seen;
  if(!seen&&!g.midShoe)return startMidShoe(false);
  const active=g.midShoe&&!g.partial;
  const keep=active?'Continue tracking':'Keep these cards';
  show(active?'Tracking mid-shoe':'Join mid-shoe?',
    '<p>Keep the original <b>'+g.cfg.decks+' decks</b>, seats and table rules. Count only the cards you see. Cards dealt before you joined stay unknown.</p>'+
    '<div class="formula">'+seen+' cards recorded · '+pretty(metrics(g).rc)+' observed</div>'+
    '<p>'+(active?'Continue if you’re still at this table.':'Keep these cards if they belong to the shoe you joined. This enables count estimates and card odds.')+' Start at zero if you switched tables. You can undo with U.</p>'+
    '<div class="joinChoices"><button class="secondary" data-a="joinZero">Start at zero</button><button class="primary" data-a="'+(active?'close':'joinKeep')+'">'+keep+'</button></div>'+
    '<p class="note">When the dealer shuffles, select New shoe to resume full tracking.</p>'+
    (active?'<button class="secondary" data-a="count">How the count works</button>':''));
}
function startMidShoe(keep){
  snapshot(true);
  if(!keep)g=nextShoe(g.cfg,g.num+(metrics(g).seen?1:0));
  g.midShoe=true;
  g.partial=false;
  if(modal.open)modal.close();
  fixed=false;alertKey='';save();draw();focusAction();
}
function history(){
  const list=[...g.history,g.r];
  show('Round history','<p>Shoe '+num(g.num)+' · '+metrics(g).seen+(g.midShoe?' cards since joining':' exposed cards')+'</p>'+
    list.map((r,i)=>{
      const row=(name,c)=>'<div class="row"><span>'+name+'</span><b>'+c.join('  ')+' &nbsp; · &nbsp; '+score(c).total+'</b></div>';
      return '<h3>Round '+num(i+1)+(i===list.length-1?' · Current':'')+' &nbsp; '+pretty(cardList(r).reduce((a,v)=>a+weight(v),0))+'</h3>'+
        (r.dealer.length?row('Dealer',r.dealer):'')+
        r.hands.map((hs,k)=>hs.map((h,j)=>h.cards.length?row('Seat '+(k+1)+(hs.length>1?(j?' B':' A'):'')+'<small>'+(h.free?'Free · ':'')+status(h,g.cfg)+'</small>',h.cards):'').join('')).join('')+
        (r.other.length?'<div class="row">Other cards <span>'+r.other.join(' ')+'</span></div>':'')+
        (!cardList(r).length?'<p>No cards entered.</p>':'')
    }).reverse().join(''))
}
function info(){
  const {m,n,high,low,highDealt,lowDealt,start,change,run,truth,pct}=countLesson();
  const sample=n>0&&!g.partial;
  const lesson=sample?
    '<h3>Estimated true count &nbsp; '+pretty(m.tc,2)+'</h3><p>'+truth+' Divide the '+(g.midShoe?'observed':'running')+' count by all unseen decks.</p>'+
    '<div class="formula">'+pretty(m.rc)+' ÷ '+m.left.toFixed(2)+' ≈ '+pretty(m.tc,2)+'</div>'+
    '<p>The same +3 spread across six decks means half an extra high card per deck. With one deck left, it means three.</p>'+
    '<h3>Which cards are unseen?</h3>'+
    [['High · 10, J, Q, K, A',high],['Middle · 7, 8, 9',n-high-low],['Low · 2 through 6',low]].map(([name,num])=>'<div class="row">'+name+'<b>'+num+' · '+pct(num)+'</b></div>').join('')+
    '<p>Both you and the dealer draw from this mix. A ten turns 11 into 21, but it busts a hard 16. The count can’t tell who gets the ten or who wins.</p>':
    '<h3>True count unavailable</h3><p>'+truth+'</p>';
  show('Read the count',(g.midShoe?'<h3>Joined mid-shoe</h3><p>You’ve recorded '+m.seen+' cards since joining. The '+n+' unseen cards include earlier discards and cards still to come. The dealer’s actual shoe depth and earlier count are unknown.</p>'+
    '<p>Vesper assumes a fair shuffle. It starts your observed count at zero and estimates the mix from the ranks you enter. Select New shoe when the dealer shuffles.</p>':'')+
    '<h3>This round &nbsp; '+change+'</h3>'+
    '<p>'+(cardList(g.r).length?'The running count '+(start===m.rc?'stayed at '+pretty(start):'went from '+pretty(start)+' to '+pretty(m.rc))+'.':'The count starts at '+pretty(start)+' this round.')+' A new round keeps the count. A shuffle resets it.</p>'+
    '<h3>'+(g.midShoe?'Observed':'Running')+' count &nbsp; '+pretty(m.rc)+'</h3><p>'+run+'</p>'+
    '<div class="formula">'+lowDealt+' low − '+highDealt+' high = '+pretty(m.rc)+'</div>'+
    '<p>Count each visible card once. A 2 through 6 adds 1. A 7, 8 or 9 changes nothing. A ten, face card or ace takes 1 away.</p>'+lesson+
    '<p class="note">'+(g.midShoe?'':'Joined late? Use Join mid-shoe below the keypad. ')+'If your entries are unreliable, Partial shoe pauses count estimates and uses Basic only.</p>'+
    '<button class="secondary" data-a="partial">'+(g.partial?'Resume count estimates':'Mark as partial shoe')+'</button>'+
    '<h3>How to read your plays</h3><p>Basic uses the usual mix of cards. True count estimates the balance of highs and lows, keeping the usual share of middle cards where possible. It treats each rank in a group equally. This is a model, not a published index chart.</p>'+
    '<p>Combined uses the same strategy calculation with the unseen ranks. The count is already reflected in those ranks. The difference from the next move is measured in chips per 100 one-chip hands. A close call means less than one chip separates them.</p>'+
    '<p class="note">Golden rule is your personal reminder. It does not change the calculations. <a target="_blank" rel="noopener" href="https://wizardofodds.com/games/blackjack/card-counting/high-low/">Hi-Lo method</a></p>')
}
function guide(){
  show('Basic strategy','<p>Rows show the player hand. Columns show the dealer upcard. The highlighted cell follows the active seat. A soft hand uses an ace worth 11.</p>'+
    '<h3>How to play a hand</h3><p>To hit, enter the next rank. To double or split, use the matching button before recording another card. Stand advances to the next hand. New round keeps the count.</p>'+
    '<h3>How the chart works</h3><p>The chart compares average returns using replacement draws and the selected rules. The active row adjusts for card count, splits and free hands. Other rows assume two initial cards. Read pairs on the Pairs tab first.</p>'+
    '<p class="note">The chart stays on Basic. Combined uses the remaining ranks. The outlined button follows Combined when available and Basic otherwise. The Golden Rule flashes separately and never changes the selected play. You can always choose another available action. Split aces draw once.</p>'+
    '<p class="note"><a target="_blank" rel="noopener" href="https://games.evolution.com/live-casino/live-blackjack/">Evolution rules</a> &nbsp; · &nbsp; <a target="_blank" rel="noopener" href="https://igamingfuture.com/live-dealer/free-bet-blackjack/strategy/">Free Bet strategy</a></p>')
}
function keys(){
  show('Keyboard controls','<p>Type one key per visible card. The gold dot follows the deal.</p>'+
    [['Ace','1 / A'],['Number cards','2 – 9'],['Ten','0 / T'],['Face cards','J / Q / K'],['Undo last step','U']].map(([n,k])=>'<div class="row">'+n+'<kbd>'+k+'</kbd></div>').join('')+
    '<p>First pass through the seats, dealer upcard, second pass through the seats. Enter more cards to hit. For other actions, the outlined button has keyboard focus. Press Enter to activate it, or Tab to move focus.</p>'+
    '<p class="note">Other cards records exposed cards outside the active hand. Resume returns to the same place. Use the arrows icon in the header for compact view.</p>'+
    '<p class="note">'+(unsaved?'Browser storage unavailable.':'Saved in this browser on this device. Use one tab per session.')+'</p>')
}
const commands={
  view:showInsight,
  coverage:coverageDetail,
  scores:scoreDetail,scoreReset:resetScores,
  inventory:v=>{inventoryView=v;drawOdds();fit()},
  peekClear:()=>{commit('peekClear');focusAction()},
  oddsInfo:()=>show('Next card odds',
    '<h3>Which card will I see?</h3><p>The arrow follows the next card entry. Before you choose a move, the draw row shows what a hit would do to the active hand. After you stand, the arrow moves to the next seat or the dealer flip. Dealer hole card is the card already face down. A new round assumes the same shoe until you select New shoe.</p>'+
    '<p>Each small total shows the hand that rank would make. BJ means a two-card blackjack. A bust refers to the hand in that row. The dealer row always shows the dealer’s outcome.</p>'+
    '<h3>How to read the three ranks</h3><p>Each percentage is the chance of that exact rank. The total is the chance of any of the ranks shown in that row. Tens, jacks, queens and kings are separate. Equal chances share a place. If more ranks tie than fit, the three shown follow keypad order.</p>'+
    '<h3>What does 72% coverage mean?</h3><p>Vesper adds ranks from most to least likely until their combined chance reaches at least 72%. A fresh shoe needs ten ranks. Tap either row’s total to see how each rank adds to the chance. The top three keep their own probabilities.</p>'+
    '<p>With a fair shuffle, each unseen card is equally likely. For example, 30 remaining queens among 400 unseen cards give a 7.50% chance of a queen. Hi-Lo summarizes those same cards, so counting it twice would distort the odds.</p>'+
    '<h3>Did the dealer check?</h3><p>Use Peek clear? after the dealer checks and rules out blackjack. Vesper assumes a clear check once a player acts under peek rules. Tap again to correct it. With an ace showing, a cleared peek rules out a ten-value hole card. The next draw accounts for the reserved card. Without that information both rows can match.</p>'+
    '<p class="note">Shoe includes the hidden card until it is revealed. In mid-shoe mode it also includes cards missed before joining. Exposed groups this round’s cards by hand. The forecast leaves the strategy recommendations unchanged.</p>'),
  explain,
  table:()=>table(),players:v=>table(+v,Math.min(+v,chosen('seatPick'))-1),
  seatPick:v=>table(chosen('players'),+v-1),
  seatApply:()=>saveSeats(chosen('players'),chosen('seatPick')-1),
  takeSeat:v=>saveSeats(g.cfg.seats,+v),
  rules:()=>rules(g.cfg),apply,history,keys,count:info,guide,undo,
  compact:()=>{mini=!mini;save();draw()},
  close:()=>modal.close(),tab:v=>{tab=v;fixed=true;draw()},
  join:joinMidShoe,joinZero:()=>startMidShoe(false),joinKeep:()=>startMidShoe(true),
  shoe:()=>show('Start a new shoe?','<p>'+(g.midShoe?'After a shuffle, this ends mid-shoe mode and starts a full count at zero.':'This resets all rounds and counts for this shoe.')+' Your game, seats and rules stay the same.</p>'+footer('reset','Start new shoe')),
  reset:()=>{snapshot(true);g=nextShoe(g.cfg,g.num+1);modal.close();save();fixed=false;alertKey='';draw();focusAction()},
  partial:()=>{modal.close();commit('partial')},
  next:()=>{if(!g.r.finished&&g.r.turn!=='dealer'&&opening(g.r))return show('Close an incomplete deal?','<p>The entered cards will stay in the count. If you missed cards, mark the shoe partial under Hi-Lo count.</p>'+footer('finish','Next round'));commit('next')},
  finish:()=>{modal.close();commit('next')}
};
function focusAction(){
  const action=document.querySelector('#actions .rec:enabled');
  if(action)action.focus({preventScroll:true});
  else if(document.querySelector('#actions button:enabled')){
    $('actions').tabIndex=-1;$('actions').focus({preventScroll:true})
  }
  else if(document.activeElement?.tagName==='BUTTON')document.activeElement.blur()
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-a]');if(!b||b.disabled)return;
  const {a,v}=b.dataset;
  if(commands[a])commands[a](v);else commit(a,v);
  if(!e.detail&&!modal.open&&['stand','double','split','card','undo','late','next'].includes(a))focusAction()
});
document.addEventListener('keydown',e=>{
  if(modal.open||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.repeat){if(e.key==='Enter'||e.key===' ')e.preventDefault();return}
  const k=e.key.toUpperCase(),v=k==='1'?'A':k==='0'||k==='T'?'10':k;
  if(k==='U'){e.preventDefault();undo();focusAction()}
  else if(ranks.includes(v)){e.preventDefault();commit('card',v);focusAction()}
});
draw();
if(unsaved)toast('Storage unavailable. Keep this tab open.');

