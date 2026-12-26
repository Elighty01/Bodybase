"""Rebuild the body surface: smooth it, give it nails, areolae, pale palms and soles, brows and short hair, and lay a coat of fat under it.
Run after skinfix.py. Patches parts.pkl and parts_ao.pkl; export_all.py picks the result up.
Skin carries three painted masks: ex[0] darker/redder, ex[1] pale (over 0.8 = nail), ex[2] hair shadow."""
import pickle,numpy as np,sub,ao,re,sys,time
from geom import vnorm,compact,weld
from scipy.spatial import cKDTree as KD
from mathutils.bvhtree import BVHTree
from mathutils import Vector
rng=np.random.default_rng(5); S=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); U=lambda v:v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12)
P=pickle.load(open('parts_ao.pkl','rb')); P=[p for p in P if p['n']!='Subcutaneous fat']; one=lambda n,s=None:next(p for p in P if p['n']==n and(s is None or p['s']==s)); cen=lambda p:(p['V'].min(0)+p['V'].max(0))/2
def cloud(p,k=4):                                          # points spread over a mesh
    V,F=p['V'],p['F']; w=rng.dirichlet([1,1,1],(k,len(F))); return np.vstack([V]+[(V[F]*w[i][:,:,None]).sum(1) for i in range(k)])
old={n:pickle.loads(pickle.dumps(one(n))) for n in('Skin','Hair of head','Eyebrow','Lips','External ear')} if not one('Skin').get('v2') else pickle.load(open('skin_src.pkl','rb')); pickle.dump(old,open('skin_src.pkl','wb'))
V,F=old['Skin']['V'].copy(),old['Skin']['F'].copy(); V0=V.copy()
# ---- smooth
def zones(V): x,y,z=V.T; return np.clip((y-1.49)/.03,0,1)*np.clip((z-.01)/.03,0,1),np.clip((.93-y)/.05,0,1)*np.clip((abs(x)-.2)/.03,0,1),np.clip((.12-y)/.04,0,1),(np.hypot(x/.045,(y-.83)/.06)<1)*1.
u,_,cnt,_=sub.edges(F); odd=np.unique(u[cnt>2]); f,h,o,g=zones(V); w=1-np.maximum.reduce([f*.85,h*.9,o*.85,g*.9]); w[odd]=0; W=sub.taubin(V,F,4,w); far=np.linalg.norm(W-V,axis=1)>.006; W[far]=V[far]; V=W
V,F=sub.loop(V,F); f,h,o,g=zones(V); u,_,cnt,_=sub.edges(F); w=1-np.maximum.reduce([f*.7,h*.8,o*.6,g*.6]); w[np.unique(u[cnt>2])]=0; W=sub.taubin(V,F,8,w); far=np.linalg.norm(W-V,axis=1)>.004; W[far]=V[far]; V=W; V,F=sub.loop(V,F)
d,_=KD(cloud(old['Skin'],2)).query(V); print('smooth: verts',len(V),'furthest from the scan mm',round(d.max()*1000,1))
# ---- where the nails go: the pad of a finger is on the far side of the bone from the nail
N=vnorm(V,F); T=KD(V); NAIL=[]
for p in [p for p in P if p['n'].startswith('Distal phalanx') and p['sys']=='skeletal']:
    foot='toe' in p['n']; fam=p['n'].replace('Distal','Proximal' if 'big toe' in p['n'] or 'thumb' in p['n'] else 'Middle'); base=cen(one(fam,p['s'])); B=p['V']; c=B.mean(0); a=np.linalg.svd(B-c,full_matrices=False)[2][0]; a=a*np.sign((c-base)@a); q=(B-c)@a; L0,L1=q.min(),q.max(); R=.017 if 'big' in p['n'] or 'thumb' in p['n'] else .0125
    i=np.array(T.query_ball_point(c+a*(L0*.1+L1*.9)*.5,R*1.25)); i=i[abs((V[i]-c)@a)<(L1-L0)*.5]; k=V[i]-c; k-=np.outer(k@a,a); up=-U(k.mean(0)) if not foot else np.array([0,1.,0]); up=U(up-(up@a)*a)
    if not foot: hint=np.array([0,0,-1.]) if 'thumb' not in p['n'] else U(np.array([.75 if p['s']=='L' else -.75,0,-.55])); hint=U(hint-(hint@a)*a); up=U(up*.35+hint*.65)
    NAIL.append((c,a,up,np.cross(a,up),L0,L1,R,foot,p['s']))
