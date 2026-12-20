from pathlib import Path
root=Path(__file__).resolve().parent
read=lambda name:(root/name).read_text('utf8')
html=read('index.html').replace('/*STYLE*/',read('style.css')).replace('/*ENGINE*/',read('engine.js')).replace('/*APP*/',read('app.js')+'\n'+read('controls.js'))
(root.parent/'outputs'/'Vesper.html').write_text(html,encoding='utf8')
