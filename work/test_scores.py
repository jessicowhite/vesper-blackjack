"""Check forecast scoring on the local build, or pass the URL of a deployed Vesper site."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    p=browser.new_page(viewport=dict(width=1280,height=720))
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.goto(sys.argv[1] if len(sys.argv)>1 else Path('outputs/Vesper.html').resolve().as_uri())
    p.set_default_timeout(3500)
    ev=p.evaluate
    keys=p.keyboard.type
    def act(a):
        p.locator('button[data-a="'+a+'"]:visible').first.click()
    def fresh():
        ev('localStorage.clear()')
        p.reload()
    def calls():
        return ev('(g.r.calls||[])')
    def total():
        return ev('scoreTotal(scores())')
    def near(a,b):
        assert abs(a-b)<1e-9,(a,b)
    def shown():
        """The forecast on screen for the next card entry."""
        return p.locator('#predictions .current .pick b').all_text_contents()
    def wide():
        return p.locator('.coverCards b').all_text_contents()
    def tab():
        p.locator('[data-a="inventory"][data-v="scores"]').click()

    # The saved forecast is the one that was on screen before the card.
    assert total()['n']==0
    for card,to in [('8','you'),('K','up'),('2','you')]:
        top,cover=shown(),wide()
        keys(card)
        last=calls()[-1]
        assert (last['card'],last['to'],last['top'],last['wide'])==(card,to,top,cover),(last,top,cover)
    # Worked by hand: 8 decks, ties in keypad order, ten ranks needed for 72%.
    t=total()
    assert (t['n'],t['top'],t['wide'])==(3,1,2),t
    near(t['topP'],3/13+96/415+96/414)
    near(t['wideP'],10/13+320/415+320/414)
    near(calls()[1]['p'],32/415)

    # Undo removes the score. Entering the card again counts it once.
    before=total()
    keys('u')
    assert total()['n']==2 and total()['top']==0
    keys('2')
    assert total()==before

    # Dealer flips and dealer draws are scored apart, from the matching forecast.
    act('stand')
    top=shown()
    assert top==ev('cardOdds(g).hole.slice(0,3).map(x=>x.rank)')
    keys('5')
    assert calls()[-1]['to']=='flip' and calls()[-1]['top']==top
    top=shown()
    keys('3')
    assert calls()[-1]['to']=='draw' and calls()[-1]['top']==top
    assert ev('g.r.finished') and total()['n']==5
    # A finished round takes no card and adds no score.
    keys('4')
    assert total()['n']==5
    act('next')
    assert total()['n']==5
    saved=total()
    p.reload()
    assert total()==saved

    # A cleared ace peek rules out tens. A ten that turns up anyway is a miss.
    fresh();keys('9A7');act('stand')
    assert not set(shown())&{'10','J','Q','K'}
    keys('K')
    last=calls()[-1]
    assert last['to']=='flip' and last['p']==0 and 'K' not in last['top']+last['wide']

    # Rejected cards, Other cards and a partial shoe are not scored.
    fresh();keys('TK8')
    n=total()['n']
    keys('5')
    assert ev('metrics(g).seen')==3 and total()['n']==n
    act('other');keys('234');act('other')
    assert ev('metrics(g).seen')==6 and total()['n']==n
    act('count');act('partial')
    act('stand');keys('6')
    assert ev('metrics(g).seen')==7 and total()['n']==n

    # Seats: yours, everyone else's.
    fresh();act('table');p.locator('[data-a="players"][data-v="3"]').click()
    p.locator('[data-a="seatPick"][data-v="2"]').click();act('seatApply')
    keys('2578346')
    assert [c['to'] for c in calls()]==['seat','you','seat','up','seat','you','seat']

    # Totals carry across a new shoe, a table change and a rule change. Undo restores each.
    fresh();keys('8K2')
    three=total()
    for change in ('shoe','join','decks'):
        if change=='shoe':act('shoe');act('reset')
        elif change=='join':act('join');act('joinZero')
        else:act('rules');p.select_option('#c_decks','6');act('apply')
        assert ev('metrics(g).seen')==0 and total()==three,change
        keys('A')
        assert total()['n']==4 and total()['top']==2
        keys('u')
        assert total()==three
        keys('u')
        assert ev('metrics(g).seen')==3 and total()==three
    act('shoe');act('reset');keys('A');act('shoe');act('reset');keys('A')
    assert total()['n']==5 and total()['top']==3
    p.reload()
    assert total()['n']==5

    # A session saved by an earlier version opens and starts scoring from here.
    fresh();keys('8K2')
    ev("""()=>{
      const old=structuredClone({g,back,mini,goldenRule});
      delete old.g.past;delete old.g.r.calls;
      old.back.forEach(b=>{delete b.r.calls});
      window.old=JSON.stringify(old);
      localStorage.setItem('vesper-table-v1',window.old);
    }""")
    p.reload()
    assert ev('metrics(g).seen')==3 and total()['n']==0
    tab()
    assert 'Enter a card' in p.inner_text('#inventory')
    keys('4')
    assert total()['n']==1
    keys('uu')
    assert ev('metrics(g).seen')==2 and total()['n']==0

    # Plays and forecasts never read the scores.
    fresh();keys('T62')
    assert ev("""()=>{
      const read=()=>JSON.stringify([compareHand(g,g.r.hands[0][0]),cardOdds(g),suggestion(),options(g),countPlay()]);
      const scored=read(),calls=g.r.calls;
      delete g.r.calls;const plain=read();
      g.r.calls=calls;g.past={you:{n:9999,top:9999,topP:1,wide:0,wideP:1}};const skewed=read();
      delete g.past;
      return calls.length===3&&scored===plain&&plain===skewed;
    }""")

    # What the tab says.
    fresh();tab()
    assert 'Enter a card' in p.inner_text('#inventory')
    keys('8')
    assert 'Last scored 8' in p.inner_text('.scoreBox') and 'in wide list' in p.inner_text('.scoreBox')
    keys('K')
    assert 'missed' in p.inner_text('.scoreBox')
    keys('2')
    text=p.inner_text('.scoreBox')
    assert 'in top three' in text
    for part in ('1 / 3','33.3%','23.1%','2 / 3','66.7%','77.1%'):
        assert part in text,(part,text)

    # The breakdown splits by recipient and lists mid-shoe results on their own.
    act('stand');keys('58')
    p.locator('.scoreBox').click()
    assert p.locator('dialog .scoreTable').count()==1
    rows=p.locator('dialog .scoreTable tbody tr').all_inner_texts()
    assert [r.split('\t')[0] for r in rows]==['You','Dealer upcard','Dealer flip','Dealer draw','Total'],rows
    assert [r.split('\t')[1] for r in rows]==['2','1','1','1','5'],rows
    assert 'Too few cards' in p.inner_text('dialog')
    act('close')
    act('join');act('joinZero');keys('9')
    p.locator('.scoreBox').click()
    assert p.locator('dialog h3').all_inner_texts()==['Full shoe','Joined mid-shoe']
    assert p.locator('dialog .scoreTable').count()==2
    p.screenshot(path='work/scores-modal.png')

    # Reset clears the scores and keeps the cards. Undo brings the scores back.
    held=total();seen=ev('metrics(g).seen')
    act('scoreReset')
    assert not ev('modal.open') and total()['n']==0 and ev('metrics(g).seen')==seen
    keys('u')
    assert total()==held and ev('metrics(g).seen')==seen

    # 400 cards at 25% give about four points of normal variation. Long runs never round to zero.
    assert ev('scoreMargin({n:400,topP:100})')=='4.2'
    assert ev('scoreMargin({n:40000,topP:10000})')=='0.4'

    # The tab and breakdown fit every supported screen, including a long session.
    ev("()=>{for(const k of ['you','seat','up','flip','draw','mid-you','mid-seat','mid-up','mid-flip','mid-draw'])g.past[k]={n:4321,top:1111,topP:1108.2,wide:3333,wideP:3344.4};draw()}")
    for w,h in [(1920,1080),(1366,768),(1280,720),(1024,768),(414,896),(390,844),(360,740),(320,650)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(75)
        assert ev('document.body.scrollWidth<=innerWidth'),w
        assert ev('Array.from(document.querySelectorAll(".scoreBox,.scoreBox *,.stockHead button")).every(b=>b.scrollWidth<=b.clientWidth+1||getComputedStyle(b).display==="inline")'),w
        if w>=981:assert ev("document.querySelector('#next').getBoundingClientRect().bottom<=innerHeight"),w
        p.screenshot(path='work/scores-'+str(w)+'.png')
        p.locator('.scoreBox').click()
        assert ev('modal.scrollWidth<=modal.clientWidth+1'),w
        if w in (1280,360):p.screenshot(path='work/scores-modal-'+str(w)+'.png')
        act('close')
    assert not errors,errors
    print('Saved forecasts, scoring, undo, carry-over, reset, older sessions, unchanged plays and screen sizes passed.')
    browser.close()
