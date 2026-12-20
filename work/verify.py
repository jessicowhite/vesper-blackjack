from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True)
    p=b.new_page(viewport=dict(width=1366,height=768))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(Path('outputs/Vesper.html').resolve().as_uri())
    p.set_default_timeout(2500)
    def snap(name):
        path='work/'+name+'.png'
        p.screenshot(path=path,full_page=True)
        im=Image.open(path)
        if im.width>1050: im.resize((1050,round(im.height*1050/im.width))).save(path)
    def act(k):
        p.locator('button[data-a="'+k+'"]:visible').first.click()
    ev=p.evaluate
    keys=p.keyboard.type
    def state():
        return ev('[g.r.turn,metrics(g).seen,metrics(g).rc,document.querySelector("#suggest strong").textContent]')
    def expect(*v):
        s=state()
        assert list(v)==s[:len(v)],(s,v)
    def clean():
        ev("localStorage.clear()")
        p.reload()
    def seats(n,me=0):
        act('rules');p.select_option('#c_mode','classic');p.select_option('#c_seats',str(n));p.select_option('#c_me',str(me));act('apply')
    snap('updated')
    keys('1');expect('dealer',1,-1)
    keys('8');expect('0:0',2,-1)
    keys('5');expect('0:0',3,0,'Hit')
    assert ev("document.querySelector('#matrix .focus').textContent")=='H'
    snap('soft')
    keys('t');expect('0:0',4,-1,'Hit')
    keys('u');expect('0:0',3,0,'Hit')
    keys('4');expect('0:0',4,1,'Stand')
    act('stand');expect('dealer',4,1)
    keys('Q');expect('dealer',5,0,'Round complete')
    act('next');expect('0:0',5,0,'First card')
    keys('U');expect('dealer',5,0,'Round complete')
    act('next');keys('585');expect('0:0',8,2,'Free double')
    act('double');keys('K');expect('dealer',9,1)
    keys('UU');expect('0:0',8,2,'Free double')
    act('split');expect('0:0',8,2,'Split hand')
    keys('3');act('stand');expect('0:1',9,3,'Split hand')
    keys('j');expect('0:1',10,2)
    snap('split')
    act('stand');keys('9');expect('dealer',11,2,'Round complete')
    act('other');keys('20');act('other');expect('dealer',13,2,'Round complete')
    act('count');act('partial');assert ev('metrics(g).tc===null')
    p.reload();expect('dealer',13,2)
    act('shoe');act('reset');expect('0:0',0,0)
    keys('U');expect('dealer',13,2)
    print('Heads up, undo, shared, free splits, count persistence OK',flush=True)
    clean();seats(6,3)
    for i,c in enumerate('879A28095A568'):
        assert state()[0]==('dealer' if i==6 else str(i%7)+':0'),(i,state())
        keys(c)
    expect('0:0',13,1,'Stand')
    assert ev('g.r.hands.map(h=>h[0].cards)')==[['8','9'],['7','5'],['9','A'],['A','5'],['2','6'],['8','8']]
    snap('sixnew')
    for i in range(5):
        assert state()[0]==str(i)+':0'
        act('stand')
    act('split');keys('Q');act('stand');keys('3')
    snap('sixsplit')
    act('double');keys('0');expect('dealer',16,0)
    keys('6');expect('dealer',17,1,'Dealer hits')
    keys('5');expect('dealer',18,2,'Round complete')
    act('history');assert 'Seat 6 B' in p.inner_text('dialog');act('close')
    print('Six-seat deal order, totals, split, double and dealer OK',flush=True)
    clean();keys('a6A');act('split');keys('kq');expect('dealer',5,-3)
    keys('A');expect('dealer',6,-4,'Round complete')
    act('next');keys('2T22222');expect('dealer',13,1)
    assert ev('status(g.r.hands[0][0],g.cfg)')=='Six-card Charlie'
    keys('066');expect('dealer',14,0,'Round complete')
    clean();keys('284');act('compact');snap('compact')
    act('compact')
    for width,height in [(1920,1080),(1536,864),(1280,720),(1024,768),(768,1000),(390,844)]:
        p.set_viewport_size(dict(width=width,height=height))
        p.wait_for_timeout(80)
        print(width,ev('[document.body.scrollWidth,document.body.scrollHeight,document.querySelector("#next").getBoundingClientRect().bottom]'))
        assert ev('document.body.scrollWidth<=innerWidth')
        assert ev("document.querySelector('.seal').getBoundingClientRect().bottom < document.querySelector('#seats').getBoundingClientRect().top")
    p.set_viewport_size(dict(width=1440,height=850))
    clean();keys('K0Q');expect('0:0',3,-3,'Stand')
    p.keyboard.press('Enter');keys('T')
    expect('dealer',4,-4,'Round complete')
    p.keyboard.press('Enter');keys('868');expect('0:0',7,-3,'Free split')
    p.keyboard.press('Enter');expect('0:0',7,-3,'Split hand')
    keys('k');p.keyboard.press('Enter');keys('q');p.keyboard.press('Enter')
    expect('dealer',9,-5);keys('a');expect('dealer',10,-6,'Round complete')
    p.keyboard.press('Enter');keys('465');expect('0:0',13,-3,'Free double')
    p.keyboard.press('Enter');keys('0');expect('dealer',14,-4)
    print('Keyboard actions and reference K-Q / 10-10 count of -4 OK')
    clean();seats(7,6)
    keys('888888868888888')
    for i in range(7):
        expect(str(i)+':0')
        p.keyboard.press('Enter');keys('t');p.keyboard.press('Enter');keys('k');p.keyboard.press('Enter')
    expect('dealer',29,1-14)
    snap('seven')
    assert not errors,errors
    print('Split aces, soft 17, Six Card Charlie, viewport layout OK')
    b.close()
