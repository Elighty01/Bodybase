"""fine.py: a finer skin mesh where a lesson makes it swell (front of the neck), run after eyes2.py"""
import pickle,numpy as np,sub
SPOTS=[((0,1.445,.022),.062,1)]
for fn in('parts_ao.pkl','parts.pkl'):
    P=pickle.load(open(fn,'rb'))
    for p in P:
        if p['n']!='Skin' or p.get('space','body')!='body' or len(p['F'])>68000: continue
        keys=[k for k in('N','ao','ex','fib') if k in p and p[k] is not None and len(p[k])==len(p['V']) and not isinstance(p[k],(list,tuple))]; n0=len(p['F'])
        for c,r,times in SPOTS:
            for _ in range(times):
                m=np.linalg.norm(p['V'][p['F']].mean(1)-np.array(c),axis=1)<r; out=sub.refine(p['V'],p['F'],m,*[p[k] for k in keys]); p['V'],p['F']=out[0],out[1]
                for k,a in zip(keys,out[2:]): p[k]=(np.round(a) if p[k].dtype.kind in 'ui' else a).astype(p[k].dtype)
        p['N']=p['N']/np.maximum(np.linalg.norm(p['N'],axis=1,keepdims=True),1e-9); p['V']=p['V'].astype(np.float32); p['fine']=1; print(fn,'skin',n0,'->',len(p['F']),'triangles',keys)
    pickle.dump(P,open(fn,'wb'))
