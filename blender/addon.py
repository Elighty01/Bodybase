"""Hand-modelled additions to the body: spinal cord, nerves, thyroid, parotid, inner ear, lymphatics.
Nerve routes follow the real bones and companion arteries, then are pushed clear of bone."""
import pickle,re,numpy as np,collections
from kit import *
from scipy.spatial import cKDTree
P=pickle.load(open('parts.pkl','rb')); IX=collections.defaultdict(list)
for p in P: IX[p['n']].append(p)
def G(n,s=None,sub=None):
    L=[p for p in IX[n] if (not s or p['s'] in(s,'')) and (not sub or sub.lower() in p['sub'].lower())]
    if not L: raise KeyError((n,s,sub))
    return join(*[(p['V'],p['F']) for p in L])
def V(n,s=None,sub=None): return G(n,s,sub)[0]
def cl(n,s=None,sub=None,k=14,top=True):         # centre line of a single tube, by slicing along its length
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra
    v,f=G(n,s,sub); e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); T=cKDTree(v); q=T.query_pairs(.0035,output_type='ndarray'); e=np.vstack([e,q]) if len(q) else e
    w=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1)+1e-6; A=coo_matrix((w,(e[:,0],e[:,1])),shape=(len(v),)*2).tocsr(); i=(v[:,1].argmax() if top else v[:,1].argmin()); d=dijkstra(A,False,i); d[~np.isfinite(d)]=np.nan; m=np.nanmax(d); out=[]
    for a in range(k):
        q=(d>=m*a/k)&(d<=m*(a+1)/k)
        if q.sum()>2: out.append(v[q].mean(0))
    return spline(np.array(out),k)
B=np.concatenate([p['V'] for p in P if p['pack']=='bones']); BN=np.concatenate([p['N'] for p in P if p['pack']=='bones']); BT=cKDTree(B)
SK=np.concatenate([p['V'] for p in P if p['n']=='Skin']); SN=np.concatenate([p['N'] for p in P if p['n']=='Skin']); ST=cKDTree(SK)
from scipy.ndimage import gaussian_filter1d as gf
def clear(Q,r,gap=.001,it=10,skin=True):         # ease the route off bone and under skin, with smooth detours only
    e0,e1=Q[0].copy(),Q[-1].copy(); sg=min(4,len(Q)/9); Q=gf(Q,sg,axis=0,mode='nearest'); w=np.minimum(1,np.minimum(np.arange(len(Q)),np.arange(len(Q))[::-1])/4)[:,None]
    for _ in range(it):
        D=np.zeros_like(Q); d,i=BT.query(Q,k=8); s=np.einsum('ijk,ijk->ij',Q[:,None]-B[i],BN[i]).min(1); n=norm(BN[i].mean(1)); push=np.clip(r+gap-s,0,.008); push[d[:,0]>.016]=0; D+=n*push[:,None]
        if skin: d,i=ST.query(Q,k=4); s=np.einsum('ijk,ijk->ij',Q[:,None]-SK[i],SN[i]).max(1); push=np.clip(s+r+.003,0,.008); push[d[:,0]>.03]=0; D-=norm(SN[i].mean(1))*push[:,None]
        Q=Q+gf(D,2.5,axis=0,mode='nearest')*.8*w; Q=gf(Q,1.0,axis=0,mode='nearest')
    if len(Q)>40:                               # long nerves run straighter
        for _ in range(3):
            Q=gf(Q,5,axis=0,mode='nearest'); d,i=BT.query(Q,k=8); s=np.einsum('ijk,ijk->ij',Q[:,None]-B[i],BN[i]).min(1); push=np.clip(r+gap*.5-s,0,.006); push[d[:,0]>.016]=0; Q=Q+gf(norm(BN[i].mean(1))*push[:,None],4,axis=0,mode='nearest')*w
    t=np.linspace(0,1,len(Q))[:,None]; f0=np.clip(1-t*len(Q)/6,0,1); f1=np.clip(1-(1-t)*len(Q)/6,0,1); return Q+(e0-Q[0])*f0+(e1-Q[-1])*f1
OUT=[]
def nerve(n,s,pts,r,sub='',seg=7,fix=True,mat='nerve',skin=True):
    Q=spline(np.array(pts,float),max(16,int(np.linalg.norm(np.diff(np.array(pts,float),axis=0),axis=1).sum()/.006))); Q=clear(Q,np.max(r),skin=skin) if fix else Q; OUT.append((n,s,sub,mat,tube(Q,r,seg,smooth=False))); return Q
vb=['Atlas (C1)','Axis (C2)']+[f'C{i} vertebra' for i in range(3,8)]+[f'T{i} vertebra' for i in range(1,13)]+[f'L{i} vertebra' for i in range(1,6)]
def canal(n):                                    # middle of the vertebral canal: the widest gap on the midline
    v=V(n); q=v[np.abs(v[:,0])<.006]; z=np.sort(q[:,2]); i=np.argmax(np.diff(z)); return np.array([0,(q[:,1].min()+q[:,1].max())/2+.003,(z[i]+z[i+1])/2]),(z[i+1]-z[i])/2
def canal2(n):                                   # the true canal: shoot down the midline from the front, take the gap between body and lamina
    import bpy; from mathutils.bvhtree import BVHTree; from mathutils import Vector
    ps=[p for p in pickle.load(open('parts.pkl','rb')) if p['n']==n] if not hasattr(canal2,'P') else [p for p in canal2.P if p['n']==n]; v=np.concatenate([p['V'] for p in ps]); o=0; F=[]
    for p in ps: F.append(p['F']+o); o+=len(p['V'])
    T=BVHTree.FromPolygons(v.tolist(),np.concatenate(F).tolist()); L=[]
    for y in np.linspace(v[:,1].min(),v[:,1].max(),24):
        z=v[:,2].max()+.01; H=[]
        for _ in range(12):
            h=T.ray_cast(Vector((.0003,y,z)),Vector((0,0,-1)))
            if h[0] is None: break
            H.append(h[0].z); z=h[0].z-2e-4
        g=[(H[i]-H[i+1],(H[i]+H[i+1])/2) for i in range(1,len(H)-1,2)] if len(H)>=4 else []; g=[x for x in g if .007<x[0]<.032]
        if g: L.append((y,g[0][1],g[0][0]))
    L=np.array(L); return (np.array([0,L[:,0].mean(),L[:,1].mean()]),L[:,2].mean()/2) if len(L) else canal(n)
