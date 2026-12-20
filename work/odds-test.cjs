// node work/odds-test.cjs [path to a simulator run.json]
const fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync('outputs/Vesper.html','utf8');
const engine=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const {shoe,preset,cardOdds,ranks,change}=new Function(engine+';return {shoe,preset,cardOdds,ranks,change}')();
const at=(rows,x)=>rows.find(z=>z.rank===x)?.p||0;
const near=(a,b)=>assert(Math.abs(a-b)<1e-12,a+' != '+b);
const verify=list=>{
  near(list.reduce((s,x)=>s+x.p,0),1);
  list.forEach(({p},i)=>assert(p>0&&(!i||p<=list[i-1].p)));
};
const fresh=shoe(preset('free'));
assert.equal(cardOdds(fresh).hole.length,0);
for(const x of ranks)near(at(cardOdds(fresh).draw,x),1/13);
fresh.partial=true;
assert.equal(cardOdds(fresh).draw.length,0);
for(const up of ['A','K']){
  const state=shoe(preset('classic'));
  for(const card of ['4',up,'6'])assert(change(state,'card',card));
  const raw=cardOdds(state);
  assert.deepEqual(raw.draw,raw.hole);
  assert(change(state,'peekClear'));
  const peek=cardOdds(state);
  verify(peek.draw); verify(peek.hole);
  // Independent check by enumerating possible ordered hole/draw pairs.
  const cards=ranks.flatMap((x,i)=>Array(peek.counts[i]).fill(x));
  const holes={},draws={};let total=0;
  cards.forEach((h,i)=>{
    if(up==='A'?['10','J','Q','K'].includes(h):h==='A')return;
    cards.forEach((d,j)=>{
      if(i===j)return;
      holes[h]=(holes[h]||0)+1;draws[d]=(draws[d]||0)+1;total++;
    });
  });
  for(const x of ranks){
    near(at(peek.draw,x),(draws[x]||0)/total);
    near(at(peek.hole,x),(holes[x]||0)/total);
  }
  assert(change(state,'stand'));
  assert(change(state,'card','8'));
  assert.equal(cardOdds(state).hole.length,0);
}
const short=shoe(preset('free'));
short.r.other=ranks.flatMap(x=>Array(x==='5'?31:32).fill(x));
near(at(cardOdds(short).draw,'5'),1);
short.r.other.push('5');
assert.equal(cardOdds(short).draw.length,0);
console.log('Fresh, partial and exhausted shoes, both peek rules and dealer reveal passed.');
if(!process.argv[2])process.exit(0);
const saved=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const shoes=new Map(saved.shoes.map(s=>[s.shoe,s.deck.split(' ')]));
const stats={};
function record(label,list,actual){
  verify(list);
  const top=list.slice(0,3);
  const s=stats[label]??={cases:0,correct:0,expected:0};
  assert(at(list,actual)>0);
  s.cases++;
  s.correct+=Number(top.some(x=>x.rank===actual));
  s.expected+=top.reduce((v,x)=>v+x.p,0);
}
let step=0;
for(const r of saved.rounds){
  const deck=shoes.get(r.shoe),g=shoe(saved.cfg);
  // Freeze prior shoe history. The hidden card and upcoming draws stay out of g.
  g.r.other=deck.slice(0,r.start);
  let cursor=r.start;
  for(let i=0;i<3;i++)assert(change(g,'card',deck[cursor++]));
  const forecast=cardOdds(g);
  record('opening hole',forecast.hole,deck[cursor++]);
  let hand='Main';
  while(saved.combinedLog[step]?.round===r.round){
    const d=saved.combinedLog[step++];
    if(d.hand!==hand){
      assert(change(g,'card',deck[cursor++]));hand=d.hand;
    }
    if(g.r.dealer[0]==='A')g.r.peekClear=true; // Player action follows a negative ace peek.
    const o=cardOdds(g);
    assert.equal(o.n,deck.length-cursor+1);
    if(d.played==='H'){
      assert.equal(d.drawn,deck[cursor]);
      record('hit',o.draw,d.drawn);
      assert(change(g,'card',deck[cursor++]));
    }else if(['FD','D'].includes(d.played)){
      assert(change(g,'double'));assert(change(g,'card',deck[cursor++]));
    }else assert(change(g,({FS:'split',P:'split',S:'stand'})[d.played]));
  }
}
assert.equal(step,saved.combinedLog.length);
console.table(stats);
