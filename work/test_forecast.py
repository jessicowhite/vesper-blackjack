from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome",headless=True)
    p=b.new_page(viewport=dict(width=1280,height=720))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(sys.argv[1] if len(sys.argv)>1 else Path('outputs/Vesper.html').resolve().as_uri())
    p.set_default_timeout(3000)
    ev=p.evaluate
    act=lambda a:p.locator('[data-a="'+a+'"]:visible').first.click()
    keys=p.keyboard.type
    assert 'All 13 tied' in p.inner_text('#predictions')
    assert p.locator('.coverCards b').count()==10
    assert '76.92%' in p.inner_text('.coverTop') and '23.08%' in p.inner_text('.coverRest')
    assert ev("""()=>{
      const exact=rankCoverage([{rank:'A',w:72},{rank:'2',w:28}]);
      return exact.inside.length===1&&exact.p===0.72&&rankCoverage([])===null;
    }""")
    p.locator('.coverageBox').click()
    assert p.locator('dialog tbody tr').count()==13
    assert p.inner_text('dialog tr.boundary th')=='10'
    act('close')
    p.locator('[data-v="shoe"]').click()
    assert p.locator('.stocks b').count()==13
    p.locator('[data-v="coverage"]').click()
    act('other');keys('A23456789TJKQ'*4+'A23456789TJQ'+'23456789TJQ'+'3456789TJQ'+'3456789');act('other')
    keys('4A6')
    assert p.locator('.hole .pick').count()==3
    assert p.locator('.hole .pick b').all_text_contents()==p.locator('.draw .pick b').all_text_contents()
    assert p.locator('.draw.current').count()==1
    act('peekClear')
    p.locator('.hole .oddsMore').click()
    assert p.locator('dialog tbody tr').count()==9
    assert ev("document.querySelector('.boundary th').textContent===rankCoverage(cardOdds(g).hole).inside.at(-1).rank")
    act('close')
    p.locator('.draw .oddsMore').click()
    assert p.locator('dialog tbody tr').count()==13
    p.screenshot(path='work/coverage-modal.png')
    act('close')
    assert all(x not in ('10','J','Q','K') for x in p.locator('.hole .pick b').all_text_contents())
    assert p.inner_text('.hole .picks')!=p.inner_text('.draw .picks')
    p.screenshot(path='work/odds.png')
    for w,h in [(1280,720),(1024,768),(390,844),(360,740),(320,650),(1920,1080)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(75)
        print(w,ev('[document.body.scrollWidth,document.querySelector("#next").getBoundingClientRect().bottom]'))
        assert ev('document.body.scrollWidth<=innerWidth')
        assert ev('Array.from(document.querySelectorAll(".pick")).every(b=>b.scrollWidth<=b.clientWidth+1)')
        if w==390:p.screenshot(path='work/oddsmob.png',full_page=True)
    p.set_viewport_size(dict(width=1366,height=768))
    p.reload()
    assert p.get_attribute('.peek','aria-pressed')=='true'
    keys('u')
    assert p.get_attribute('.peek','aria-pressed')=='false'
    act('stand')
    assert p.locator('.hole.current').count()==1
    assert 'Dealer flip' in p.inner_text('.coverTop')
    assert p.locator('.coverCards b').all_text_contents()==ev('rankCoverage(cardOdds(g).hole).inside.map(x=>x.rank)')
    assert p.locator('.draw .projection').count()==0
    assert p.get_attribute('.peek','aria-pressed')=='true'
    keys('9')
    assert 'Revealed' in p.inner_text('.hole')
    act('next')
    assert p.locator('.hole .pick').count()==0
    p.locator('[data-v="basic"]').click()
    assert p.is_visible('#matrix')
    act('guide');act('close')
    act('compact')
    p.screenshot(path='work/oddsmini.png')
    assert p.is_visible('#predictions')
    assert not p.is_visible('#matrix')
    act('compact')
    p.locator('[data-v="odds"]').click()
    act('oddsInfo');act('close')
    act('count');act('partial')
    assert p.locator('.pick').count()==0
    assert p.locator('.coverageBox').count()==0
    keys('u')
    assert p.locator('.pick').count()==3
    act('shoe');act('reset')
    assert '416 unseen' in p.inner_text('#inventory')
    keys('T82')
    assert p.locator('.draw .projection').all_text_contents()==['→ 13','→ 15','→ 16']
    assert p.locator('.hole .projection').all_text_contents()==['Soft 19','→ 11','→ 12']
    p.locator('[data-v="seen"]').click()
    assert p.locator('.exposures b').count()==3
    act('compact')
    p.locator('.draw .oddsMore').click()
    assert p.is_visible('dialog .distribution')
    act('close')
    for w,h in [(1280,720),(390,844),(360,740)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(80)
        assert ev('document.body.scrollWidth<=innerWidth')
        assert ev('Math.abs(document.querySelector("#dealer .card").getBoundingClientRect().top-document.querySelector("#seats .card").getBoundingClientRect().top)<2')
        assert ev('document.querySelector("#pad").getBoundingClientRect().bottom<=innerHeight')
    act('stand')
    keys('6')
    assert 'Dealer draw' in p.inner_text('.draw.current')
    assert p.locator('.draw .projection').all_text_contents()==['→ 15','→ 17','→ 18']
    keys('8')
    assert 'Next round' in p.inner_text('.draw.current')
    assert p.locator('#predictions .projection').count()==0
    assert not errors,errors
    print('Passed forecast, peek, keyboard, undo, persistence, exposed, partial, shuffle, views and mobile checks.')