def nailco(V,n):
    c,a,up,sd,L0,L1,R,foot,_=n; k=V-c; uu=(k@a-L0)/(L1-L0); x=k@up; y=k@sd; return uu,np.degrees(np.arctan2(y,x)),np.hypot(x,y)
def nailmask(V,N,soft=1.):
    m=np.zeros(len(V)); g=np.zeros(len(V))
    for n in NAIL:
        i=np.array(T2.query_ball_point(n[0]+n[1]*n[5]*.5,.03)); 
        if not len(i): continue
        uu,th,r=nailco(V[i],n); r0=.52 if n[7] else .34; hw=(50 if n[6]>.015 else 40) if n[7] else 56; ok=(r<n[6])&((N[i]@n[2])>.05); e=np.maximum(abs(th)/hw,0)**2.6+np.clip((r0+.30-uu)/.30,0,1)**2.2; q=np.where(uu<1.22,1-e,-1); q=np.where(ok,q,-1); m[i]=np.maximum(m[i],S(-.10*soft,.12*soft,q)); g[i]=np.maximum(g[i],np.exp(-(q/.16)**2)*ok*(uu<1.1))
    return m,g
T2=T; m,g=nailmask(V,N); fm=np.maximum(m,g)[F].max(1)>.05; V,F=sub.refine(V,F,fm); T2=KD(V); N=vnorm(V,F); m,g=nailmask(V,N); fm=(g[F].max(1)>.15); V,F=sub.refine(V,F,fm); T2=KD(V); N=vnorm(V,F); nail,groove=nailmask(V,N,.8); print('nail verts',int((nail>.5).sum()))
V=V+N*(nail*.00025-groove*(1-nail)*.0005)[:,None]
# ---- nipples: about the fourth space, a little outside the middle of the collar bone
ex=np.zeros((len(V),3)); BV=BVHTree.FromPolygons(V.tolist(),F.tolist())
for s in(1,-1):
    hit=BV.ray_cast(Vector((s*.101,1.247,.4)),Vector((0,0,-1)))[0]; c=np.array(hit); k=np.linalg.norm(V-c,axis=1); i=k<.03; fi=(k[F].min(1)<.016); V,F,ex=sub.refine(V,F,fi,ex); k=np.linalg.norm(V-c,axis=1); N=vnorm(V,F); n=U(N[k<.01].mean(0)); ex[:,0]=np.maximum(ex[:,0],S(.0142,.0095,k)*.74); V=V+n*((S(.0042,.002,k)*.0026+S(.013,.008,k)*.0005))[:,None]; BV=BVHTree.FromPolygons(V.tolist(),F.tolist())
T2=KD(V); N=vnorm(V,F); nail,_=nailmask(V,N,.8); x,y,z=V.T
# ---- paint
for side,sg in(('L',1),('R',-1)):
    pal=-U(np.mean([n[2] for n in NAIL if n[8]==side and not n[7]],0)); wr=cen(one('Lunate',side))[1]; hd=S(wr+.012,wr-.012,y)*(x*sg>.2); ex[:,1]=np.maximum(ex[:,1],S(-.12,.5,N@pal)*hd*.72)
    for nm in('Proximal','Middle'):                       # knuckles
        for fg in('index','middle','ring','little'): c=one(f'{nm} phalanx of {fg} finger',side)['V']; e=c[(c@np.array([0,1.,0])).argmin()] if 0 else c[c[:,1].argmax()]; k=np.linalg.norm(V-e,axis=1); ex[:,0]=np.maximum(ex[:,0],S(.016,.006,k)*(N@pal<.0)*.34)
    kn=cen(one('Patella',side)); k=np.linalg.norm((V-kn)*[1,.8,1],axis=1); ex[:,0]=np.maximum(ex[:,0],S(.055,.015,k)*(N[:,2]>.1)*.26); ul=one('Ulna',side)['V']; e=ul[ul[:,1].argmax()]; k=np.linalg.norm(V-e,axis=1); ex[:,0]=np.maximum(ex[:,0],S(.045,.015,k)*(N[:,2]<.1)*.30)
