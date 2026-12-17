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
for s in ['sh-core.js', 'dh-core.js', 'dh-gen.js', 'darkhead.js']:
    html = html.replace('<script src="%s"></script>' % s, inline(s))
html = html.replace('<link rel="icon" href="icon-192.png">', '<link rel="icon" href="%s">' % uri('icon-192.png'))
html = re.sub(r'\s*<link rel="manifest"[^>]*>', '', html)
assert '<script src=' not in html, 'queda algún script sin incrustar'
open('darkhead-standalone.html', 'w', encoding='utf-8').write(html)
print('darkhead-standalone.html', len(html) // 1024, 'KB')
