"""Medical objects for the real cases: things that get into a body, or are put there. Real sizes, in metres.
Loose ones are modelled round the origin and placed by a lesson; the rest already sit where they belong in the body."""
import pickle,re,numpy as np,collections
from kit import *
from geom import vnorm
import sub as SB
P=pickle.load(open('parts.pkl','rb')); FN=pickle.load(open('detail.pkl','rb')); IX=collections.defaultdict(list)
for p in P: IX[p['n']].append(p)
def V(n,s=None): return np.concatenate([p['V'] for p in IX[n] if not s or p['s'] in(s,'')])
def cl(n,s=None,k=14,top=True):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra; from scipy.spatial import cKDTree
    L=[p for p in IX[n] if not s or p['s'] in(s,'')]; v,f=join(*[(p['V'],p['F']) for p in L]); e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); q=cKDTree(v).query_pairs(.0035,output_type='ndarray'); e=np.vstack([e,q]) if len(q) else e
    w=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1)+1e-6; A=coo_matrix((w,(e[:,0],e[:,1])),shape=(len(v),)*2).tocsr(); i=v[:,1].argmax() if top else v[:,1].argmin(); d=dijkstra(A,False,i); d[~np.isfinite(d)]=np.nan; m=np.nanmax(d); out=[v[(d>=m*a/k)&(d<=m*(a+1)/k)].mean(0) for a in range(k) if ((d>=m*a/k)&(d<=m*(a+1)/k)).sum()>2]; return np.array(out)
OUT=[]; add=lambda n,m,mat='metal',tint=None,sub='',T=None: OUT.append(part('props',n,m,mat,tint,'',sub,T))
def aim(m,a,b=(0,1,0),at=(0,0,0)):                     # turn a thing modelled along +Y so that it points along a
    a,b=norm(a),norm(b); v=np.cross(b,a); c=a@b; K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); R=np.eye(3)+K+K@K/(1+c+1e-9); return m[0]@R.T+np.asarray(at),m[1]
rng=np.random.default_rng(4)
# the iron bar that went through Phineas Gage: 1.09 m long, 32 mm thick, drawn out to a 6 mm point. Origin: 26 cm below the point
bar=lathe([(0,-.83),(.0145,-.83),(.0159,-.826),(.0159,-.03),(.0148,.03),(.0110,.12),(.0068,.20),(.0032,.258),(.0010,.261),(0,.2615)],32); fz=V('Frontal bone'); zy=V('Zygomatic bone','L'); inn=np.array([.0405,zy[:,1].min()-.006,.058]); outp=np.array([.0085,fz[:,1].max()-.001,.030]); add('Iron bar',aim(bar,outp-inn,at=(inn+outp)/2+norm(outp-inn)*.055),'metal','#5d5a55')
print('bar in',inn.round(3),'out',outp.round(3))
# blood under the skull
sk=V('Temporal bone','L'); c=np.array([sk[:,0].max()-.0085,1.628,.004]); add('Blood under the skull',(lambda m:(m[0]*(1+.05*np.sin(m[0][:,1:2]*180)*np.sin(m[0][:,2:3]*150)),m[1]))(ball((0,0,0),(.0105,.031,.037),40)),'blood'); OUT[-1]['V']=OUT[-1]['V']+c
# loose: stone, stent, syringe
v,f=ball((0,0,0),.0025,30); v=v*(1+.20*np.sin(v[:,:1]*4100)*np.sin(v[:,1:2]*3700+1)+.13*rng.normal(size=(len(v),1)).clip(-1.4,1.4)); add('Stone',(v,f),'paint','#b98a4e')
S=[]
for k in range(7):
    for d in(1,-1): t=np.linspace(0,1,34); a=k*2*np.pi/7+d*t*np.pi*2.1; S.append(tube(np.stack([.00155*np.cos(a),(t-.5)*.018,.00155*np.sin(a)],1),.00011,4,smooth=False,caps=False))