ex[:,1]=np.maximum(ex[:,1],S(.045,.02,y)*S(-.05,-.55,N[:,1])*.72); ex[:,1]=np.where(nail>.02,np.maximum(ex[:,1]*(1-nail),nail),ex[:,1]); ex[:,0]=np.maximum(ex[:,0],(np.hypot(x/.032,(y-.835)/.045)<1)*S(0,.02,z)*.45)
lp=cloud(old['Lips']); dl,_=KD(lp).query(V); ex[:,0]=np.maximum(ex[:,0],S(.0045,.0008,dl)*.75)
br=cloud(old['Eyebrow'],3); br=br[br[:,1]<1.6245]; db,_=KD(br).query(V); brow=S(.0016,.0000,db-.0002)*(N[:,2]>-.2); ex[:,2]=np.maximum(ex[:,2],S(.0034,.0002,db)*(N[:,2]>-.2)*.62)
hr=cloud(old['Hair of head'],10); dh,ih=KD(hr).query(V); inn=np.einsum('ij,ij->i',hr[ih]-V,N); hair=((dh<.012)&(inn>-.006)&(y>1.535)).astype(float); hair=np.where((z>.045)&(y<1.665),0,hair); hair=sub.blur(hair,F,22); ear=cen(old['External ear']); hair*=1-S(.030,.018,np.hypot(np.hypot(abs(x)-.078,y-1.588),z+.012))*(z>-.035); hair*=S(1.532,1.552,y); ex[:,2]=np.maximum(ex[:,2],S(.02,.5,hair)*.8)
ln=1.5565-np.clip((z-.005)/.075,0,1)*.018; jaw=S(ln+.006,ln-.012,y)*S(1.462,1.488,y)*S(-.012,.012,z)*S(.0025,.006,dl); must=S(.034,.024,abs(x))*S(1.5605,1.556,y)*S(1.538,1.545,y)*(z>.07)*S(.0012,.004,dl); ex[:,2]=np.maximum(ex[:,2],np.maximum(jaw,must)*.42)
u,_,cnt,_=sub.edges(F); rim=np.unique(u[cnt==1]); rim=rim[(V[rim][:,1]>1.58)&(V[rim][:,1]<1.612)&(V[rim][:,2]>.04)]                                     # the open edge of each eyelid
if len(rim): dr,ir=KD(V[rim]).query(V); up=V[rim][ir][:,1]>1.5965; ex[:,2]=np.maximum(ex[:,2],S(.0016,.0003,dr)*np.where(up,1.,.45)); print('eyelid rim',len(rim))
ex=np.column_stack([sub.blur(ex[:,0],F,2),np.where(nail>.02,ex[:,1],sub.blur(ex[:,1],F,2)),sub.blur(ex[:,2],F,1)])
Q=lambda e:np.round(np.clip(e,0,1)*255).astype(np.uint8)
def put(name,V,F,ex=None,T=None,f1=.3,err=.01,mat=None,aow=None,sysn=None,template=None):
    N=vnorm(V,F)
    if T and len(F)>T: at=np.column_stack([N]+([ex] if ex is not None else [])); lk=None; F=sub.simpa(V,F,T,at,[.35]*3+([.9]*3 if ex is not None else []),err); F,V,N,*r=compact(F,V,N,*([ex] if ex is not None else [])); ex=r[0] if r else None
    at=np.column_stack([N]+([ex] if ex is not None else [])); L1=sub.simpa(V,F,len(F)*f1,at,[.35]*3+([.5]*3 if ex is not None else []),.05)
    try: p=one(name)
    except StopIteration: p=dict(template or one('Skin')); p['n']=name; p['raw']=name; p['id']=name; P.append(p)
    p.update(V=V,F=F,N=N,F1=L1,v2=1); p.pop('ex',None)
    if ex is not None: p['ex']=Q(ex)
    if mat: p['mat']=mat
    return p
