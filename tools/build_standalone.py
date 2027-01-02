#!/usr/bin/env python3
# Genera darkhead-standalone.html: DarkHead en un solo archivo (BassHead con su bajo real, sh-core e iconos dentro).
# Los sonidos de batería no caben en un archivo: la versión de un archivo los pide a https://sampledhead-dot.github.io/darkhead/sonidos/
# Uso: python3 tools/build_standalone.py   (desde la raíz del repo darkhead)
import base64, re, os
def uri(p): return 'data:image/png;base64,' + base64.b64encode(open(p, 'rb').read()).decode()
html = open('index.html', encoding='utf-8').read()
def inline(src):
    js = open(src, encoding='utf-8').read()
    return '<script>\n' + js.replace('</script', '<\\/script') + '\n</script>'
html = html.replace('<script src="basshead/basshead.js"></script>', inline('basshead/basshead-bajos.js') + '\n' + inline('basshead/basshead.js'))
# el código del máster va como texto: la página lo convierte en módulo del AudioWorklet
html = html.replace('<script src="darkhead.js">', '<script type="text/plain" id="masterdsp">\n' + open('master-dsp.js', encoding='utf-8').read().replace('</script', '<\\/script') + '\n</script>\n<script type="text/plain" id="rackdsp">\n' + open('rack-dsp.js', encoding='utf-8').read().replace('</script', '<\\/script') + '\n</script>\n<script type="text/plain" id="maqjs">\n' + open('maquinas.js', encoding='utf-8').read().replace('</script', '<\\/script') + '\n</script>\n<script src="darkhead.js">', 1)
for s in ['sh-core.js', 'dh-core.js', 'rack-dsp.js', 'dh-mvfx.js', 'dh-inst.js', 'dh-sinte.js', 'dh-gen.js', 'dh-ia.js', 'dh-mix.js', 'dh-master-presets.js', 'dh-bandas.js', 'dh-ritmos.js', 'dh-loop.js', 'dh-song.js', 'dh-fuse.js', 'dh-tab.js', 'dh-tabout.js', 'dh-oido.js', 'dh-import.js', 'dh-pdf.js', 'dh-groove.js', 'dh-batab.js', 'dh-num.js', 'dh-foto.js', 'dh-car.js', 'dh-letras.js', 'dh-riff.js', 'dh-riff-ui.js', 'dh-sync.js', 'dh-cancion.js', 'dh-mov.js', 'dh-bib.js', 'dh-move.js', 'dh-movesint.js', 'dh-live-tpl.js', 'dh-live.js', 'dh-racks.js', 'dh-open.js', 'darkhead.js']:
    html = html.replace('<script src="%s"></script>' % s, inline(s))
html = html.replace('<link rel="icon" href="icon-192.png">', '<link rel="icon" href="%s">' % uri('icon-192.png'))
html = re.sub(r'\s*<link rel="manifest"[^>]*>', '', html)
html = html.replace('<img src="icon-192.png" alt="">', '<img src="%s" alt="">' % uri('icon-192.png'))
assert '<script src=' not in html, 'queda algún script sin incrustar'
open('darkhead-standalone.html', 'w', encoding='utf-8').write(html)
print('darkhead-standalone.html', len(html) // 1024, 'KB')