add('Stent',join(*S),'metal','#c9d2d6')
sy=[lathe([(0,.0),(.00018,.0006),(.00040,.0016),(.00040,.0385),(0,.0385)],10)]; add('Syringe',sy[0],'metal','#d5dcdf','Needle'); add('Syringe',lathe([(0,.036),(.0019,.036),(.0028,.044),(.0030,.050),(0,.050)],20),'gloss','#3f7fb8','Hub'); add('Syringe',lathe([(.0052,.050),(.0070,.0515),(.0070,.108),(.0098,.108),(.0098,.110),(.0058,.110),(.0058,.0525),(.0052,.0525)],30),'glass','#e6f2f4','Barrel'); add('Syringe',lathe([(0,.056),(.0056,.056),(.0056,.0615),(.0022,.0625),(.0022,.134),(.0078,.134),(.0078,.137),(0,.137)],24),'gloss','#e8e4da','Plunger')
# gallstones, a swallowed... inhaled peanut
gb=V('Gallbladder'); gc=gb.mean(0); lo=gb[gb[:,1]<np.percentile(gb[:,1],35)].mean(0)
for i,(o,r) in enumerate((((0,.002,0),.0052),((.006,.008,.001),.0044),((-.005,.010,.002),.0046),((.001,.016,-.002),.0040),((.003,-.005,.003),.0038))): v,f=ball((0,0,0),1,16); v=np.sign(v)*np.abs(v)**.72; add('Gallstones',(v*r*rng.uniform(.88,1.1,3)+(lo*.7+gc*.3)+np.array(o),f),'gloss','#c7a04a')
tr=V('Trachea'); mb=[p for p in P if re.search('ronch',p['n']) and p['pack']=='lungs' and p['V'][:,0].mean()<-.005]; mbv=min(mb,key=lambda p:abs(p['V'][:,0]).min())['V'] if mb else tr; ca=np.array([tr[:,0].mean(),tr[:,1].min(),tr[:,2].mean()]); q=mbv[np.abs(mbv[:,0]-ca[0]+.022)<.006]; pc=q.mean(0) if len(q) else ca+[-.02,-.012,0]; ax=norm(pc-ca); pn=join(ball((0,-.0042,0),(.0044,.0052,.0044),24),ball((0,.0042,0),(.0040,.0050,.0040),24)); v,f=pn; v=v*(1+.03*np.sin(v[:,1:2]*3000)); add('Peanut',aim((v,f),ax,at=pc),'paint','#c98f4d'); print('peanut',pc.round(3),'carina',ca.round(3))
# clots that form in a leg vein and lodge in the lung
pv=np.vstack([cl('Femoral vein','L',14)[9:],cl('Popliteal vein','L',8)[:5]]); add('Clot in the leg',tube(spline(pv,26),[.0022,.0040,.0044,.0042,.0044,.0038,.0018],12,smooth=False),'blood')
pa=[p for p in IX['Pulmonary artery'] if p['V'][:,0].mean()<0]; big=max(pa,key=lambda p:np.ptp(p['V'],0).min()) if pa else IX['Pulmonary artery'][0]; pv_=big['V']; c=pv_.mean(0); a=np.linalg.svd(pv_-c,full_matrices=False)[2][0]; t=(pv_-c)@a; ends=[pv_[np.abs(t-x)<.004].mean(0) for x in(t.min()+.006,(t.min()+t.max())/2,t.max()-.006)]; add('Clot in the lung',tube(spline(np.array(ends),16),[.0030,.0050,.0052,.0048,.0026],12,smooth=False),'blood'); print('lung clot',np.round(ends,3).tolist())
# a tube threaded from the elbow to the heart, as Werner Forssmann did to himself
names=[('Basilic vein','L',False),('Axillary vein','L',False),('Subclavian vein','L',False),('Brachiocephalic vein','L',True)]; path=[]
for n,s,top in names:
    if n not in IX: print('no vein',n); continue
    q=cl(n,s,12,True); last=path[-1] if path else np.array([.23,1.09,.02]); q=q if np.linalg.norm(q[0]-last)<np.linalg.norm(q[-1]-last) else q[::-1]; path+=list(q)
