"""Bake shadowing for every remaining model, then write all packs and one manifest."""
import pickle,enc,ao,json,collections,numpy as np,os,sys
from kit import part
body=pickle.load(open('parts_ao.pkl','rb')); add=[]
SYS={'nerve':'nervous','nerve2':'nervous','lymph':'lymphatic','gland':'digestive','thyroid':'endocrine','fat':'endocrine','artery':'arterial','vein':'venous'}
for n,s,sub,mat,m in pickle.load(open('addon_raw.pkl','rb')):
    p=part('body',n,(m[0]*1000,m[1]),mat,None,s,sub,None,.01,1e-3); p['sys']=SYS[mat]; p['pack']={'nerve':'nerves','nerve2':'nerves','artery':'arteries','vein':'veins'}.get(mat,'lymph'); add.append(p)
    if n=='Epicardial fat': p['sys'],p['pack']='cardiac','heart'
for p in pickle.load(open('ear.pkl','rb')): p['pack']='ear'; add.append(p)
det=pickle.load(open('detail.pkl','rb')); mic=pickle.load(open('micro.pkl','rb')); ana=pickle.load(open('analog.pkl','rb')); DS={'kidney':'urinary','eye':'sensory','knee':'skeletal','node':'lymphatic','cord':'nervous','female':'reproductive'}
for p in det: p['pack']=p['space']; p['sys']=DS[p['space']]; p['tint']=None
for p in mic: p['pack']=p['space']; p['sys']='micro'
for p in ana: p['pack']=p['space']; p['sys']='analogy'
pro=pickle.load(open('props.pkl','rb'))
for p in pro: p['sys']='medical'; p.setdefault('pack','props')
new=add+mic+ana+pro; g=collections.OrderedDict()
for i,p in enumerate(new): g.setdefault((p['pack'],p['n']+p['s']+p['sub']+str(i)) if p['pack'] in('nerves','lymph','arteries','veins','heart') else (p['pack'],p['n']) if p['pack']=='props' else (p['pack'],p['s']) if p['pack']=='ear' else (p['pack'],),[]).append(i)
if '--skip' not in sys.argv:
    r=ao.bake([[(new[i]['V'],new[i]['F']) for i in L] for L in g.values()],samples=40,dist=.2); k=0
    for L in g.values():
        for i in L: new[i]['ao']=np.clip(r[k],0,1); k+=1
    pickle.dump([p['ao'] for p in new],open('new_ao.pkl','wb'))
else:
    for p,a in zip(new,pickle.load(open('new_ao.pkl','rb'))): p['ao']=a
for p in new:
    if p['sys'] in('analogy','micro','medical'): p['ao']=np.maximum(p['ao'],.42)
for p in body:
    p['space']='body'
    if p['sys']=='sensory' and p['pack']=='brain': p['pack']='eyes'
P=body+det+new; order=['bones','muscles','arteries','veins','heart','lungs','organs','brain','nerves','lymph','ear','eyes','skin']; order+=[k for k in dict.fromkeys(p['pack'] for p in P) if k not in order]
S=collections.OrderedDict(); subs=collections.OrderedDict([('',0)]); mats=collections.OrderedDict(); packs={}
sid=lambda p:S.setdefault((p['n'],p['sys'],p['space']),len(S))
for pk in order:
    L=sorted([p for p in P if p['pack']==pk],key=lambda p:(sid(p),p['s'],p['sub'])); meta=[[sid(p),'LR'.find(p['s'])+1 if p['s'] else 0,subs.setdefault(p['sub'],len(subs)),mats.setdefault(p['mat'],len(mats))] for p in L]
    e=enc.pack(pk,L,meta,14 if pk in order[:13] or pk=='props' else 12); e['space']=L[0]['space']
    for row,p in zip(e['parts'],L):
        if p.get('tint'): row.append(p['tint'])
    packs[pk]=e
json.dump(dict(structs=[[n,s] if sp=='body' else [n,s,sp] for (n,s,sp) in S],subs=list(subs),mats=list(mats),packs=packs),open(enc.OUT+'atlas.json','w'),separators=(',',':'),ensure_ascii=False)
print({k:round(v['bytes']/1e3) for k,v in packs.items()}); print('MB',sum(v['bytes'] for v in packs.values())/1e6,'gz',sum(v['gz'] for v in packs.values())/1e6,'structs',len(S)); print(list(mats)); print(os.path.getsize(enc.OUT+'atlas.json'))
pickle.dump([dict(n=p['n'],s=p['s'],sub=p['sub'],sys=p['sys'],mat=p['mat'],space=p['space'],pack=p['pack'],tint=p.get('tint'),V=p['V'].astype('f4'),F=p['F'].astype('i4'),N=p['N'].astype('f4'),ao=p['ao'].astype('f4'),fib=[np.asarray(x,'f4') for x in p['fib']] if 'fib' in p else None) for p in P],open('final.pkl','wb'))
