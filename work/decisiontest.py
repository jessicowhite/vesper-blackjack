from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True)
    p=b.new_page(viewport=dict(width=1280,height=720))
    p.set_default_timeout(3000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.goto(Path('outputs/Vesper.html').resolve().as_uri())
    ev=p.evaluate
    keys=p.keyboard.type
    def clean():
        ev('localStorage.clear()')
        p.reload()
    def act(a):
        p.locator('[data-a="'+a+'"]:visible').first.click()
    def classic():
        clean()
        act('rules')
        p.select_option('#c_mode','classic')
        act('apply')
    def check():
        state=ev('''()=>{
          const c=comparison;
          const best=Math.max(...Object.values(c.values))
          return [c.chartAct,c.tcAct,c.a,c.gap,metrics(g).tc,best===c.values[c.a],document.querySelector('.callout strong').textContent===faces[c.a].toUpperCase(),document.querySelector('.playSources b').textContent===faces[c.chartAct],document.querySelector('.playSources div:nth-child(2) b').textContent===faces[c.tcAct]]
        }''')
        print(state)
        assert all(state[5:])
        return state
    classic()
    keys('TT6')
    act('other')
    keys('2345623456')
    act('other')
    assert check()[:3]==['H','S','S']
    assert 'Close call' in p.inner_text('#countPlay')
    p.screenshot(path="work/tiny.png")
    assert p.locator('#actions .rec').get_attribute('data-a')=='stand'
    keys('uu')
    act('other')
    check()
    act('count')
    act('partial')
    assert ev("!comparison&&!document.querySelector('#countPlay .returnLine')")
    assert 'Basic only' in p.inner_text('#countPlay')
    for cards in ['T86','A85','K8K','686','566']:
        clean()
        keys(cards)
        act('other')
        d,n=ev('[-3-metrics(g).rc,36-metrics(g).seen]')
        keys(('T' if d<0 else '2')*abs(d)+('789'*11)[:n-abs(d)])
        act('other')
        check()
        assert abs(ev("metrics(g).tc")+0.4105263158)<0.0001
        if cards=='686':
            assert ev("comparison.a==='FS' && document.querySelector('#actions .rec').dataset.a==='split'")
            assert p.inner_text('.goldActive b')=='Stand'
        if cards=='566':
            p.screenshot(path='work/plus3sample.png')
    for w,h in [(1280,720),(1366,768),(1536,864),(1440,900),(1920,1080),(1024,768),(390,840)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(110)
        sizes=ev("[document.body.scrollWidth,document.querySelector('#next').getBoundingClientRect().bottom]")
        print(w,h,sizes)
        assert sizes[0]<=w and (w<981 or sizes[1]<=h)
    assert not errors,errors
    b.close()