sv=cl('Superior vena cava',None,8,True); ra=V('Right atrium').mean(0); path+=list(sv)+[ra+[.004,.012,0],ra+[.008,-.004,.004]]; path=np.array(path); from scipy.ndimage import gaussian_filter1d as gf
path=gf(spline(path,170),3.2,axis=0,mode='nearest'); out0=path[0]+np.array([.030,-.055,.050]); path=np.vstack([spline(np.array([out0,path[0]+[.014,-.030,.022],path[0]]),16)[:-1],path]); add('Heart catheter',tube(path,.0016,8,smooth=False),'gloss','#2f2a28'); print('catheter length cm',round(np.linalg.norm(np.diff(path,axis=0),axis=1).sum()*100,1))
# a hip joint after John Charnley: small steel ball, plastic cup
fv=V('Femur','L'); h=fv[(fv[:,1]>fv[:,1].max()-.075)]; md=h[h[:,0]<np.percentile(h[:,0],18)]; A_=np.column_stack([2*md,np.ones(len(md))]); so=np.linalg.lstsq(A_,(md**2).sum(1),rcond=None)[0]; hc=so[:3]; shaft=lambda y:fv[np.abs(fv[:,1]-y)<.006].mean(0); y0=fv[:,1].max(); s1,s2=shaft(y0-.085),shaft(y0-.200); nk=s1+np.array([-.004,.034,.003])
add('Artificial hip',join(ball(hc,.0118,30),tube(np.array([hc,hc*.35+nk*.65,nk]),[.0066,.0072,.0086],14),tube(np.array([nk,s1+[-.001,.004,0],(s1+s2)/2,s2]),[.0092,.0098,.0074,.0040],16)),'metal','#cfd6d9','Ball and stem'); cup=lathe([(.0121,0),(.0121*.7071,.0121*.7071),(0,.0121),(0,.0222),(.0222*.38,.0222*.925),(.0222*.7071,.0222*.7071),(.0222*.925,.0222*.38),(.0222,0)],36); add('Artificial hip',aim(cup,(-.62,.70,.18),at=hc),'gloss','#f4f1e6','Plastic cup'); print('hip centre',hc.round(3),'radius mm',round(1000*np.sqrt(so[3]+hc@hc),1))
# a donated kidney sits low in the pelvis, not up beside the old ones
kd=next(p for p in IX['Kidney'] if p['s']=='L') if any(p['s']=='L' for p in IX['Kidney']) else IX['Kidney'][0]; hb=V('Hip bone','R'); c=kd['V'].mean(0); dst=np.array([hb[:,0].mean()+.018,hb[:,1].max()-.062,hb[:,2].mean()+.044]); kv=(kd['V']-c)*[1,1,1]*.96; bl=V('Urinary bladder' if 'Urinary bladder' in IX else 'Bladder'); ei=cl('External iliac artery','R',8); ev=cl('External iliac vein','R',8); hil=dst+np.array([.018,0,.004]); add('Donor kidney',(kv+dst,kd['F']),'kidney',None,'Kidney'); add('Donor kidney',tube(np.array([hil,ei[3]*.45+hil*.55+[0,.004,.006],ei[3]]),[.0030,.0026,.0030],10),'artery',None,'Artery'); add('Donor kidney',tube(np.array([hil+[0,-.006,-.003],ev[4]*.5+hil*.5+[0,-.004,.002],ev[4]]),[.0044,.0040,.0044],10),'vein',None,'Vein'); add('Donor kidney',tube(np.array([hil+[0,-.012,.003],hil*.6+bl.mean(0)*.4+[0,-.010,.010],np.array([bl[:,0].min()+.008,bl[:,1].mean()+.010,bl[:,2].mean()+.004])]),.0022,10),'ureter',None,'Ureter'); print('donor kidney at',dst.round(3))
# a pacemaker under the left collar bone, its lead down the great vein into the heart
sk=next(p for p in P if p['n']=='Skin'); from scipy.spatial import cKDTree; KT=cKDTree(sk['V']); cb=V('Clavicle','L').mean(0); _,i=KT.query(cb+np.array([.012,-.052,.06])); n=norm(sk['N'][i]); pcen=sk['V'][i]-n*.0115; up=norm(np.array([0,1,0])-n*n[1]); rt=np.cross(up,n); bx=rbox((0,0,0),(.044,.040,.0078),.0036,4); v=bx[0]; v=v[:,:1]*rt+v[:,1:2]*up+v[:,2:3]*n+pcen; add('Pacemaker',(v,bx[1]),'metal','#bcc6ca','Box'); sb=cl('Subclavian vein','L',14); j=np.abs(np.abs(sb[:,0])-.075).argmin(); bc=cl('Brachiocephalic vein','L',12,True); sb=sb[j:] if np.abs(sb[-1,0])<np.abs(sb[0,0]) else sb[:j+1][::-1]; bc=bc if np.linalg.norm(bc[0]-sb[-1])<np.linalg.norm(bc[-1]-sb[-1]) else bc[::-1]; ve=V('Right ventricle cavity') if 'Right ventricle cavity' in IX else V('Ventricles'); ap=ve[(ve[:,0]-ve[:,1]*1.2).argmax()]; tv=V('Tricuspid valve').mean(0); ld=np.vstack([pcen+up*.018-rt*.012*0,sb,bc,sv,ra+[.004,.010,0],tv,(tv+ap)/2+[0,-.008,0],ap*.9+ve.mean(0)*.1]); add('Pacemaker',tube(gf(spline(ld,120),2.0,axis=0,mode='nearest'),.0011,8,smooth=False),'gloss','#39434a','Lead')
# shock pads: two patches of skin lifted off by a millimetre
def pad(c,w,h,k=22):
    _,i=KT.query(c); n=norm(sk['N'][KT.query(c,k=60)[1]].mean(0)); up=norm(np.array([0,1,0])-n*n[1]); rt=np.cross(up,n); g=np.linspace(-1,1,k); a,b=[x.ravel() for x in np.meshgrid(g,g)]; q=np.maximum((np.abs(a)**6+np.abs(b)**6)**(1/6),1e-9); m=np.maximum(np.abs(a),np.abs(b)); a,b=a*m/q,b*m/q     # a square with round corners
    V_=[]; o=sk['V'][i]
    for x,y in zip(a,b): r=BV.ray_cast(Vector(o+rt*x*w+up*y*h+n*.07),Vector(-n),.16); V_.append((np.array(r[0])+n*.0022) if r[0] is not None else o+rt*x*w+up*y*h)
    F_=[(j*k+l,j*k+l+1,(j+1)*k+l+1) for j in range(k-1) for l in range(k-1)]+[(j*k+l,(j+1)*k+l+1,(j+1)*k+l) for j in range(k-1) for l in range(k-1)]; V_=np.array(V_); e=(np.maximum(np.abs(np.tile(g,k)),np.abs(np.repeat(g,k)))>.99); V_[e]-=n*.0026; F_=np.array(F_); nn=np.cross(V_[F_[:,1]]-V_[F_[:,0]],V_[F_[:,2]]-V_[F_[:,0]]).sum(0); return V_,(F_ if nn@n>0 else F_[:,::-1])
