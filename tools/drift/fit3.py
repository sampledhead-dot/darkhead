# ajuste de los sintes de siempre con el filtro ya arreglado (26.12.98): usa el motor del Move sin MoveLab (ren.py, en local)
import sys,json,os,subprocess,numpy as np,soundfile as sf
sys.path.insert(0,'/home/claude/mv')
from ren import render
S=44100;W=4410;ED=np.array([40,90,180,360,720,1440,2880,5760,12000]);FF=np.fft.rfftfreq(8192,1/S)
def feat(x):
    x=np.concatenate([x[:S*3],np.zeros(max(0,S*3-len(x)))]);o=[]
    for i in range(0,S*3-W,W//2):
        F=np.abs(np.fft.rfft(x[i:i+W]*np.hanning(len(x[i:i+W])),8192))**2;o.append([10*np.log10(F[(FF>=a)&(FF<b)].sum()+1e-9) for a,b in zip(ED[:-1],ED[1:])])
    return np.array(o)
def dist(a,b):
    m=a.max()-45;A=np.maximum(a,m);best=(1e9,0)
    for g in np.arange(-30,31,.5):
        B=np.maximum(b+g,m);w=np.maximum(A,B)>m+.1;e=float(np.sqrt((((A-B)**2)*w).sum()/max(1,w.sum())))
        if e<best[0]:best=(e,g)
    return best
def ev(q,fits):
    json.dump([dict(q=q,fit=f) for f in fits],open('/tmp/fitjobs.json','w'));subprocess.run(['node','/home/claude/darkhead/tools/drift/mkfit4.js'],check=True)
    ok,l=render('/tmp/cal_look.ablbundle','/tmp/fit.wav',3.4*len(fits),0,None)
    if not ok: print(l[-300:]); return [(1e9,0)]*len(fits)
    x=sf.read('/tmp/fit.wav')[0].mean(1); return [dist(REF[q['id']],feat(x[int(i*3.4*S):int((i*3.4+3.05)*S)])) for i in range(len(fits))]
L=json.load(open('/tmp/drift/core.json'));REF={q['id']:feat(np.fromfile(f"/tmp/drift/ref_{q['id']}.f32",'f4').astype('f8')) for q in L}
OUT='/tmp/drift/fit3.json';res=json.load(open(OUT)) if os.path.exists(OUT) else {}
for q in L:
    if q['id'] in res: continue
    cand=[(1.5,1.,t) for t in('I','II')]+[(2.2,1.,t) for t in('I','II')];D=ev(q,[[0,*c] for c in cand]);k=min(range(4),key=lambda i:D[i][0]);best=(D[k],cand[k])
    for m in(1,2):
        c,e,t=best[1];s=1.5 if m==1 else 1.2;h=1.35 if m==1 else 1.15;cand=[(c*s,e,t),(c/s,e,t),(c,e*h,t),(c,e/h,t)];D=ev(q,[[0,*c] for c in cand]);k=min(range(4),key=lambda i:D[i][0])
        if D[k][0]<best[0][0]:best=(D[k],cand[k])
    res[q['id']]=dict(err=round(best[0][0],2),db=float(best[0][1]),cut=round(best[1][0],3),env=round(best[1][1],3),t=best[1][2]);print(q['id'],res[q['id']],flush=True);json.dump(res,open(OUT,'w'))
