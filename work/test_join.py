"""Exercise the local build or pass the URL of a deployed Vesper site."""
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
    def state():
        return ev('JSON.stringify(g)')
    original=state()
    act('join')
    assert ev('g.midShoe&&!g.partial&&metrics(g).tc===0&&!modal.open')
    assert p.locator('.draw .pick').count()==3
    assert '8.00 decks unseen' in p.inner_text('#stats')
    keys('566')
    assert ev("metrics(g).rc===3&&metrics(g).tc===3/(8-3/52)&&comparison.a==='FD'")
    assert 'Observed count' in p.inner_text('#stats')
    assert ev('comparison.n===413&&cardOdds(g).n===413')
    assert p.locator('.coverageBox').count()==1
    p.screenshot(path='work/mid-shoe.png')
    for w,h in [(1920,1080),(1280,720),(1024,768),(414,896),(390,844),(360,740),(320,650)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(75)
        assert ev('document.body.scrollWidth<=innerWidth')
        assert ev('Array.from(document.querySelectorAll(".entrybottom button")).every(b=>b.scrollWidth<=b.clientWidth+1)')
        if w>=981:assert ev("document.querySelector('#next').getBoundingClientRect().bottom<=innerHeight")
    p.set_viewport_size(dict(width=390,height=844))
    act('compact')
    p.screenshot(path='work/mid-phone.png')
    act('join')
    assert p.is_visible('dialog [data-a="count"]')
    act('count')
    assert 'earlier discards' in p.inner_text('dialog')
    act('close')
    act('compact')
    p.set_viewport_size(dict(width=1280,height=720))
    saved=state()
    p.reload()
    assert state()==saved
    p.keyboard.press('Enter')
    if not ev('g.r.hands[0][0].double'):act('double')
    keys('K49')
    assert ev('g.r.finished')
    before=ev('metrics(g)')
    act('next')
    assert ev('g.midShoe') and ev('metrics(g)')==before
    saved=state()
    act('shoe');act('reset')
    assert ev('!g.midShoe&&!g.partial&&metrics(g).seen===0&&g.cfg.decks===8')
    keys('u')
    assert state()==saved
    act('join');act('joinZero')
    assert ev('g.midShoe&&metrics(g).seen===0&&!g.history.length')
    keys('u')
    assert state()==saved
    fresh()
    act('table');p.locator('[data-a="players"][data-v="3"]').click()
    p.locator('[data-a="seatPick"][data-v="2"]').click()
    act('seatApply')
    keys('2578')
    act('count');act('partial')
    partial=state()
    act('join');act('close')
    assert state()==partial
    act('join');act('joinKeep')
    assert ev("g.midShoe&&!g.partial&&g.cfg.seats===3&&g.cfg.me===1&&metrics(g).seen===4&&g.r.turn==='0:0'")
    keys('u')
    assert state()==partial
    act('join');act('joinZero')
    assert ev('g.midShoe&&g.cfg.me===1&&g.cfg.seats===3&&metrics(g).seen===0')
    fresh()
    act('join')
    keys('u')
    assert state()==original
    act('join');act('other');keys('2345623'+'789'*15);act('other')
    assert ev('metrics(g).tc===1&&metrics(g).left===7&&metrics(g).rc===7')
    assert ev('cardOdds(g).n===364')
    assert not errors,errors
    print('Mid-shoe start, active forecasts, keyboard, persistence, shuffle, undo, partial recovery, seats and screen sizes passed.')
    browser.close()
