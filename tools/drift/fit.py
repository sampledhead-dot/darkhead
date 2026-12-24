import sys;sys.path.insert(0,'/home/claude/movelab/cal')
from cal import *
import os,json
S=44100
L=json.load(open('/tmp/drift/dhs.json'))+json.load(open('/tmp/drift/core.json'))
W=4410//2
FF=np.fft.rfftfreq(8192,1/S);ED=np.geomspace(40,14000,19);
def feat(x):
    x=np.concatenate([x[:S*3],np.zeros(max(0,S*3-len(x)))]);o=[]
    for i in range(0,S*3-W,W):
        F=np.abs(np.fft.rfft(x[i:i+W*2]*np.hanning(len(x[i:i+W*2])),8192))**2;o.append([10*np.log10(F[(FF>=a)&(FF<b)].sum()+1e-9) for a,b in zip(ED[:-1],ED[1:])])
    return np.array(o)
def dist(a,b):
    m=a.max()-45;A=np.maximum(a,m);d0=[];best=(1e9,0)
    for g in np.arange(-30,31,.5):
        B=np.maximum(b+g,m);w=np.maximum(A,B)>m+.1;e=float(np.sqrt((((A-B)**2)*w).sum()/max(1,w.sum())))
        if e<best[0]:best=(e,g)
    return best
def ev(cands):  # [(q,fit)]
    J=[]
    for i,(q,f) in enumerate(cands): J.append(dict(id=f'z{i}',q=q,fit=f))
    json.dump(J,open('/tmp/fitjobs.json','w'));subprocess.run(['node','/home/claude/movelab/cal/mkfit.js'],check=True);o=[]
    for j in J:
        x=one(j['id']);o.append((1e9,0) if x is None else dist(REF[j['q']['id']],feat(x)))
    return o
REF={q['id']:feat(np.fromfile(f"/tmp/drift/ref_{q['id']}.f32",'f4').astype('f8')) for q in L}
OUT='/tmp/drift/fit.json';res=json.load(open(OUT)) if os.path.exists(OUT) else {}
for q in L:
    if q['id'] in res: continue
    c,e=1.,1.;b=ev([(q,[0,c,e])])[0];first=b
    for sc,se in((1.5,1.3),):
        T=[(c*sc,e),(c/sc,e)]
        r=ev([(q,[0,*t]) for t in T]);k=min(range(2),key=lambda i:r[i][0])
        if r[k][0]<b[0]:b=r[k];c=T[k][0]
        T=[(c,e*se),(c,e/se)];r=ev([(q,[0,*t]) for t in T]);k=min(range(2),key=lambda i:r[i][0])
        if r[k][0]<b[0]:b=r[k];e=T[k][1]
    res[q['id']]=dict(err0=first[0],err=b[0],db=float(b[1]),cut=round(c,3),env=round(e,3));print(q['id'],res[q['id']],flush=True);json.dump(res,open(OUT,'w'))