canal2.P=[p for p in pickle.load(open('parts.pkl','rb')) if 'vertebra' in p['n'] or p['n'] in('Atlas (C1)','Axis (C2)')]
C=[canal2(n) for n in vb]; CP=np.array([c[0] for c in C]); lv=lambda k:CP[vb.index(k)] if k in vb else CP[vb.index(k+' vertebra')]
med=V('Medulla oblongata'); top=np.array([0,med[:,1].min()+.004,med[med[:,1]<med[:,1].min()+.006][:,2].mean()])
cord=np.vstack([top,CP[:20]]); cord=spline(cord,90); cord=np.array([gx for gx in cord]); rr=np.interp(np.linspace(0,1,90),[0,.1,.22,.32,.75,.88,.97,1],[.0058,.0056,.0068,.0052,.0048,.0058,.0032,.0012]); OUT.append(('Spinal cord','','','nerve2',tube(cord,rr,14,smooth=False,flat=.8)))
sac=V('Sacrum'); 
def vessel(n,s,pts,r,mat='artery',sub='',seg=12,step=.0022,ease=0):
    pts=np.array(pts,float); Q=spline(pts,max(10,int(np.linalg.norm(np.diff(pts,axis=0),axis=1).sum()/step))); Q=clear(Q,np.max(r),skin=False) if ease else Q; OUT.append((n,s,sub,mat,tube(Q,r,seg,smooth=False))); return Q
def tip(n,s,top):                                # middle and radius of a source vessel at its cut end
    v=V(n,s); o=v[:,1].argmax() if top else v[:,1].argmin(); q=v[np.linalg.norm(v-v[o],axis=1)<.012]; c=q.mean(0); ax=norm(np.linalg.svd(q-c,full_matrices=False)[2][0]); ax=ax*(1 if (ax[1]>0)==top else -1); t=(q-c)@ax; k=(t>t.max()-.007)&(t<t.max()-.0008); e=q[k]; e0=e.mean(0); d=e-e0; d-=np.outer(d@ax,ax); return e0+ax*max(0,(t.max()-(e0-c)@ax)-.0015),float(np.median(np.linalg.norm(d,axis=1)))
def onskin(p,inset): _,i=ST.query(p,k=4); return SK[i].mean(0)-norm(SN[i].mean(0))*inset
def inner(names,c,plane,a0,a1,n,lift,thick=.005):  # follow the inside of the skull round a centre, in a plane given by two axes and a normal
    v=np.concatenate([V(k) for k in names])-c; e1,e2,nn=[np.array(x,float) for x in plane]; q=v[np.abs(v@nn)<thick]; th=np.degrees(np.arctan2(q@e2,q@e1))%360; r=np.linalg.norm(q,axis=1); A_=np.linspace(a0,a1,n); R=[]
    for a in A_:
        k=np.abs((th-a%360+180)%360-180)<5; R.append(np.quantile(r[k],.03) if k.sum()>3 else np.nan)
    R=np.array(R); ok=np.isfinite(R); R=gf(np.interp(np.arange(n),np.arange(n)[ok],R[ok]),2,mode='nearest')-lift; t=np.radians(A_); return c+R[:,None]*(np.cos(t)[:,None]*e1+np.sin(t)[:,None]*e2)
