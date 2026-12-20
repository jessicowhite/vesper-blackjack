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
    def act(k):
        p.locator('button[data-a="'+k+'"]:visible').first.click()
    def clean():
        ev("localStorage.clear()")
        p.reload()
    def check(on,chart=None):
        assert ev("!!(comparison && document.querySelector('.goldActive'))")==on,p.inner_text('.advice')
        if on:
            assert p.inner_text('.goldActive b')=='Stand'
            assert ev("document.querySelector('#suggest strong').textContent===faces[comparison.a]")
            assert ev("(document.querySelector('#actions .rec')?.dataset.a||'hit')===({H:'hit',S:'stand',P:'split',FS:'split',D:'double',FD:'double',R:'late'}[comparison.a])")
        if chart:
            assert p.inner_text('#matrix .focus')==chart
    keys('T82');check(True,'H')
    assert ev('document.activeElement.id')=='actions'
    assert ev("document.querySelector('.goldActive').getAnimations().length")>0
    p.screenshot(path='work/gold.png')
    keys('A');check(True,'H')
    keys('2');check(False,'H')
    keys('U');check(True)
    p.keyboard.press('Enter');check(True);act('stand');check(False)
    keys('4');check(False)
    clean();keys('A82');check(True,'H')
    before=ev('metrics(g)')
    act('rules');p.uncheck('#goldenRule');act('apply')
    check(False,'H')
    p.reload();check(False,'H')
    assert ev('metrics(g)')==before
    act('rules');p.check('#goldenRule');act('apply')
    check(True,'H')
    clean();keys('686');check(True,'FS')
    p.keyboard.press('Enter');check(False)
    keys('6');check(True)
    act('stand');check(False)
    keys('7');check(True)
    act('stand')
    check(False)
    clean();keys('a6a');check(True,'FS');act('split');keys('2');check(False)
    clean();act('rules');p.select_option('#c_mode','classic');p.select_option('#c_seats','3');p.select_option('#c_me','1');act('apply')
    keys('T78926');check(False)
    assert p.inner_text('.goldActive b')=='Stand'
    keys('4');check(False,'H')
    act('stand');check(True)
    act('other');check(False);act('other');check(True)
    act('compact');check(True)
    p.emulate_media(reduced_motion='reduce')
    assert ev("document.querySelector('.goldActive').getAnimations().length")==0
    assert not errors,errors
    print('Golden rule - passed for hard, soft, pairs, splits, seats, toggle, keyboard, undo, partial deal, dealer, compact, reduced motion.')
    b.close()
