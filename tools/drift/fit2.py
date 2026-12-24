src=open('fit.py').read().split("OUT=")[0];exec(src)
W=4410;ED=np.array([40,90,180,360,720,1440,2880,5760,12000])
def feat(x):
    x=np.concatenate([x[:S*3],np.zeros(max(0,S*3-len(x)))]);o=[]
    for i in range(0,S*3-W,W//2):
        F=np.abs(np.fft.rfft(x[i:i+W]*np.hanning(len(x[i:i+W])),8192))**2;o.append([10*np.log10(F[(FF>=a)&(FF<b)].sum()+1e-9) for a,b in zip(ED[:-1],ED[1:])])
    return np.array(o)
REF={q['id']:feat(np.fromfile(f"/tmp/drift/ref_{q['id']}.f32",'f4').astype('f8')) for q in L}
OUT='/tmp/drift/fit2.json';res=json.load(open(OUT)) if os.path.exists(OUT) else {};R1=json.load(open('/tmp/drift/fit1.json'))
def ev4(q,fits):
    json.dump([dict(q=q,fit=f) for f in fits],open('/tmp/fitjobs.json','w'));subprocess.run(['node','mkfit4.js'],check=True);x=one('look');return [dist(REF[q['id']],feat(x[int(i*3.4*S):int((i*3.4+3.05)*S)])) for i in range(len(fits))]
import time
for q in L:
    if q['id'] in res: continue
    r=R1.get(q['id'],{});c,e=r.get('cut',1.3) if 'v' in q else 1.,1.0;cand=[(c,e,t) for t in('I','II')]+[(c*1.5,e,t) for t in('I','II')]
    D=ev4(q,[[0,a,b,t] for a,b,t in cand]);k=min(range(4),key=lambda i:D[i][0]);best=(D[k],cand[k])
    for m in(1,2):
        c,e,t=best[1];s=1.5 if m==1 else 1.2;cand=[(c*s,e,t),(c/s,e,t),(c,e*(1.35 if m==1 else 1.15),t),(c,e/(1.35 if m==1 else 1.15),t)]
        D=ev4(q,[[0,a,b,t] for a,b,t in cand]);k=min(range(4),key=lambda i:D[i][0])
        if D[k][0]<best[0][0]:best=(D[k],cand[k])
    res[q['id']]=dict(err=round(float(best[0][0]),2),db=float(best[0][1]),cut=round(best[1][0],3),env=round(best[1][1],3),t=best[1][2]);print(q['id'],res[q['id']],flush=True);json.dump(res,open(OUT,'w'))
