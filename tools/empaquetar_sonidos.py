# Paquete de sonidos de DarkHead: Bedroom Drummer en Ogg Opus 128k (6 capas de fuerza × 2 alternancias por nota, Close y RVRB) + one-shots
import csv, collections, os, json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
F = '/home/claude/darkhead/BedroomDrummer_FLAC/'; OUT = '/home/claude/repos/darkhead/sonidos/bd/'
r = list(csv.DictReader(open('/home/claude/sampledhead-recursos/bedroom-drummer/indice_muestras.csv')))
g = collections.defaultdict(list); ones = []
for x in r:
    (ones if x['archivo'].startswith('Bedroom Oneshots') else g[(x['mapa'], x['nota'])]).append(x)
def sel(rows, nL=6, nRR=2):
    byv = collections.defaultdict(list)
    for x in rows: byv[(int(x['vel_baja']), int(x['vel_alta']))].append(x)
    L = sorted(byv.items()); k = min(nL, len(L)); idx = sorted(set(round(i * (len(L) - 1) / max(1, k - 1)) for i in range(k)))
    out = []
    for n, i in enumerate(idx):
        lo = 0 if n == 0 else (L[idx[n - 1]][0][1] + L[i][0][0]) // 2 + 1   # las capas elegidas cubren de 0 a 127
        hi = 127 if n == len(idx) - 1 else (L[i][0][1] + L[idx[n + 1]][0][0]) // 2
        for x in sorted(L[i][1], key=lambda x: int(x['rr']))[:nRR]: out.append((x, lo, hi))
    return out
def short(a):   # «Bedroom Drummer Files Exported/Bedroom Kick/Close/BDRKickCL01_36_dyn01_rr01.flac» → «Bedroom Kick/Close/…ogg»
    a = a.replace('Bedroom Drummer Files Exported/', '').replace('Bedroom Oneshots/', 'oneshots/'); return a[:-5] + '.ogg'
idx = {'maps': collections.defaultdict(list), 'oneshots': []}; jobs = []
for (m, nt), rows in sorted(g.items()):
    for x, lo, hi in sel(rows):
        f = short(x['archivo']); idx['maps'][m].append([f, int(x['nota_baja']), int(x['nota_alta']), lo, hi, int(x['rr'])]); jobs.append((x['archivo'], f))
for x in ones: f = short(x['archivo']); idx['oneshots'].append([x['mapa'], f]); jobs.append((x['archivo'], f))
def enc(j):
    src, dst = j; d = OUT + dst; os.makedirs(os.path.dirname(d), exist_ok=True)
    if os.path.exists(d): return 0
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', F + src, '-c:a', 'libopus', '-b:a', '128k', '-vbr', 'on', '-application', 'audio', d], capture_output=True)
    return 1 if p.returncode else 0
with ThreadPoolExecutor(2) as ex: errs = sum(ex.map(enc, jobs))
json.dump(idx, open(OUT + 'indice.json', 'w'), ensure_ascii=False, separators=(',', ':'))
tot = sum(os.path.getsize(OUT + f) for _, f in jobs)
print(len(jobs), 'archivos', round(tot / 2**20, 1), 'MB', 'errores', errs, 'mapas', len(idx['maps']))