skin=put('Skin',V,F,ex,66000,.3,.004)
# ---- short hair: grown from the scalp itself, thinning to nothing at the hairline
hi=S(.06,.75,hair); keep=(hi[F].max(1)>.03); Fh,Vh,Nh,hh=compact(F[keep],V,N,hi); Vh=Vh+U(Nh)*(hh*.0062+.0002)[:,None]; Vh=sub.taubin(Vh,Fh,6); put('Hair of head',Vh,Fh,np.column_stack([hh,hh*0,hh*0]),7000,.35,.01)
keep=(brow[F].max(1)>.04); Fb,Vb,Nb,bb=compact(F[keep],V,N,brow); put('Eyebrow',Vb+U(Nb)*(.00018+bb*.0003)[:,None],Fb,np.column_stack([bb*.50,bb*0+1,bb*0]),1800,.5,.01)
for n,T_ in(('Lips',3600),('External ear',5000)):
    a,b,_=weld(old[n]['V'],old[n]['F'],vnorm(old[n]['V'],old[n]['F']),2e-5); a,b=sub.loop(a,b); put(n,a,b,None,T_,.4,.01)
# ---- fat: a lumpy coat between the skin and whatever lies under it
near=[p for p in P if p['sys'] in('muscular','skeletal','connective') and p['space' if 'space' in p else 'n']!='x']; o=0; A=[];B=[]
for p in near: A.append(p['V']); B.append(p['F']+o); o+=len(p['V'])
BM=BVHTree.FromPolygons(np.concatenate(A).tolist(),np.concatenate(B).tolist()); s=skin; Fs=sub.simpa(s['V'],s['F'],30000,s['N'],[.2]*3,.02); Fs,Vf,Nf=compact(Fs,s['V'],s['N']); 
def lum(X,k,ph): return sum(np.sin(X[:,0]*k*a+ph+1.3*i)*np.sin(X[:,1]*k*b+2.1*i+ph)*np.sin(X[:,2]*k*c+.7*i) for i,(a,b,c) in enumerate(((1,1.13,.94),(1.71,-1.3,1.55),(-2.2,2.45,1.9))))
gap=np.array([(lambda r:r[3] if r[0] is not None else .03)(BM.ray_cast(Vector(v-n*.0005),Vector(-n),.05)) for v,n in zip(Vf,Nf)]); gap=sub.blur(np.clip(gap,0,.03),Fs,4); print('room under the skin mm',np.percentile(gap*1000,[5,25,50,75,95]).round(1))
drop=np.clip(gap*.38,.0011,.0046)+np.clip(lum(Vf,260,.4),-1.2,1.2)*np.clip(gap*.10,.0001,.0011); Vf=Vf-Nf*drop[:,None]; e=(Vf[:,1]>1.49)&(Vf[:,2]>.02)
put('Subcutaneous fat',Vf,Fs,None,None,.35,.05,'subfat',template={**skin,'ex':None})
# ---- shading
L=[one(n) for n in('Skin','Lips','External ear')]; r=ao.bake([[(p['V'],p['F']) for p in L]],samples=96,dist=.12)
for p,a in zip(L,r): p['ao']=np.clip(a,0,1) if p['n']!='Lips' else .62+.38*np.clip(a,0,1)
s_=one('Skin'); C_=one('Lips')['V'].mean(0); m_=np.maximum(np.clip(s_['ex'][:,0]/255.,0,1)*(s_['V'][:,1]>1.5),(np.linalg.norm((s_['V']-C_)/np.array([.03,.016,.03]),axis=1)<1)*.8); s_['ao']=s_['ao']+(1-s_['ao'])*.62*m_      # lips catch light, they are not a hole
for n in('Hair of head','Eyebrow','Subcutaneous fat'): p=one(n); p['ao']=np.clip(ao.bake([[(p['V'],p['F'])]],samples=48,dist=.1)[0],0,1)
for p in P:
    if p['n'] in('Skin','Hair of head','Eyebrow','Lips','External ear','Subcutaneous fat'): print(p['n'],p['mat'],len(p['V']),len(p['F']),len(p['F1']),'ex' in p)
pickle.dump(P,open('parts_ao.pkl','wb')); Q2=pickle.load(open('parts.pkl','rb')); Q2=[p for p in Q2 if p['n'] not in('Skin','Hair of head','Eyebrow','Lips','External ear','Subcutaneous fat')]+[{k:v for k,v in p.items() if k!='ao'} for p in P if p['n'] in('Skin','Hair of head','Eyebrow','Lips','External ear','Subcutaneous fat')]; pickle.dump(Q2,open('parts.pkl','wb'))
if '--quick' in sys.argv: import quick; quick.put('skin',[p for p in P if p['pack']=='skin'])