# ---- the great vessels of the neck, face and skull, which the source body stops short of
VES={}; vault=['Frontal bone','Parietal bone','Occipital bone']; mid0=np.array([0,1.640,-.020])
sss=inner(vault,mid0,([0,0,1],[0,1,0],[1,0,0]),-8,206,60,.0034); vessel('Superior sagittal sinus','',sss,[.0014,.0022,.0028,.0034],'vein',step=.004); conf=sss[-1]; cq=V('Corpus callosum'); spl=cq[cq[:,2].argmin()]
vessel('Straight sinus','',[np.array([0,spl[1]-.002,spl[2]-.004]),(np.array([0,spl[1]-.002,spl[2]-.004])+conf)/2+[0,.002,0],conf],[.0018,.0024,.0028],'vein')
tcr=V('Cricoid cartilage')[:,1].min()-.012; trv=V('Trachea'); trq=trv[np.abs(trv[:,1]-tcr)<.012]; tcen=trq.mean(0); twid=np.ptp(trq[:,0])/2
for g,s in((1,'L'),(-1,'R')):
    m=lambda x,y,z:np.array([g*x,y,z]); sk=lambda x,y,z,d=.0035:onskin(m(x,y,z),d)
    (c0,rc),(i0,ri),(j0,rj),(v0,rv)=tip('Common carotid artery',s,True),tip('Internal carotid artery',s,False),tip('Internal jugular vein',s,True),tip('Vertebral artery',s,False); print(s,'ends',np.round(c0,3),round(rc,4),np.round(i0,3),round(ri,4),np.round(j0,3),round(rj,4),np.round(v0,3),round(rv,4))
    rc=max(rc,.0036); rj=max(rj,.0042); fork=m(.0325,1.500,.0055); ck=cl('Common carotid artery',s,None,k=10)[1]; ck=ck*[.5,1,1]+m(.0092,0,0); vessel('Common carotid artery',s,[ck,ck*.62+m(.0205,1.456,.0070)*.38+[0,.003,0],m(.0236,1.4640,.0056),m(.0278,1.4770,.0045),m(.0307,1.4890,.0047),fork],[rc*1.06,rc*1.03,.0036,.0036,.0036,.0041],seg=14)
    vessel('Internal carotid artery',s,[m(.0325,1.498,.0050),m(.0346,1.506,.0047),i0],[.0040,.0034,ri],sub='Carotid sinus',seg=14)
    ec=vessel('External carotid artery',s,[m(.0325,1.498,.0062),m(.0313,1.507,.0112),m(.0326,1.519,.0112),m(.0378,1.533,.0040),m(.0432,1.547,-.0055),m(.0470,1.561,-.0108),m(.0500,1.572,-.0122)],[.0030,.0027,.0025,.0023,.0021,.0019])
    st=vessel('Superficial temporal artery',s,[ec[-3],m(.0565,1.580,-.0095),sk(.070,1.591,.003),sk(.074,1.606,.006,.003),sk(.074,1.620,.007,.003)],[.0017,.0015,.0014],seg=9); vessel('Superficial temporal artery',s,[st[-2],sk(.071,1.636,.026,.003),sk(.062,1.652,.050,.003)],[.0012,.0007],sub='Frontal branch',seg=8); vessel('Superficial temporal artery',s,[st[-2],sk(.074,1.645,-.006,.003),sk(.066,1.680,-.028,.003)],[.0012,.0007],sub='Parietal branch',seg=8)
    vessel('Maxillary artery',s,[ec[-3],m(.0455,1.5695,-.0125),m(.0385,1.567,-.0070),m(.0340,1.568,.0040),m(.0300,1.574,.0160),m(.0240,1.580,.0270)],[.0016,.0013,.0009],seg=9)
    ms=V('Masseter',s); lo=ms[ms[:,1]<1.537]; fr=lo[lo[:,2].argmax()]; md=V('Mandible'); q=md[(md[:,0]*g>0)&(np.abs(md[:,2]-(fr[2]+.004))<.003)]; bd=q[q[:,1].argmin()]; X=lambda p,d=.004:onskin(p,d)
    fa_=vessel('Facial artery',s,[m(.0322,1.5165,.0112),m(.0320,1.5210,.0180),m(.0330,1.5170,.0250),bd+np.array([g*.0025,-.0028,0]),X(bd+m(.006,.010,.002),.0045),X(np.array([g*.030,1.549,.072])),X(np.array([g*.0215,1.571,.084])),X(np.array([g*.0130,1.596,.078]),.0035)],[.0015,.0014,.0012,.0010,.0007],seg=9)
    vessel('Superior thyroid artery',s,[m(.0314,1.5045,.0098),m(.0285,1.5040,.0165),m(.0245,1.4940,.0165),tcen+np.array([g*(twid+.0100),.0300,.0010])],[.0012,.0010,.0008],seg=8)
    tg=V('Tongue'); vessel('Lingual artery',s,[m(.0318,1.5110,.0118),m(.0275,1.5150,.0190),m(.0200,1.5170,.0270),tg.mean(0)+np.array([g*.009,-.006,.002])],[.0012,.0010,.0007],seg=8)
    vessel('Occipital artery',s,[m(.0348,1.5250,.0082),m(.0410,1.5380,-.0100),m(.0470,1.5520,-.0320),m(.0440,1.5660,-.0620),sk(.040,1.592,-.100,.004),sk(.034,1.625,-.115),sk(.028,1.655,-.112,.003)],[.0013,.0011,.0007],seg=8)
    sb=cl('Subclavian artery',s,None,k=24); o=sb[np.abs(np.abs(sb[:,0])-.031).argmin()]; vessel('Vertebral artery',s,[o,m(.0285,1.4430,-.0060),m(.0215,1.4600,-.0140),v0],[.0020,.0018,.0017,rv],seg=9)
    # veins
    jk=cl('Internal jugular vein',s,None,k=10)[2]; jug=[jk,jk*[.6,0,.6]+m(.0110,1.4600,.0066),m(.0315,1.4710,.0125),m(.0375,1.4830,.0065),m(.0412,1.4960,.0015),m(.0434,1.5100,-.0018),m(.0430,1.5280,-.0065),m(.0368,1.5470,-.0135),m(.0318,1.5600,-.0160),m(.0290,1.5685,-.0168)]; VES[s]=dict(jugular=np.array(jug)); vessel('Internal jugular vein',s,jug,[rj*1.05,.0045,.0047,.0049,.0047,.0042,.0036],'vein',seg=14)
    tr_=inner(['Occipital bone','Parietal bone','Temporal bone'],np.array([0,conf[1]-.001,-.045]),([0,0,1],[g,0,0],[0,1,0]),180,97,26,.0036); tr_[0]=conf; ts=vessel('Transverse sinus',s,tr_,[.0034,.0034,.0036],'vein',step=.004)
    vessel('Sigmoid sinus',s,[ts[-1],ts[-1]+m(-.003,-.011,.004),m(.0430,1.5740,-.0400),m(.0355,1.5670,-.0300),m(.0290,1.5685,-.0168)],[.0036,.0037,.0036],'vein',ease=1)
    ej=[m(.0530,1.5660,-.0085),sk(.062,1.545,-.012,.0045),sk(.058,1.515,-.012),sk(.057,1.485,-.012),m(.0560,1.4500,-.0040)]; sv=cl('Subclavian vein',s,None,k=24); vessel('External jugular vein',s,ej+[sv[np.abs(np.abs(sv[:,0])-.053).argmin()]],[.0018,.0021,.0023],'vein',seg=9)
    vessel('Retromandibular vein',s,[sk(.073,1.603,.001,.003),m(.0610,1.5830,-.0060),m(.0530,1.5660,-.0085)],[.0013,.0018],'vein',seg=8)
    vessel('Facial vein',s,[X(np.array([g*.0145,1.594,.077]),.0035),X(np.array([g*.0290,1.566,.073])),X(bd+m(.008,.012,-.006),.0045),bd+np.array([g*.0035,-.0030,-.0065]),m(.0400,min(bd[1]-.004,1.507),.0110),m(.0425,min(bd[1]-.010,1.500),.0015)],[.0010,.0014,.0018,.0021],'vein',seg=9)
