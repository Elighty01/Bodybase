"""Order of dissection: how deep each body part lies under the skin. Also exports named routes for moving beads."""
import pickle,json,numpy as np,collections
from scipy.spatial import cKDTree
P=pickle.load(open('parts_ao.pkl','rb')); SK=np.concatenate([p['V'] for p in P if p['n']=='Skin']); T=cKDTree(SK); at=json.load(open('../app/models/atlas.json')); D={}
for p in P:
    if p['pack'] in('muscles',): d,_=T.query(p['V'][::max(1,len(p['V'])//200)]); D.setdefault((p['n'],p['s'],p['sub']),[]).append(np.quantile(d,.25)*1000)
S=at['structs']; subs=at['subs']; pk=at['packs']['muscles']; raw=[]
for r in pk['parts']: raw.append(np.mean(D[(S[r[0]][0],['','L','R'][r[1]],subs[r[2]])]))
raw=np.array(raw); by=collections.defaultdict(list)
for r,v in zip(pk['parts'],raw): by[r[0]].append(v)
val=np.array([np.mean(by[r[0]]) for r in pk['parts']]); rank=np.argsort(np.argsort(val,kind='stable'),kind='stable')/len(val); m={}
for r,q in zip(pk['parts'],rank): m.setdefault(r[0],[]).append(q)
pk['depth']=[round(float(np.mean(m[r[0]])),3) for r in pk['parts']]
json.dump(at,open('../app/models/atlas.json','w'),separators=(',',':'),ensure_ascii=False)
o=sorted({(d,S[r[0]][0]) for r,d in zip(pk['parts'],pk['depth'])}); print('first off:',[x[1] for x in o[:14]]); print('last off:',[x[1] for x in o[-10:]])
# ---- routes
import addon as A
from kit import spline
b=lambda n,s=None,sub=None:(A.V(n,s,sub).min(0)+A.V(n,s,sub).max(0))/2
R=lambda a:[[round(float(x),4) for x in p] for p in a]; cl=lambda *a,**k:A.cl(*a,**k)
ra,rv,la,lv=b('Right atrium cavity'),b('Right ventricle cavity'),b('Left atrium cavity'),b('Left ventricle cavity'); tv,pv,mv,av=b('Tricuspid valve'),b('Pulmonary valve'),b('Mitral valve'),b('Aortic valve')
svc=cl('Superior vena cava',None,k=5); ivc=cl('Inferior vena cava',None,k=14)[:5][::-1]; pt=cl('Pulmonary trunk',None,k=5,top=False); asc=cl('Ascending aorta',None,k=5,top=False); arch=cl('Arch of aorta',None,k=8); desc=cl('Descending aorta',None,k=10)
arv=A.V('Arch of aorta'); ang=np.arctan2(arv[:,1]-arv[:,1].min(),arv[:,2]-arv[:,2].mean()); o_=np.argsort(-arv[:,2]); archp=np.array([arv[o_[int(i*len(o_)/7):int((i+1)*len(o_)/7)]].mean(0) for i in range(7)]); archp=archp if np.linalg.norm(archp[0]-asc[-1])<np.linalg.norm(archp[-1]-asc[-1]) else archp[::-1]
pa={s:b('Pulmonary artery',s) for s in 'LR'}; pul={s:b('Pulmonary veins',s) for s in 'LR'}; lpa,rpa=np.array([.05,1.335,-.02]),np.array([-.045,1.325,-.02])
apexR=rv*np.array([1,1,1])+np.array([.012,-.022,.012]); apexL=lv+np.array([.014,-.026,.014])
paths={}
paths['heart']=dict(n=110,v=.075,s=.0021,c='#3c63c4',runs=[dict(p=R([*svc,ra+[0,.01,0],ra,tv,rv,apexR,rv+[.006,.012,.012],pv,*pt]),c='#4c78d8',j=.006),dict(p=R([*ivc[-3:],ra+[0,-.012,0],ra,tv,rv+[-.004,0,.004],apexR,rv+[.01,.014,.01],pv,*pt]),c='#4c78d8',j=.006),dict(p=R([la+[.034,.004,-.012],la,mv,lv,apexL,lv+[-.004,.014,.006],av,*asc[1:],*archp[1:-1],desc[1]]),c='#ff4b38',j=.006),dict(p=R([la+[-.034,.004,-.012],la,mv,lv+[.004,0,0],apexL,lv+[-.008,.016,.004],av,*asc[1:],*archp[1:-1],desc[1]]),c='#ff4b38',j=.006)])
tr=cl('Trachea',None,k=8); br={s:cl('Main bronchus',s,k=6) for s in 'LR'}; lobe=lambda n,s:b(n,s)
air=[]
for s,L in(('L',['Upper lobe of lung','Lower lobe of lung']),('R',['Upper lobe of lung','Middle lobe of lung','Lower lobe of lung'])):
    for l in L: c=lobe(l,s); air.append(dict(p=R([[0,1.545,.10],[0,1.55,.06],[0,1.53,.012],[0,1.495,.008],*tr,*br[s][1:],(br[s][-1]+c)/2,c]),j=.004))
paths['air']=dict(n=90,v=.16,s=.0019,c='#dff6ff',runs=air)
oe=cl('Oesophagus',None,k=12); st=b('Stomach'); du=cl('Duodenum',None,k=10); sv=A.V('Stomach'); je=b('Jejunum'); il=b('Ileum'); ac=cl('Ascending colon',None,k=5,top=False); tc=A.V('Transverse colon'); dc=cl('Descending colon',None,k=5); re_=b('Rectum'); xs=np.linspace(tc[:,0].min(),tc[:,0].max(),8); tcp=np.array([tc[np.abs(tc[:,0]-x)<.02].mean(0) for x in xs])
rgx=np.random.default_rng(2); gut=[je+rgx.normal(size=3)*[.045,.03,.012] for _ in range(6)]+[il+rgx.normal(size=3)*[.045,.03,.012] for _ in range(6)]
fund=sv[sv[:,1]>np.quantile(sv[:,1],.7)].mean(0); pyl=sv[np.abs(sv[:,0]-sv[:,0].min())<.02].mean(0); du=du if np.linalg.norm(du[0]-pyl)<np.linalg.norm(du[-1]-pyl) else du[::-1]
paths['food']=dict(n=16,v=.09,s=.0062,runs=[dict(p=R([[0,1.545,.085],[0,1.54,.04],[0,1.50,.004],*oe,fund,st,pyl,*du,*gut,*ac,*tcp,*dc,re_]),c=['#e8b64a','#d99a43','#c98a45','#b87a3e','#a0703a','#8a5f34','#6f4a2a'])])
for s in 'L':
    u=cl('Ureter',s,k=12); paths['urine']=dict(n=40,v=.05,s=.0022,runs=[dict(p=R([b('Kidney',q),*cl('Ureter',q,k=12),b('Urinary bladder')]),c='#f2cf57',j=.001) for q in 'LR'])
paths['conduct']=dict(n=46,v=.09,s=.0021,c='#ffe45c',runs=[dict(p=R(x)) for x in([ra+[-.004,.024,.0],ra+[.006,.008,.006],tv+[.012,.008,-.004]],[ra+[-.004,.024,0],(ra+la)/2+[0,.02,0],la+[.01,.01,0]],[tv+[.012,.008,-.004],(rv+lv)/2+[0,.01,.002],(rv+lv)/2+[.008,-.022,.012],apexR+[-.010,.006,0],rv+[-.020,.004,.006]],[tv+[.012,.008,-.004],(rv+lv)/2+[0,.01,.002],(rv+lv)/2+[.010,-.022,.010],apexL+[.004,.002,0],lv+[.026,.010,-.004]])])
v3=b('Third ventricle'); v4=b('Fourth ventricle'); aq=b('Cerebral aqueduct'); cp=A.CP; csf=[]
for s in 'LR': lvv=b('Lateral ventricle',s); csf.append(dict(p=R([lvv+[0,0,.02],lvv,b('Interventricular foramen'),v3,aq,v4,v4+[0,-.02,-.006],*cp[1:20:3]]),j=.002))
csf.append(dict(p=R([v4+[0,-.02,-.01],v4+[0,-.01,-.04],[0,1.60,-.09],[0,1.66,-.05],[0,1.685,.005],[0,1.66,.05]]),j=.006)); paths['csf']=dict(n=70,v=.045,s=.0018,c='#8fe3ff',runs=csf)
nv=lambda s:np.array(s)
paths['neuron']=dict(n=5,v=.11,s=.0058,c='#fff07a',runs=[dict(p=R([[0,.062,.004],[0,.030,0],[.005,.0,.003],[-.005,-.04,-.002],[0,-.078,0],[.008,-.100,.004]]))])
paths['synapse']=dict(n=26,v=.03,s=.0017,c='#ffe14d',runs=[dict(p=R([[x,.018,z],[x*1.1,.004,z*1.1],[x*1.3,-.006,z*1.3]])) for x,z in((0,0),(.012,.006),(-.014,.005),(.02,-.004),(-.022,-.002),(.005,.018),(-.008,.016))])
g=np.array([-.047,.060,0]); neph=[[-.047,.0345,0],[-.048,.022,.004],[-.036,.013,.012],[-.022,.02,.016],[-.02,.036,.01],[-.008,.047,.002],[.006,.042,.01],[.005,.027,.018],[-.008,.022,.014],[-.01,.008,.005],[-.006,-.002,0],[-.005,-.04,0],[-.005,-.08,0],[0,-.09,0],[.006,-.08,0],[.006,-.02,0],[.008,.02,-.005],[.01,.05,-.008],[-.005,.068,-.006],[-.017,.076,.005],[-.005,.082,.01],[.012,.076,.008],[.02,.062,.012],[.03,.056,.005],[.032,.07,-.002],[.045,.072,0],[.066,.05,0],[.065,-.03,0],[.064,-.105,0]]
paths['nephron']=dict(n=44,v=.045,s=.0034,c='#fff07a',runs=[dict(p=[[round(float(x),4) for x in q] for q in neph]),dict(p=R([[-.102,.1,0],[-.078,.098,.002],[-.060,.09,.002],[-.052,.074,0],g,[-.042,.074,0],[-.036,.09,.002],[-.022,.1,0],[-.005,.102,-.008]]),c='#ff5a48',v=1.6)])
paths['gas']=dict(n=40,v=.05,s=.0024,runs=[dict(p=R([[0,.1,0],[0,.06,0],[x*.5,.02,.006],[x,y,.004],[x*1.45,y,.0]]),c='#7ff0ff',j=.002) for x,y in((.034,.002),(-.034,0),(.03,-.055),(-.03,-.055))]+[dict(p=R([[x*1.45,y,0],[x,y,.004],[x*.5,.02,.006],[0,.06,.003],[0,.1,.003]]),c='#ff9a7a',j=.002) for x,y in((.034,.03),(-.034,.03))])
paths['node']=dict(n=30,v=.006,s=.00032,c='#c8f29a',runs=[]); 
ov={s:None for s in 'LR'}
import detail as DT
f=lambda n,s=None:np.concatenate([p['V'] for p in DT.P if p['space']=='female' and p['n']==n and (not s or p['s']==s)])
for s in 'LR': t=[np.concatenate([p['V'] for p in DT.P if p['space']=='female' and p['n']=='Uterine (fallopian) tube' and p['s']==s and k in p['sub']]).mean(0) for k in('Infundibulum','Ampulla','Isthmus')]; ov[s]=[f('Ovary',s).mean(0),*t,f('Uterus').mean(0)+np.array([.02*(1 if s=='L' else -1),.012,0]),f('Uterus').mean(0)]
paths['egg']=dict(n=6,v=.02,s=.0026,c='#fff2c2',runs=[dict(p=R(ov[s])) for s in 'LR']); 
te=b('Testis','L'); vd=cl('Vas deferens','L',k=12,top=False); pr=b('Prostate'); sve=b('Seminal vesicle','L'); vd=vd if np.linalg.norm(vd[0]-te)<np.linalg.norm(vd[-1]-te) else vd[::-1]
paths['sperm']=dict(n=34,v=.05,s=.0017,c='#fff6dc',runs=[dict(p=R([te,b('Epididymis','L'),*vd,sve,pr,b('Urethra')]))])
nd=[p for p in DT.P if p['space']=='node']; q=lambda n:np.concatenate([p['V'] for p in nd if p['n']==n]); af,ef,c0=q('Afferent lymphatic vessel').mean(0),q('Efferent lymphatic vessel'),q('Node capsule').mean(0); paths['node']['runs']=[dict(p=R([af,(af+c0)/2+np.array([dx,0,0]),c0,ef.mean(0)]),j=.0006) for dx in(-.004,0,.004)]
json.dump(paths,open('paths.json','w'),separators=(',',':')); print({k:len(v['runs']) for k,v in paths.items()})
