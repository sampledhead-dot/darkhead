# segunda vuelta para los que no se parecían (26.12.98): además de corte y envolvente, busca ataque, caída, resonancia y nivel de fondo del filtro
src=open('/home/claude/darkhead/tools/drift/fit3.py').read().split("L=json.load")[0];exec(src)
L=[q for q in json.load(open('/tmp/drift/bh.json')) if q['id'] in('bh0','bh6')]
REF={q['id']:feat(np.fromfile(f"/tmp/drift/ref_{q['id']}.f32",'f4').astype('f8')) for q in L}
OUT='/tmp/drift/fit5.json';res=json.load(open(OUT)) if os.path.exists(OUT) else {}
def fit(c): return [0,c['cut'],c['env'],c['t'],{k:c[k] for k in('fa','fd','res','fs') if c[k]!=1}]
for q in L:
    if q['id'] in res: continue
    base=dict(cut=1.5,env=1.,t='I',fa=1.,fd=1.,res=1.,fs=1.);C=[base,dict(base,t='II'),dict(base,cut=2.5),dict(base,cut=2.5,t='II')];D=ev(q,[fit(c) for c in C]);k=min(range(4),key=lambda i:D[i][0]);best=(D[k],C[k])
    for step in(1.6,1.25):
        for a,b in(('cut','env'),('fa','fd'),('res','fs')):
            c=best[1];C=[dict(c,**{a:c[a]*step}),dict(c,**{a:c[a]/step}),dict(c,**{b:c[b]*step}),dict(c,**{b:c[b]/step})];D=ev(q,[fit(x) for x in C]);k=min(range(4),key=lambda i:D[i][0])
            if D[k][0]<best[0][0]-.02:best=(D[k],C[k])
    res[q['id']]=dict(err=round(best[0][0],2),db=float(best[0][1]),**{k:(round(v,3) if k!='t' else v) for k,v in best[1].items()});print(q['id'],res[q['id']],flush=True);json.dump(res,open(OUT,'w'))