import bpy; from mathutils import Vector; from mathutils.bvhtree import BVHTree
vv,ff=SB.loop(sk['V'],sk['F']); sk=dict(V=vv,F=ff,N=vnorm(vv,ff)); KT=cKDTree(vv); BV=BVHTree.FromPolygons(vv.tolist(),ff.tolist()); add('Shock pads',pad(np.array([-.072,1.335,.13]),.036,.052),'paint','#e9eef0','Right'); add('Shock pads',pad(np.array([.150,1.190,.06]),.036,.052),'paint','#e9eef0','Left')
# a plastic lens for the eye close-up
le=[p for p in FN if p['space']=='eye' and p['n']=='Lens']
if le:
    v=np.concatenate([p['V'] for p in le]); c=v.mean(0); ext=np.ptp(v,0); ax=np.eye(3)[ext.argmin()]; R=np.sort(ext)[1]/2*.66; th=R*.16; opt=lathe([(0,-th),(R*.5,-th*.8),(R*.95,-th*.25),(R,0),(R*.95,th*.25),(R*.5,th*.8),(0,th)],40); L=[opt]
    for s in(1,-1): a=np.linspace(0,2.0,14); L.append(tube(np.stack([s*(R*.96+R*.42*np.sin(a*.8))*np.cos(a*.55),0*a,s*(R*.96+R*.42*np.sin(a*.8))*np.sin(a*.55)],1),R*.035,6))
    add('Lens implant',aim(opt,ax,at=c),'glass','#bfe3f5','Lens'); add('Lens implant',aim(join(*L[1:]),ax,at=c),'gloss','#3a78c2','Arms'); print('eye lens at',c.round(4),'axis',ax,'R',round(R,4))
for p in OUT:
    p['sys']='medical'; p['pack']='propseye' if p['n']=='Lens implant' else 'props'          # the lens is tiny, so it gets a pack with a fine grid of its own
print(len(OUT),'pieces',sum(len(p['F']) for p in OUT),'triangles',list(dict.fromkeys(p['n'] for p in OUT))); pickle.dump(OUT,open('props.pkl','wb'))