for g,s in((1,'L'),(-1,'R')):
    m=lambda x,y,z:np.array([g*x,y,z]); A=lambda *a,**k:cl(*a,s,**k)
    # cauda equina: the roots leave the cord above its tip and hang past it. Those that leave the spine first lie outermost
    wide=lambda f:.0048*(1-f)+.0018*f; on=lambda f:CP[18]*(1-f)+CP[19]*f
    for i,(a,k) in enumerate([(k,vb.index(k+' vertebra')) for k in('L2','L3','L4','L5')]):
        f=-.05+.22*i; c=on(f); w=.0068-.0010*i; nerve('Cauda equina',s,[c+m(wide(f)*.7,.001,-.0005),c+m(wide(f)+.0014,-.009,-.0005),CP[19]+m(w*.92,-.010,-.001)]+[CP[j]+m(w,0,-.001) for j in range(20,k)]+[CP[k]+m(w+.0015,.005,0),CP[k]+m(.0205,-.0115,.0065)],.0011,fix=False)
    for j in range(3): f=.72+.12*j; c=on(f); w=.0026-.0008*j; nerve('Cauda equina',s,[c+m(wide(f)*.6,.001,-.0008),CP[19]+m(w+.0006,-.012,-.0015),CP[20]+m(w,0,-.002),CP[21]+m(w,0,-.002),CP[22]+m(w,0,-.0015),CP[23]+m(w+.0006,0,-.001*j),np.array([g*.0070,sac[:,1].max()-.016-.018*j,CP[23][2]-.014-.012*j]),np.array([g*(.0245-.003*j),sac[:,1].max()-.0285-.018*j,sac[:,2].mean()-.002-.012*j])],[.001,.001,.0014,.0022],fix=False)
    if g==1: nerve('Spinal cord','',[CP[19]+[0,.003,0],CP[20]+[0,0,-.0015],CP[21]+[0,0,-.0015],CP[22]+[0,0,-.001],CP[23]+[0,0,-.0005],np.array([0,sac[:,1].max()-.028,CP[23][2]-.022]),np.array([0,sac[:,1].max()-.055,CP[23][2]-.043])],.0005,sub='Filum terminale',fix=False,mat='nerve2',seg=6)
    # brachial plexus
    ax=A('Axillary artery'); sb=A('Subclavian artery'); br=A('Brachial artery'); r1=V('Rib 1',s); gate=np.array([ax[0][0]*.62+g*.002,r1[:,1].max()+.012,r1[:,2].mean()-.004]); hub=ax[len(ax)//2]
    for k in('C5','C6','C7','T1'): nerve('Brachial plexus',s,[lv(k)+m(.0050,.007,-.001),lv(k)+m(.0125,.003,.001),lv(k)+m(.0225,-.004,.004)],[.0014,.0017,.0021],sub='Roots and trunks',fix=False)
    for i,k in enumerate(['C5','C6','C7','T1']): nerve('Brachial plexus',s,[lv(k)+m(.022,-.004,.004),lv(k)*(.55)+gate*.45+m(0,.006-.004*i,0),gate+m(0,.006-.005*i,-.003+.002*i),ax[2]+m(.004,.006-.004*i,-.004+.003*i),hub+m(0,.004-.003*i,-.005+.003*i)],.0021,sub='Roots and trunks',skin=False)
    h=V('Humerus',s); y0,y1=h[:,1].min(),h[:,1].max(); q=h[h[:,1]<y0+.035]; mep=q[np.abs(q[:,0]).argmin()]; lep=q[np.abs(q[:,0]).argmax()]; hc=lambda y:h[np.abs(h[:,1]-y)<.012].mean(0)
    ua,ra=A('Ulnar artery',sub=None,k=16),A('Radial artery',k=16); io=A('Anterior interosseous artery'); fr=V('Flexor retinaculum',s); wr=fr.mean(0); pis=V('Pisiform',s).mean(0); nb=len(br)
    tips={k:V(f'Distal phalanx of {k}',s) for k in('thumb','index finger','middle finger','ring finger','little finger')}; mc={k:V(f'{k} metacarpal',s) for k in('1st','2nd','3rd','4th','5th')}
    f0=np.array([0,0,.011]); palm=wr+m(0,-.022,.004)
    med=nerve('Median nerve',s,[hub+m(0,-.004,.004),br[1]+m(.004,0,.004),br[nb//2]+m(.002,0,.006),br[-3]+m(-.007,0,.003),br[-1]+m(-.008,-.012,-.002),*[x+f0 for x in io[2:-2:2]],wr+m(0,.022,-.001),wr+np.array([0,0,-.004]),palm],.0022)
    for k,t in((('1st','thumb')),('2nd','index finger'),('3rd','middle finger')): nerve('Median nerve',s,[palm,mc[k].mean(0)+np.array([0,-.004,.012]),tips[t][:].mean(0)+np.array([0,.028,.009]),tips[t].mean(0)+np.array([0,0,.007])],.0009,sub='Digital branches',seg=5)
    uh=A('Ulnar artery',k=16); uln=nerve('Ulnar nerve',s,[hub+m(-.003,-.006,-.002),br[2]+m(-.006,0,-.004),br[nb//2]+m(-.009,0,-.010),mep+m(-.004,.03,-.011),mep+m(.004,.0,-.012),mep+m(.004,-.03,-.004),uh[7]+m(-.007,0,.002),uh[10]+m(-.006,0,.002),pis+m(.007,.012,.007),pis+m(.009,-.012,.007)],.0020)
    for k,t in(('5th','little finger'),('4th','ring finger')): nerve('Ulnar nerve',s,[uln[-1],mc[k].mean(0)+np.array([0,-.004,.012]),tips[t].mean(0)+np.array([0,.026,.009]),tips[t].mean(0)+np.array([0,0,.007])],.0009,sub='Digital branches',seg=5)
    Y=lambda t:y1-(y1-y0)*t; c1,c2,c3,c4=hc(Y(.27)),hc(Y(.42)),hc(Y(.58)),hc(Y(.74)); rad=nerve('Radial nerve',s,[hub+m(0,-.006,-.006),c1+m(-.016,0,-.006),c2+m(-.004,0,-.018),c3+m(.014,0,-.013),c4+m(.020,0,.004),lep+m(-.006,.012,.018),lep+m(-.004,-.016,.018)],.0023)
    nerve('Radial nerve',s,[rad[-1],ra[5]+m(.007,0,.002),ra[9]+m(.007,0,.002),ra[12]+m(.010,0,-.006),mc['1st'].mean(0)+m(.008,.012,-.012),mc['2nd'].mean(0)+m(.006,0,-.010)],.0014,sub='Superficial branch')
    rb,ub=V('Radius',s),V('Ulna',s); mid=lambda y:(rb[np.abs(rb[:,1]-y)<.02].mean(0)+ub[np.abs(ub[:,1]-y)<.02].mean(0))/2; ry=lambda t:rb[:,1].max()-np.ptp(rb[:,1])*t; nerve('Radial nerve',s,[rad[-1],rb[np.abs(rb[:,1]-ry(.12))<.01].mean(0)+m(.012,0,-.004),mid(ry(.3))+np.array([0,0,-.016]),mid(ry(.6))+np.array([0,0,-.015]),mid(ry(.95))+np.array([0,0,-.016])],.0015,sub='Posterior interosseous nerve')
    nerve('Musculocutaneous nerve',s,[hub+m(.004,0,.004),V('Coracobrachialis',s).mean(0)+m(.004,.01,.004),h[np.abs(h[:,1]-Y(.55))<.012].mean(0)+m(.0,0,.021),h[np.abs(h[:,1]-Y(.8))<.012].mean(0)+m(.012,0,.024),lep+m(.004,-.03,.022),ra[9]+m(.014,0,.006)],.0016)
    pc=A('Posterior circumflex humeral artery',k=8); sn=hc(Y(.16)); nerve('Axillary nerve',s,[hub+m(0,.002,-.006),sn+m(-.022,-.002,-.010),sn+m(-.006,0,-.021),sn+m(.013,0,-.017),sn+m(.021,.002,-.002),sn+m(.018,.003,.012)],.0019)
    # lumbosacral
    fa=A('Femoral artery',k=20); ei=A('External iliac artery',k=10); ps=V('Psoas major',s); py=lambda y:ps[np.abs(ps[:,1]-y)<.012]; edge=lambda y:py(y)[np.abs(py(y)[:,0]).argmax()]
    ing=fa[0]; fem=nerve('Femoral nerve',s,[lv('L3')+m(.022,-.012,.010),lv('L4')+m(.040,-.012,.014),lv('L5')+m(.060,-.012,.030),(lv('L5')+m(.068,-.03,.034)+ing+m(.013,.03,.0))/2,ing+m(.013,.022,-.002),ing+m(.013,-.012,.0)],.0028)
    nerve('Femoral nerve',s,[fem[-1],fa[4]+m(.006,0,.004),fa[9]+m(.005,0,.004),fa[13]+m(.0,0,.005),V('Tibia',s)[V('Tibia',s)[:,1]>V('Tibia',s)[:,1].max()-.05].mean(0)+m(-.036,-.01,-.012),V('Tibia',s).mean(0)+m(-.022,0,.0),V('Tibia',s)[V('Tibia',s)[:,1].argmin()]+m(-.014,.02,.014)],.0011,sub='Saphenous nerve')
    for dx,dy in((.03,-.11),(.012,-.14),(-.006,-.1)): nerve('Femoral nerve',s,[fem[-1],ing+m(.013+dx*.5,dy*.5,.004),ing+m(.013+dx,dy,-.002)],.0012,sub='Muscular branches',seg=5)
    hb=V('Hip bone',s); obz=V('Obturator externus',s).mean(0); nerve('Obturator nerve',s,[lv('L4')+m(.024,-.01,.002),lv('L5')+m(.044,-.03,-.002),(lv('L5')+obz)/2+m(.028,-.01,-.004),obz+m(.006,.026,.004),V('Adductor brevis',s).mean(0)+np.array([0,.02,.012]),V('Gracilis',s).mean(0)+m(.012,.08,.004)],.0016)
    pir=V('Piriformis',s).mean(0); isc=hb[hb[:,1]<hb[:,1].min()+.03].mean(0); fv=V('Femur',s); gt=fv[fv[:,1]>fv[:,1].max()-.06]; gt=gt[np.abs(gt[:,0]).argmax()]; pa=A('Popliteal artery',k=10); sz=np.array([g*.022,sac[:,1].mean()+.012,sac[:,2].min()+.055])
    for k in range(3): nerve('Sciatic nerve',s,[np.array([g*(.024-.003*k),sac[:,1].max()-.028-.018*k,sac[:,2].mean()-.002-.012*k]),pir+m(-.006,.004,.006)],.0028,sub='Sacral plexus',fix=False)
    split=pa[0]+m(.002,.07,-.020); hz=isc[2]*.5+gt[2]*.5; sci=nerve('Sciatic nerve',s,[pir+m(-.006,.004,.006),pir+m(.004,-.024,-.012),np.array([(isc[0]+gt[0])/2,isc[1]+.016,hz-.016]),V('Adductor magnus',s).mean(0)*np.array([1,1,0])+np.array([g*.012,.02,hz-.020]),split],.0050)
    pt=A('Posterior tibial artery',k=18); tb=V('Tibia',s); mm=tb[tb[:,1]<tb[:,1].min()+.02]; mm=mm[np.abs(mm[:,0]).argmin()]; nerve('Tibial nerve',s,[split,pa[3]+m(.003,0,-.012),pa[-2]+m(.004,0,-.010),pt[4]+m(.005,0,-.004),pt[9]+m(.004,0,-.004),pt[13]+m(.004,0,-.004),mm+m(.004,.010,-.018),mm+m(.008,-.012,-.016),V('Calcaneus',s).mean(0)+m(-.022,-.006,.03),V('2nd metatarsal',s).mean(0)+np.array([0,-.016,-.012])],.0027)
    fb=V('Fibula',s); ft=fb[fb[:,1]>fb[:,1].max()-.02].mean(0); neck=ft+np.array([0,-.028,0]); at=A('Anterior tibial artery',k=16); cf=nerve('Common fibular nerve',s,[split,(split+ft)/2+m(.014,.0,-.012),ft+m(.006,.012,-.016),neck+m(.011,.004,-.004),neck+m(.006,-.006,.012)],.0023)
    nerve('Common fibular nerve',s,[cf[-1],at[5]+m(.005,0,.003),at[9]+m(.004,0,.003),at[13]+m(.004,0,.003),V('Navicular',s).mean(0)+np.array([0,.004,.012]),V('1st metatarsal',s).mean(0)+m(.012,.010,.010)],.0014,sub='Deep fibular nerve')
    lm=fb[fb[:,1]<fb[:,1].min()+.02].mean(0); nerve('Common fibular nerve',s,[cf[-1],fb[np.abs(fb[:,1]-(fb[:,1].max()-.12))<.02].mean(0)+m(.016,0,.010),fb[np.abs(fb[:,1]-(fb[:,1].min()+.10))<.02].mean(0)+m(.004,0,.018),lm+m(-.018,.012,.030),V('3rd metatarsal',s).mean(0)+np.array([0,.013,.006])],.0014,sub='Superficial fibular nerve')
    # neck, chest and face
    neck=VES[s]; cc=A('Common carotid artery',k=10); ic=A('Internal carotid artery',k=10); tr=V('Trachea'); oe=V('Oesophagus'); hv=V('Left atrium'); lowcc=cc[-1]; oey=lambda y:oe[np.abs(oe[:,1]-y)<.012].mean(0)
    icv=ic[ic[:,1]<cc[0][1]+.07]; vag=nerve('Vagus nerve',s,[m(.0300,1.563,-.0105),m(.0375,1.535,-.0045),m(.0385,1.510,-.0010),m(.0345,1.489,-.0005),m(.0300,1.470,.0010),cc[2]+m(.007,0,-.007),cc[5]+m(.007,0,-.006),cc[-2]+m(.008,0,-.004),np.array([g*.020,tr[:,1].min()+.03,tr[:,2].mean()-.004]),np.array([g*.016,tr[:,1].min()-.012,tr[:,2].min()-.010]),oey(hv[:,1].mean())+m(.010,0,.002),oey(oe[:,1].min()+.02)+m(.007,0,.006),V('Stomach').mean(0)+np.array([.0,.045,.012])],.0015,fix=False)
    sc_=V('Scalenus anterior',s); dm=V('Diaphragm'); hw=V('Right atrium') if s=='R' else V('Ventricles'); hx=hw[np.abs(hw[:,0]-(hw[:,0].min() if s=='R' else hw[:,0].max())).argmin()]; nerve('Phrenic nerve',s,[lv('C4')+m(.026,-.004,.006),sc_[sc_[:,1]>sc_[:,1].mean()].mean(0)+np.array([0,0,.008]),sc_[sc_[:,1]<sc_[:,1].min()+.02].mean(0)+m(-.004,0,.009),np.array([g*.034,tr[:,1].min()+.02,hv[:,2].mean()+.012]),hx+m(.004,.03,-.002),hx+m(.005,-.015,.0),hx+m(.006,-.05,.004)],.0012,fix=False)
    ms=V('Masseter',s); ear=V('External ear'); ez=ear[ear[:,0]*g>0]; st=np.array([ez[:,0].mean()*.86,ez[:,1].min()+.004,ez[:,2].mean()+.006]); 
    def onface(p,inset=.0055): _,i=ST.query(p,k=4); return SK[i].mean(0)-norm(SN[i].mean(0))*inset
    root=onface(ms.mean(0)+m(.03,.012,-.02)); nerve('Facial nerve',s,[st,root],.0016,fix=False)
    for sb_,t in(('Temporal branch',m(.058,1.632,.066)),('Zygomatic branch',m(.050,1.594,.076)),('Buccal branch',m(.036,1.552,.090)),('Marginal mandibular branch',m(.026,1.520,.088)),('Cervical branch',m(.045,1.478,.034))): nerve('Facial nerve',s,[root,onface((root+t)/2+m(.02,0,0)),onface(t)],.0009,sub=sb_,seg=5,fix=False)
    # parotid gland, draped in front of and below the ear
    pc_=onface(ms.mean(0)+m(.03,.010,-.024),.011); nn=norm(SN[ST.query(pc_)[1]]); uu=norm(np.array([0,1,0])-nn*nn[1]); ff=np.cross(uu,nn); rng=np.random.default_rng(5); bl=[]
    while len(bl)<34:
        a,b,c=rng.uniform(-1,1,3)
        if a*a+b*b<1: bl.append((pc_+uu*a*.021*(1-.12*b)+ff*b*(.011+.004*a)+nn*c*.0022,rng.uniform(.0038,.0056)))
    def fp(X):
        d=np.full(len(X),1.); 
        for c,r in bl: d=smin(d,dball(X,c,r),.0035)
        return d
    OUT.append(('Parotid gland',s,'','gland',sdf(fp,pc_-.036,pc_+.036,56)))
    # palatine tonsil, lymph nodes
    jv=spline(neck['jugular'],15)[:12]; av=A('Axillary vein',k=8); fvn=A('Femoral vein',k=20); gs=A('Great saphenous vein',k=24)
    beans=[('Cervical lymph nodes',jv[1:-1],.0042,m(.009,0,.004)),('Axillary lymph nodes',av[1:],.0050,m(-.004,-.014,.004)),('Inguinal lymph nodes',np.vstack([fvn[0:3],gs[:2]]) if gs[0][1]>gs[-1][1] else fvn[0:4],.0056,m(-.004,.0,.014))]
    for nm,pp,r,off in beans:
        for i,c in enumerate(pp): 
            k=1 if i%2 else -1; OUT.append((nm,s,'','lymph',ball(c+off+m(.004*k,.004*k,.002*k),(r*.72,r*1.25,r*.7),12)))
        nerve(nm,s,[c+off for c in pp],.0009,fix=False,mat='lymph',seg=5)
# ---- the finer nerves: ribs, sympathetic chain, voice, scalp, jaw, shoulder blade, buttock, thigh, calf and sole
def ribline(k,s,n=22):                           # the lower border of a rib, from the spine round to its front end
    v=V('Rib %d'%k,s); g=1 if s=='L' else -1; c=np.array([0,0,-.02]); th=np.degrees(np.arctan2(v[:,0]*g,-(v[:,2]-c[2]))); a0,a1=np.percentile(th,[2,98]); out=[]
    for a in np.linspace(a0,a1,n):
        q=v[np.abs(th-a)<(a1-a0)/n*.9]
        if len(q)<3: continue
        lo=q[q[:,1]<q[:,1].min()+.004]; r=np.hypot(lo[:,0],lo[:,2]+.02); out.append(lo[r<=np.median(r)].mean(0)+np.array([0,-.0008,0]))
    return np.array(out)
asisv=lambda s:(lambda h:h[(h[:,2]*1.2+np.abs(h[:,0])*.6+h[:,1]*.25).argmax()])(V('Hip bone',s))
for g,s in((1,'L'),(-1,'R')):
    m=lambda x,y,z:np.array([g*x,y,z]); A=lambda *a,**k:cl(*a,s,**k)
    for k in range(1,13):                        # one under every rib
        r=ribline(k,s); r=r[2:] if k<12 else r[1:]; o=lv(f'T{k}'); q=np.vstack([o+m(.0065,-.010,-.001),o+m(.019,-.012,.001),r]); q=gf(q,.8,axis=0,mode='nearest'); nerve('Intercostal nerves' if k<12 else 'Subcostal nerve',s,q,[.0014,.0012,.0009],fix=False,seg=6)
        if k in(3,5,7,9,11): j=len(r)*5//9; x=r[j]; nerve('Intercostal nerves',s,[x,onskin(x+m(.012,-.004,.006),.006),onskin(x+m(.012,-.016,.036),.005)],.0006,sub='Lateral cutaneous branches',seg=5,fix=False)
    # sympathetic chain: a string of beads from the base of the skull to the tail bone
    body=lambda k:V(k if k in vb else k+' vertebra'); side=lambda n,dz:(lambda v:np.array([g*(np.abs(v[v[:,2]>v[:,2].max()-.030][:,0]).max()+.0022) if n[0]=='L' else g*.0205,(v[:,1].min()+v[:,1].max())/2-.002,v[:,2].max()+dz]))(body(n))
    ch=[('C2',lv('Axis (C2)')+m(.0235,-.004,.0215),(.0030,.0110,.0026)),('C6',lv('C6')+m(.0225,.002,.0240),(.0020,.0036,.0018)),('C7',lv('C7')+m(.0215,-.010,.0190),(.0034,.0050,.0024))]
    for k in range(2,13): v=body(f'T{k}'); hd=V(f'Rib {k}',s); hd=hd[np.abs(hd[:,0])<np.abs(hd[:,0]).min()+.012]; ch.append((f'T{k}',np.array([g*(np.abs(hd[:,0]).min()+.0085),hd[:,1].mean(),hd[:,2].max()+.0020]),(.0019,.0038,.0016)))
    for k in range(1,6): ch.append((f'L{k}',side(f'L{k}',-.0085),(.0019,.0044,.0016)))
    for i in range(4): ch.append((f'S{i}',np.array([g*(.0190-.0032*i),sac[:,1].max()-.030-.0165*i,(lambda q:q[:,2].max() if len(q) else sac[:,2].mean())(sac[(np.abs(sac[:,1]-(sac[:,1].max()-.030-.0165*i))<.006)&(np.abs(np.abs(sac[:,0])-(.0190-.0032*i))<.007)])+.0018]),(.0015,.0030,.0013)))
    nerve('Sympathetic trunk',s,[c for _,c,_ in ch],.00095,fix=False,seg=6)
    for n,c,r in ch:
        OUT.append(('Sympathetic trunk',s,'Ganglia' if n not in('C2','C7') else ('Superior cervical ganglion' if n=='C2' else 'Stellate ganglion'),'nerve',ball(c,r,12)))
        if n[0]=='T' or n in('L1','L2'): o=lv(n)+m(.0165,-.012,.001); nerve('Sympathetic trunk',s,[c,(c+o)/2+m(.001,0,.0),o],.0006,sub='Rami communicantes',seg=5,fix=False)
    # recurrent laryngeal nerve: down with the vagus, round a great artery, back up to the voice box
    tr=V('Trachea'); cr=V('Cricoid cartilage'); tcx=lambda y:(lambda q:np.array([g*(np.abs(q[:,0]-q[:,0].mean()).max()+.0030)+q[:,0].mean(),y,q[:,2].min()+.0015]))(tr[np.abs(tr[:,1]-y)<.010]); sbv=cl('Subclavian artery',s,None,k=24); arch=V('Arch of aorta'); y1=cr[:,1].min()
    if s=='L': u=arch[arch[:,1]<arch[:,1].max()-.020]; xx=np.array([.0215,arch[:,1].min(),arch[:,2].mean()-.012]); loopP=[np.array([.0300,arch[:,1].max()+.004,xx[2]+.010]),np.array([.0290,arch[:,1].mean(),xx[2]+.013]),xx+[.004,-.004,.004],xx+[-.003,-.004,-.004],np.array([.0150,arch[:,1].mean()+.004,tr[:,2].min()+.003])]
    else: o=sbv[np.abs(np.abs(sbv[:,0])-.028).argmin()]; loopP=[o+m(.0020,.014,.0075),o+m(.0020,.002,.0085),o+m(.0005,-.0075,.0010),o+m(-.004,-.002,-.0080)]
    yb=loopP[-1][1]; nerve('Recurrent laryngeal nerve',s,loopP+[tcx(y) for y in np.linspace(yb+.022,y1+.004,5)],.00085,fix=False,seg=6)
    # long thoracic nerve on serratus anterior, scapular nerve
    sa=V('Serratus anterior',s); ch_=lambda y:(lambda q:q[(np.abs(q[:,0])).argmax()] if len(q) else sa.mean(0))(sa[np.abs(sa[:,1]-y)<.010]); ytop=sa[:,1].max(); nerve('Long thoracic nerve',s,[lv('C6')+m(.026,-.006,.000),lv('C7')+m(.052,-.004,.002)]+[ch_(y)+m(.0015,0,.004) for y in np.linspace(ytop-.055,sa[:,1].min()+.05,6)],.0009,fix=False,seg=6)
    # scalp and face
    nerve('Greater occipital nerve',s,[lv('Axis (C2)')+m(.018,.006,-.010),onskin(m(.024,1.555,-.085),.012),onskin(m(.026,1.595,-.115),.0035),onskin(m(.030,1.640,-.118),.0032),onskin(m(.034,1.680,-.090),.0030)],[.0013,.0011,.0006],fix=False,seg=6)
    md=V('Mandible'); mh=md[(md[:,0]*g>0)]; ram=mh[mh[:,2]<mh[:,2].min()+.022]; lng=np.array([np.median(ram[:,0])-g*.0035,ram[:,1].min()+.034,ram[:,2].mean()+.004]); ch2=mh[np.abs(np.abs(mh[:,0])-.0235)<.003]; ch2=ch2[ch2[:,2]>.03]; men=np.array([g*.0245,(ch2[:,1].min()*.52+ch2[:,1].max()*.48),ch2[:,2].max()+.0012]); mid_=mh[np.abs(mh[:,2]-(lng[2]+men[2])/2)<.004]
    nerve('Inferior alveolar nerve',s,[m(.0250,1.582,-.0040),lng+m(-.004,.010,-.001),lng,np.array([mid_[:,0].mean(),mid_[:,1].min()+.0085,(lng[2]+men[2])/2]),men],[.0013,.0011,.0010],fix=False,seg=6); nerve('Inferior alveolar nerve',s,[men,onface(men+m(-.004,.006,.006),.0035),onface(men+m(-.012,.012,.008),.003)],.0007,sub='Mental nerve',seg=5,fix=False)
    mx=V('Maxilla',s) if IX['Maxilla'][0]['s'] else V('Maxilla'); q=mx[(mx[:,0]*g>.018)&(mx[:,0]*g<.030)]; inf=np.array([g*.0245,q[:,1].max()-.0085,0]); w=q[np.abs(q[:,1]-inf[1])<.003]; inf[2]=w[:,2].max()+.0008
    nerve('Infraorbital nerve',s,[m(.0245,1.5830,.0180),inf+np.array([0,.0050,-.022]),inf],.0011,fix=False,seg=6)
    for dx,dy in((-.012,.004),(-.004,-.012),(-.010,-.018),(.007,-.012)): nerve('Infraorbital nerve',s,[inf,onface(inf+m(dx*.6,dy*.6,.006),.004),onface(inf+m(dx,dy,.010),.003)],.0006,sub='Terminal branches',seg=5,fix=False)
    # buttock, pelvic floor
    pir=V('Piriformis',s).mean(0); gm=V('Gluteus minimus',s); nerve('Superior gluteal nerve',s,[np.array([g*.030,sac[:,1].max()-.030,sac[:,2].mean()-.006]),pir+m(.0,.022,.0),gm.mean(0)+m(-.018,.010,-.012),gm.mean(0)+m(.016,.012,-.004),V('Tensor fasciae latae',s).mean(0)+m(-.006,.060,-.004)],.0013,fix=False,seg=6)
    hb=V('Hip bone',s); sp=hb[(hb[:,2]<hb[:,2].min()+.060)&(hb[:,1]<hb[:,1].mean())]; sp=sp[(np.abs(sp[:,0])-sp[:,1]*.0).argmin()]; tu=hb[hb[:,1]<hb[:,1].min()+.022].mean(0); nerve('Pudendal nerve',s,[np.array([g*.020,sac[:,1].max()-.066,sac[:,2].mean()-.022]),sp+m(-.0010,.004,-.0050),tu+m(-.0175,.020,.004),tu+m(-.024,.012,.032),np.array([g*.012,tu[1]+.022,tu[2]+.058])],.0014,fix=False,seg=6)
    # thigh: the skin nerve that tight belts pinch
    asv=asisv(s); th=lambda y,x,z,d=.0050:onskin(m(x,y,z),d); nerve('Lateral cutaneous nerve of thigh',s,[lv('L3')+m(.024,-.016,.004),lv('L4')+m(.055,-.020,.010),(lv('L5')+m(.060,0,.03)+asv)/2+m(.010,.012,-.006),asv+m(-.0100,-.006,.002),th(asv[1]-.060,abs(asv[0])+.020,.040),th(asv[1]-.140,abs(asv[0])+.030,.030),th(asv[1]-.260,abs(asv[0])+.030,.015)],[.0014,.0013,.0008],fix=False,seg=6)
    # calf and sole
    ss=cl('Small saphenous vein',s,None,k=16); fb=V('Fibula',s); lm=fb[fb[:,1]<fb[:,1].min()+.02].mean(0); mt5=V('5th metatarsal',s); pq=OUT[[i for i,o in enumerate(OUT) if o[0]=='Tibial nerve' and o[1]==s][0]][4][0]; tk=pq[np.abs(pq[:,1]-(fb[:,1].max()+.03))<.012].mean(0)
    nerve('Sural nerve',s,[tk,ss[3]+m(.004,0,-.001),ss[6]+m(.004,0,0),ss[9]+m(.004,0,0),ss[12]+m(.004,0,0),lm+m(.002,.004,-.020),lm+m(.006,-.022,-.002),mt5[mt5[:,2]<mt5[:,2].mean()].mean(0)+m(.008,.008,0)],[.0013,.0011,.0008],seg=6)
    tb=V('Tibia',s); mm=tb[tb[:,1]<tb[:,1].min()+.02]; mm=mm[np.abs(mm[:,0]).argmin()]; ca=V('Calcaneus',s).mean(0); mp=lambda k,d:V(f'{k} metatarsal',s).mean(0)+np.array([0,-.016+d,0]); st0=mm+m(.008,-.012,-.016)
    nerve('Medial plantar nerve',s,[st0,ca+m(-.024,-.004,.040),V('Navicular',s).mean(0)+m(-.004,-.026,.004),mp('1st',-.002)+m(.008,0,-.006),mp('1st',0)+np.array([0,-.004,.034])],[.0014,.0012,.0008],fix=False,seg=6)
    for a_,b_ in(('2nd',.030),('3rd',.028)): nerve('Medial plantar nerve',s,[mp('1st',-.002)+m(.008,0,-.010),mp(a_,-.001),mp(a_,-.001)+np.array([0,-.004,b_])],.0007,sub='Digital branches',seg=5,fix=False)
    nerve('Lateral plantar nerve',s,[st0,ca+m(-.014,-.020,.030),V('Cuboid',s).mean(0)+m(.0,-.022,-.004),mp('4th',-.002)+m(.004,0,-.008),mp('4th',0)+np.array([0,-.004,.030])],[.0014,.0012,.0008],fix=False,seg=6); nerve('Lateral plantar nerve',s,[V('Cuboid',s).mean(0)+m(.0,-.022,-.004),mp('5th',-.001),mp('5th',-.001)+np.array([0,-.004,.028])],.0007,sub='Digital branches',seg=5,fix=False)
# ---- fat in the grooves of the heart, packed round its arteries
hv=[(V(n),next(p for p in IX[n])['F'],next(p for p in IX[n])['N']) for n in('Ventricles','Right atrium','Left atrium')]; big=np.concatenate([p['V'] for n in('Left coronary artery','Right coronary artery','Cardiac veins','Coronary sinus') for p in IX[n] if n=='Coronary sinus' or (re.search('^Trunk|Circumflex branch|circumflex branch|^Great cardiac|Middle cardiac|Right coronary|Posterior interventricular|^Left coronary',p['sub']) and not re.search('irst|Diagonal|Marginal|Obtuse',p['sub'])) or not p['sub']]); KB=cKDTree(big)
import sub as SB
vv=[];ff=[];o=0
for v,f,n in hv:
    v,f=SB.loop(v,f); n=vnorm(v,f); db,_=KB.query(v); lum=np.sin(v[:,0]*620+1)*np.sin(v[:,1]*710)+np.sin(v[:,2]*660+v[:,0]*300); cen=hv[0][0].mean(0); outw=np.einsum('ij,ij->i',n,norm(v-cen))>-.15; w=.0082+.0016*np.sin(v[:,1]*170+v[:,0]*230)
    h=np.clip(1-db/w,0,1)**.8*(.0007+.0030*np.clip((db-.0006)/.0032,0,1)); h=h*(1+.25*lum); h=SB.blur(h*outw,f,1); keep=(h[f].max(1)>.0005); q=np.unique(f[keep]); mp_=np.full(len(v),-1); mp_[q]=np.arange(len(q)); vv.append(v[q]+n[q]*(h[q]-.0005)[:,None]); ff.append(mp_[f[keep]]+o); o+=len(q)
OUT.append(('Epicardial fat','','','fat',(np.concatenate(vv),np.concatenate(ff))))
# thyroid: two lobes hugging the trachea, joined by the isthmus
cr=V('Cricoid cartilage'); th=V('Thyroid cartilage'); tr=V('Trachea'); y0=cr[:,1].min()-.012; tc=tr[np.abs(tr[:,1]-y0)<.012].mean(0); tw=np.ptp(tr[np.abs(tr[:,1]-y0)<.012][:,0])/2
def fth(X):
    d=np.full(len(X),1.)
    for g in(1,-1):
        a=tc+np.array([g*(tw+.0070),-.012,.001]); b=tc+np.array([g*(tw+.0095),.027,-.003]); q=(X-(a+b)/2); u=np.clip((q[:,1]+.019)/.038,0,1); c=a+(b-a)*u[:,None]; e=(X-c)/np.array([.82,1,1.25]); d=smin(d,np.linalg.norm(e,axis=1)-(.0102-.0060*u**1.3),.004)
    d=smin(d,np.maximum(np.abs(X[:,1]-(tc[1]-.007))-.0070,np.abs(np.linalg.norm((X-tc)[:,[0,2]],axis=1)-(tw+.0042))-.0034+np.where(X[:,2]<tc[2],.02,0)),.004); return np.maximum(d,-(np.linalg.norm((X-tc)[:,[0,2]],axis=1)-(tw+.0009)))
OUT.append(('Thyroid gland','','','thyroid',sdf(fth,tc-np.array([.034,.030,.026]),tc+np.array([.034,.042,.026]),90)))
for g,s in((1,'L'),(-1,'R')):
    for dy in(.012,-.008): OUT.append(('Parathyroid glands',s,'','fat',ball(tc+np.array([g*(tw+.0068),dy,-.0112]),(.0021,.0032,.0016),10)))
# thoracic duct: from the cisterna chyli up beside the aorta to the left venous angle
az=cl('Azygos vein',None); sv=cl('Subclavian vein','L'); jl=cl('Internal jugular vein','L'); ang=(jl[-1]+sv[np.abs(sv[:,0]).argmin()])/2
OUT.append(('Thoracic duct','','','lymph',tube(np.array([lv('L2')+[.004,-.004,.036],lv('L1')+[.002,0,.034],lv('T10')+[-.002,0,.030],lv('T7')+[0,0,.030],lv('T5')+[.008,0,.032],lv('T2')+[.016,.004,.030],lv('T1')+[.026,.018,.034],ang+[.0,.006,-.004]]),[.0034,.0028,.0017,.0017,.0017,.0018,.002,.002],8)))
OUT.append(('Thoracic duct','','Cisterna chyli','lymph',ball(lv('L2')+[.004,-.006,.036],(.004,.012,.004),12)))
print(len(OUT),'pieces',collections.Counter(o[0] for o in OUT)); pickle.dump(OUT,open('addon_raw.pkl','wb'))
