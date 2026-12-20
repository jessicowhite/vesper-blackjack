from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True)
    p=b.new_page(viewport=dict(width=1366,height=768))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(Path('outputs/Vesper.html').resolve().as_uri())
    p.set_default_timeout(3000)
    ev=p.evaluate
    keys=p.keyboard.type
    def act(k,v=None):
        p.locator('button[data-a="'+k+'"]'+('' if v is None else '[data-v="'+str(v)+'"]')+':visible').first.click()
    def clean():
        ev("localStorage.clear()")
        p.reload()
    def snap(name):
        path='work/'+name+'.png'
        p.screenshot(path=path,full_page=True)
        im=Image.open(path)
        if im.width>1050: im.resize((1050,round(im.height*1050/im.width))).save(path)
    keys('566')
    assert ev("metrics(g).rc===3&&comparison.a==='FD'&&comparison.make21===128&&comparison.n===413")
    assert '+0.38' in p.inner_text('#stats')
    snap('plus')
    act('explain');snap('justification');act('close')
    act('count');assert '3 low' in p.inner_text('dialog');act('partial')
    assert ev("comparison===null&&g.partial") and 'Partial' in p.inner_text('#compare')
    act('count');act('partial')
    act('double');keys('K4');keys('7')
    before=ev('metrics(g)')
    act('next')
    assert ev('metrics(g)')==before
    assert ev("countLesson().start===metrics(g).rc")
    clean()
    keys('J8Q')
    assert ev("metrics(g).rc===-2&&comparison.a==='S'&&countLesson().low===160&&countLesson().high===158")
    act('compact');snap('smallview')
    clean()
    keys('4')
    act('table');act('players',6);act('seatPick',4);snap('setup');act('seatApply')
    assert ev("g.r.turn==='1:0'&&g.cfg.me===3&&g.cfg.seats===6&&metrics(g).rc===1")
    keys('79A28T95A568')
    assert ev("g.r.turn==='0:0'&&g.r.hands[3][0].cards.join('')==='A5'")
    before=ev('metrics(g)')
    act('takeSeat',0)
    assert ev('g.cfg.me===0&&comparison!==null') and ev('metrics(g)')==before
    act('table');act('players',2)
    assert 'Start next round' in p.inner_text('dialog')
    act('seatApply')
    assert ev("g.history.length===1&&g.cfg.seats===2") and ev('metrics(g)')==before
    keys('u')
    assert ev("g.history.length===0&&g.cfg.seats===6")
    clean()
    act('rules');p.select_option('#c_mode','classic');act('apply')
    keys('TT6')
    assert ev("comparison.a==='H'&&comparison.chartAct==='H'")
    act('other');keys('23456'*4);act('other')
    assert ev("comparison.a==='S'&&comparison.chartAct==='H'&&comparison.bust===249&&comparison.n===393")
    snap('switch')
    act('explain');snap('reason');act('close')
    clean()
    keys('T82');assert ev("personalStand('0:0')&&comparison.a==='H'")
    assert ev("!document.querySelector('#actions .rec') && document.querySelector('.goldActive b').textContent==='Stand'")
    act('explain');assert 'personal rule' in p.inner_text('dialog')
    act('close')
    for width,height in [(1366,768),(1080,720),(360,740)]:
        p.set_viewport_size(dict(width=width,height=height))
        p.wait_for_timeout(120)
        assert ev('document.body.scrollWidth<=innerWidth')
        assert ev("document.querySelector('#dealer .card').clientWidth>40")
    assert not errors,errors
    print('Passed count math, free bet, partial mode, fresh rounds, quick seats, undo, full shoe, decision changes, golden rule and resizing.')
    b.close()
