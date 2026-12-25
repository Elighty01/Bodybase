"""Teaching models of things too small to scan. Built by hand, not to scale."""
import numpy as np,pickle
from kit import *
M=[]; rg=np.random.default_rng(7)
def add(sp,n,m,mat='gloss',tint=None,sub='',T=None,s='',err=.02): M.append(part(sp,n,m,mat,tint,s,sub,T,err,.1))
# ---- neuron
S='neuron'; D=[]
for a,b,L in[(20,25,.55),(75,60,.5),(130,40,.52),(200,30,.5),(255,55,.55),(315,20,.6),(100,85,.42),(165,-8,.42),(350,-6,.4)]:
    a,b=np.radians(a),np.radians(b); d=np.array([np.cos(a)*np.cos(b),np.sin(b),np.sin(a)*np.cos(b)]); o=np.array([0,.62,0]); p1=o+d*L*.62; D.append((o+d*.16,p1,.075,.036))
    for k in(1,-1): q=norm(d+np.cross(d,[.3,.2,1])*.55*k+rg.normal(size=3)*.15); p2=p1+q*L*.5; D.append((p1,p2,.034,.017)); D+= [(p2,p2+norm(q+rg.normal(size=3)*.6)*L*.26,.016,.008) for _ in range(2)]
def fn(X):
    d=dball(X,(0,.62,0),(.23,.25,.22)); 
    for a,b,r0,r1 in D: d=smin(d,dcap(X,a,b,r0,r1),.045 if r0>.05 else .02)
    return smin(d,dcap(X,(0,.45,0),(0,.27,0),.10,.043),.05)
dn=sdf(fn,(-.85,.1,-.85),(.85,1.25,.85),150); v,f=dn; top=v[f].mean(1)
def sel(m,mask): V,F=m; return V,F[mask]
rad=np.linalg.norm(top-np.array([0,.62,0]),axis=1); so=rad<.27; hil=(top[:,1]<.44)&(np.hypot(top[:,0],top[:,2])<.12)
add(S,'Dendrites',sel(dn,~so&~hil),'membrane','#e8a24b',T=9000); add(S,'Cell body (soma)',sel(dn,so&~hil),'membrane','#e58f3c',T=2200); add(S,'Axon hillock',sel(dn,hil),'membrane','#d9742c',T=500)
add(S,'Nucleus',ball((0,.63,0),.1,28),'gloss','#7b4a9e'); add(S,'Nucleolus',ball((.02,.65,.03),.035,14),'gloss','#4a2768')
ax=spline([(0,.30,0),(.05,.0,.03),(-.05,-.4,-.02),(.0,-.78,0)],120); add(S,'Axon',tube(ax,.034,12,smooth=False),'membrane','#e58f3c')
seg=np.linspace(6,112,6)
for i in range(5):
    a,b=int(seg[i]),int(seg[i+1])-3; q=ax[a:b+1]; t=np.linspace(0,1,len(q)); add(S,'Myelin sheath',tube(q,.045+.048*np.clip(np.minimum(t,1-t)*7,0,1)**.5,22,smooth=False),'gloss','#f3e3bd'); mid=q[len(q)//2]; add(S,'Schwann cell nucleus',ball(mid+np.array([.05*(-1)**i,0,.078]),(.028,.05,.018),14),'gloss','#8d6bb0')
    if i: add(S,'Node of Ranvier',tube(ax[a-3:a+1],.042,14,smooth=False),'gloss','#36b8a6')
e=ax[-1]; T_=[]
for k in range(6): a=k*1.05+.4; p=e+np.array([np.cos(a)*.26*(1+.4*(k%2)),-.26-.05*(k%3),np.sin(a)*.2]); T_+=[tube([e,e+np.array([0,-.06,0]),(e+p)/2+np.array([0,-.02,0]),p],[.03,.024,.018,.016],9),ball(p,(.05,.042,.05),14)]
add(S,'Axon terminals',join(*T_),'membrane','#e58f3c')
# ---- synapse
S='synapse'; pr=[(.13,1.05),(.14,.92),(.22,.80),(.44,.68),(.58,.5),(.6,.34),(.52,.2),(.40,.15),(.02,.14)]; pr=spline(np.c_[pr,np.zeros(len(pr))],46)[:,:2]; n2=np.gradient(pr,axis=0); n2=norm(np.c_[n2[:,1],-n2[:,0]]); inn=pr+n2*.035
inn[:,0]=np.maximum(inn[:,0],.012); add(S,'Presynaptic terminal',lathe(np.vstack([pr,inn[::-1]]),44,62,298),'membrane','#e9a24c')
for i in range(30):
    for _ in range(200):
        c=np.array([rg.uniform(-.48,.48),rg.uniform(.24,.66) if i>9 else rg.uniform(.22,.27),rg.uniform(-.3,.36)])
        if np.hypot(c[0],c[2])<.5-.5*max(0,c[1]-.5): break
    add(S,'Synaptic vesicles',ball(c,.052,14),'gloss','#5fb6c9')
add(S,'Mitochondrion',rot(tube([(-.16,.62,.05),(0,.66,.05),(.15,.62,.05)],.075,16),'z',12),'gloss','#c4543f')
add(S,'Neurotransmitter',join(*[ball((rg.normal()*.24,rg.uniform(-.02,.11),rg.normal()*.2),.017,8) for _ in range(54)]),'gloss','#f6d14a')
pp=[(.02,-.16),(.5,-.17),(.7,-.12),(.82,-.02),(.9,.0),(.92,-.05),(.84,-.12),(.72,-.24),(.5,-.29),(.02,-.29)]; add(S,'Postsynaptic membrane',lathe(pp,56),'membrane','#7fb08a')
for i,(x,z) in enumerate([(0,0),(.2,.08),(-.2,.05),(.38,-.02),(-.4,0),(.1,.26),(-.12,.27),(.3,.24),(-.33,.24),(.05,-.25)]): add(S,'Receptors',join(tube([(x-.028,-.22,z),(x-.03,-.1,z),(x-.045,-.055,z)],[.024,.026,.034],10),tube([(x+.028,-.22,z),(x+.03,-.1,z),(x+.045,-.055,z)],[.024,.026,.034],10)),'gloss','#b45aa0')
# ---- sarcomere (one contractile unit, lying across the screen)
S='sarcomere'; hx=[(0,0)]+[(.33*np.cos(k*np.pi/3),.33*np.sin(k*np.pi/3)) for k in range(6)]; thin=set()
for y,z in hx:
    add(S,'Myosin (thick filament)',tube([(-.52,y,z),(0,y,z),(.52,y,z)],[.02,.05,.05,.05,.05,.05,.02],12,n=14),'gloss','#a8324a')
    for k in range(6): a=np.pi/6+k*np.pi/3; thin.add((round(y+.19*np.cos(a),3),round(z+.19*np.sin(a),3)))
    H=[ball((sg*(.13+.055*j),y+.078*np.cos(j*1.05+sg),z+.078*np.sin(j*1.05+sg)),(.026,.02,.02),8) for sg in(1,-1) for j in range(7)]; add(S,'Myosin heads',join(*H),'gloss','#e0607a')
    for sg,sb in((1,'Right half'),(-1,'Left half')): t=np.linspace(0,1,90); add(S,'Titin',tube(np.c_[sg*(.5+.40*t),y+.03*np.cos(t*50),z+.03*np.sin(t*50)],.009,6,smooth=False),'gloss','#58a7c4',sub=sb)
for sg,sb in((1,'Right half'),(-1,'Left half')):
    add(S,'Actin (thin filament)',join(*[tube([(sg*.92,y,z),(sg*.14,y,z)],.019,8,n=10) for y,z in thin]),'gloss','#e9b13f',sub=sb); add(S,'Z disc',rot(lathe([(.012,-.03),(.6,-.03),(.63,0),(.6,.03),(.012,.03)],6),'z',90) if 0 else mv(rot(lathe([(.012,-.028),(.6,-.028),(.62,0),(.6,.028),(.012,.028)],48),'z',90),(sg*.93,0,0)),'gloss','#4c9a86',sub=sb)
add(S,'M line',mv(rot(torus((0,0,0),.42,.016,1,seg=8),'z',90),(0,0,0)),'gloss','#8c97a0'); 
# ---- nephron
S='nephron'; g=np.array([-.47,.60,0]); arc=lambda r:[(r*np.sin(t),r*np.cos(t)) for t in np.linspace(.35,np.pi-.12,26)]
add(S,"Bowman's capsule",mv(lathe(np.vstack([arc(.27),arc(.245)[::-1]]),44,70,290),g),'membrane','#efc79a')
t=np.linspace(0,2*np.pi,260,endpoint=False); K=np.c_[np.sin(5*t)*np.cos(2*t),np.cos(5*t)*.95,np.sin(5*t)*np.sin(2*t)+.35*np.cos(7*t)]; K=norm(K)*(.15+.035*np.sin(9*t))[:,None]; add(S,'Glomerulus',mv(tube(K,.031,9,smooth=False,closed=True),g),'gloss','#d2362c')
add(S,'Afferent arteriole',tube([(-1.02,1.0,0),(-.78,.98,.02),(-.60,.90,.02),(-.52,.74,0)],[.065,.062,.058,.045],14),'gloss','#d2362c'); add(S,'Efferent arteriole',tube([(-.42,.74,0),(-.36,.90,.02),(-.22,1.0,.0),(-.05,1.02,-.08),(.05,.95,-.16)],[.032,.036,.034,.032,.026],12),'gloss','#b9433f')
add(S,'Proximal convoluted tubule',tube([(-.47,.345,0),(-.48,.22,.04),(-.36,.13,.12),(-.22,.2,.16),(-.2,.36,.1),(-.08,.47,.02),(.06,.42,.1),(.05,.27,.18),(-.08,.22,.14),(-.1,.08,.05),(-.06,-.02,0),(-.05,-.1,0)],[.058]+[.066]*9+[.05,.032],15,n=110),'membrane','#e08f63')
add(S,'Loop of Henle',tube([(-.05,-.1,0),(-.05,-.4,0),(-.05,-.8,0),(0,-.9,.0),(.06,-.8,0),(.06,-.5,0)],[.031,.03,.03,.032,.033,.036],12,n=60),'membrane','#e6bd58',sub='Descending limb'); add(S,'Loop of Henle',tube([(.06,-.5,0),(.06,-.2,0),(.06,.05,-.02),(.08,.2,-.05)],[.036,.05,.052,.05],12,n=40),'membrane','#c99a33',sub='Ascending limb')
add(S,'Distal convoluted tubule',tube([(.08,.2,-.05),(.1,.5,-.08),(-.05,.68,-.06),(-.17,.76,.05),(-.05,.82,.1),(.12,.76,.08),(.2,.62,.12),(.3,.56,.05),(.32,.7,-.02),(.45,.72,0),(.62,.66,0)],.05,14,n=100),'membrane','#7fb2c6')
add(S,'Collecting duct',join(tube([(.66,1.0,0),(.66,.4,0),(.65,-.3,0),(.64,-1.05,0)],[.07,.075,.085,.105],18),tube([(.95,.62,0),(.8,.6,0),(.67,.5,0)],[.045,.045,.05],12),tube([(.95,.2,.05),(.8,.16,.03),(.67,.08,0)],[.045,.045,.05],12)),'membrane','#6f86c2')
V1=[tube([(.05,.95,-.16),(-.12,.6,-.2),(-.16,.2,-.12),(-.15,-.3,-.02),(-.15,-.75,0),(-.06,-1.0,.0)],.018,8,n=70)]; V2=[tube([(-.06,-1.0,0),(.12,-1.0,0),(.17,-.75,0),(.17,-.2,.0),(.22,.2,-.1),(.4,.5,-.2),(.36,1.05,-.2)],[.018,.018,.02,.022,.026,.034,.05],8,n=80)]
for y in(-.75,-.55,-.35,-.15,.05): V2.append(tube([(-.15,y,-.01),(-.02,y-.03,.075),(.17,y+.02,0)],.012,7))
for a in np.linspace(0,5.5,6): V1.append(tube([(-.16,.2+.05*a,-.12),(-.05+.1*np.cos(a),.18+.06*a,.24),(.22,.2+.05*a,-.05)],.012,7))
add(S,'Peritubular capillaries',join(*V1),'gloss','#c8423c',sub='Arterial side'); add(S,'Peritubular capillaries',join(*V2),'gloss','#5a6fb8',sub='Venous side')
# ---- alveoli
S='alveoli'; cs=[(0,.0,0),(.34,.02,.05),(-.34,.0,.06),(.17,-.3,.12),(-.18,-.3,.1),(0,.1,-.33),(.33,-.18,-.24),(-.33,-.18,-.24),(.0,-.5,-.05),(.36,.3,-.1),(-.36,.3,-.1),(0,.18,.32),(.3,-.55,-.02),(-.3,-.55,-.02),(0,-.28,-.4)]; cs=np.array(cs)*1.05; rs=np.array([.27]+[.25]*14)
def un(X,k,dr): 
    d=np.full(len(X),9.)
    for c,r in zip(cs,rs): d=smin(d,np.linalg.norm(X-c,axis=1)-(r-dr),k)
    return d
def shell(X): 
    a=un(X,.02,0); b=np.min([np.linalg.norm(X-c,axis=1)-(r-.028) for c,r in zip(cs,rs)],0); duct=dcap(X,(0,.95,0),(0,.1,0),.075); a=smin(a,dcap(X,(0,.62,0),(0,.2,0),.115),.08); d=np.maximum(a,-np.minimum(b,duct)); cut=np.maximum(X[:,2]-.16-.28*X[:,0],-9); return np.maximum(d,cut)
add(S,'Alveolar wall',sdf(shell,(-.72,-.95,-.75),(.72,.62,.62),150),'membrane','#efb0a4',T=26000,err=.01)
ring=[(.115+.018*np.sin(k*np.pi/2),y) for y in()]; add(S,'Terminal bronchiole',lathe([(.105,.56),(.135,.56),(.135,1.0),(.105,1.0)],36),'membrane','#efd2bd'); add(S,'Smooth muscle bands',join(*[torus((0,y,0),.142,.022,1,seg=10) for y in(.62,.70,.78,.86,.94)]),'gloss','#b4473d')
Q=[]
while len(Q)<150:
    c=cs[rg.integers(len(cs))]; q=c+norm(rg.normal(size=3))*.27
    for _ in range(4): 
        e=1e-3; gr=np.array([(un(q[None]+e*np.eye(3)[k],.02,0)-un(q[None]-e*np.eye(3)[k],.02,0))[0]/(2*e) for k in range(3)]); q=q-gr*(un(q[None],.02,0)[0]-.012)
    if q[2]<.12+.28*q[0] and all(np.linalg.norm(q-p)>.115 for p in Q) and not(np.hypot(q[0],q[2])<.16 and q[1]>.2): Q.append(q)
Q=np.array(Q); from scipy.spatial import cKDTree
_,nb=cKDTree(Q).query(Q,k=5); E={tuple(sorted((i,int(j)))) for i in range(len(Q)) for j in nb[i][1:4]}; Cb=[];Cr=[]
for i,j in E:
    if np.linalg.norm(Q[i]-Q[j])>.27: continue
    pth=spline([Q[i],Q[j]],7)
    for k in range(1,6): pth[k]-=norm(pth[k]-cs[np.linalg.norm(cs-pth[k],axis=1).argmin()])*(un(pth[k][None],.02,0)[0]-.012)
    (Cb if Q[i][0]+Q[j][0]<0 else Cr).append(tube(pth,.0135,6,smooth=False,caps=False))
add(S,'Capillary net',join(*Cb),'gloss','#4c66b0',sub='Oxygen-poor side'); add(S,'Capillary net',join(*Cr),'gloss','#d0352c',sub='Oxygen-rich side')
add(S,'Pulmonary arteriole',tube([(-.32,1.05,-.05),(-.3,.8,-.08),(-.36,.62,-.12),(-.52,.45,-.16)],[.055,.05,.04,.028],12),'gloss','#4c66b0'); add(S,'Pulmonary venule',tube([(.32,1.05,-.05),(.3,.8,-.08),(.36,.62,-.12),(.52,.45,-.16)],[.055,.05,.04,.028],12),'gloss','#d0352c')
# ---- skin block
S='skinblock'; X0,X1,Z0,Z1=-.8,.8,-.5,.5; top_=lambda x,z:.62+.02*np.sin(x*9+z*5)+.012*np.cos(z*17); pap=lambda x,z:.44+.05*np.sin(x*21)*np.cos(z*19+.5); hyp=lambda x,z:-.12+.05*np.sin(x*5+1)+.04*np.cos(z*6)
bx=lambda X:np.maximum(np.maximum(X0-X[:,0],X[:,0]-X1),np.maximum(Z0-X[:,2],X[:,2]-Z1))
for n,hi_,lo_,tt,mt in(('Epidermis',top_,pap,'#8a5a40','gloss'),('Dermis',pap,hyp,'#e0a48c','membrane'),('Hypodermis (fat)',hyp,lambda x,z:-.75+0*x,'#efcf7c','fat')): add(S,n,sdf(lambda X:np.maximum(bx(X),np.maximum(X[:,1]-hi_(X[:,0],X[:,2]),lo_(X[:,0],X[:,2])-X[:,1]))*.7,(-.86,-.8,-.56),(.86,.7,.56),110),mt,tt,T=7000,err=.006)
for i,(x,z,ln) in enumerate([(-.42,.5,1),(.05,.5,1),(.5,-.1,1)]):
    b=np.array([x+.12,-.22,z]); t_=np.array([x-.04,.63,z]); add(S,'Hair shaft',tube([b,(b+t_)/2,t_,t_+np.array([-.06,.2,.02]),t_+np.array([-.18,.42,.03])],[.02,.024,.022,.02,.008],10),'gloss','#2c1d18'); add(S,'Hair follicle',join(tube([b+np.array([.004,-.02,0]),(b+t_)/2,t_-np.array([0,.03,0])],[.062,.05,.042],14),ball(b+np.array([.006,-.03,0]),(.075,.07,.07),18)),'gloss','#c77b56')
    c=(b+t_)/2+np.array([.085,.11,0]); add(S,'Sebaceous gland',join(*[ball(c+d,.05,14) for d in np.array([(0,0,0),(.05,.03,.01),(.045,-.045,0),(-.01,.05,.01)])]),'gloss','#f0cf6d'); add(S,'Arrector pili muscle',tube([b+np.array([-.05,.12,0]),(x-.2,.22,z),(x-.3,.42,z)],[.03,.028,.018],10),'gloss','#b8433a')
tt=np.linspace(0,1,90); co=np.c_[.30+.075*np.cos(tt*38)*(1-.3*tt),-.16+.1*np.sin(tt*9)*.6,.44+.06*np.sin(tt*38)]; add(S,'Sweat gland',tube(np.vstack([co,[(.33,.0,.5),(.30,.2,.5),(.33,.4,.5),(.31,.52,.5),(.32,.64,.5)]]),.021,8,n=220),'gloss','#7cc0cf')
add(S,'Artery',tube([(-.82,-.3,.42),(-.4,-.34,.46),(.1,-.3,.47),(.5,-.36,.46),(.82,-.3,.42)],.034,12),'gloss','#d0352c'); add(S,'Vein',tube([(-.82,-.42,.44),(-.3,-.46,.48),(.2,-.42,.48),(.82,-.45,.44)],.042,12),'gloss','#4c66b0')
for x in(-.62,-.18,.22,.68): add(S,'Capillary loops',join(tube([(x,-.31,.47),(x+.01,.1,.5),(x-.02,.34,.5),(x,.45,.5)],[.014,.012,.01,.009],7),tube([(x,.45,.5),(x+.03,.46,.5),(x+.05,.33,.5),(x+.04,0,.5),(x+.04,-.43,.48)],[.009,.009,.01,.013,.015],7)),'gloss','#c04a4a')
add(S,'Sensory nerve',tube([(-.82,-.58,.46),(-.5,-.54,.5),(-.2,-.56,.5),(.0,-.5,.5),(.02,-.38,.5)],.02,8),'gloss','#f1c93f'); add(S,'Pacinian corpuscle (deep pressure)',join(*[ball((.03,-.30,.49),(.05+.0*k,.085,.05),20) for k in range(1)]),'gloss','#e9d9a0'); add(S,"Meissner's corpuscle (light touch)",join(tube([(-.2,-.56,.5),(-.27,-.1,.5),(-.3,.3,.5),(-.29,.4,.5)],.01,6),ball((-.29,.425,.5),(.022,.04,.022),14)),'gloss','#f1c93f')
# ---- vessel walls, telescoped
S='vessel'
def shellp(r0,r1,y0,y1): return [(r0,y0),(r1,y0),(r1,y1),(r0,y1)]
for n_,x,L in(('Artery',-.62,[(.115,.15,.95,'Tunica intima','#f3c9b5'),(.15,.30,.62,'Tunica media','#c2473c'),(.30,.36,.28,'Tunica externa','#e6d2b0')]),('Vein',.22,[(.20,.225,.95,'Tunica intima','#d9cfe6'),(.225,.275,.62,'Tunica media','#a35a6b'),(.275,.35,.28,'Tunica externa','#d8cdb9')])):
    for r0,r1,y1,nn,cc in L: add(S,nn,mv(lathe(shellp(r0,r1,-.9,y1),40,0 if n_=='Artery' else 35,360 if n_=='Artery' else 325),(x,0,0)),'membrane',cc,sub=n_)
for k in(1,-1): add(S,'Vein valve',mv(sdf(lambda X:np.maximum(np.abs(X[:,1]-(.10+.9*np.abs(X[:,0])*1.0-.35*np.abs(X[:,2])))-.016,np.maximum(np.hypot(X[:,0],X[:,2])-.205,-k*X[:,0]+.004))*.6,(-.24,-.12,-.24),(.24,.34,.24),64),(.22,-.05,0)),'membrane','#e7dff0',T=900)
add(S,'Capillary',mv(lathe(shellp(.05,.062,-.9,.6),20),(.80,0,0)),'membrane','#e08a7a')
def rbc(c,r=.05): return mv(rot(rot(lathe([(.001,-.10*r*3),(.45*r,-.13*r*3),(.8*r,-.19*r*3),(r,0),(.8*r,.19*r*3),(.45*r,.13*r*3),(.001,.10*r*3)],18),'x',rg.uniform(0,180)),'z',rg.uniform(0,180)),c)
add(S,'Red blood cells',join(*[rbc((-.62+rg.uniform(-.06,.06),y,rg.uniform(-.05,.05)),.045) for y in np.linspace(-.7,1.02,13)],*[rbc((.22+rg.uniform(-.13,.13),y,rg.uniform(-.1,.1)),.045) for y in np.linspace(.35,1.0,12)],*[rbc((.80,y,0),.044) for y in np.linspace(-.85,.72,9)]),'gloss','#c5281f')
# ---- villus, opened at the front
S='villus'; pf=[(.36,-.95),(.34,-.4),(.33,.2),(.30,.55),(.2,.78),(.02,.86)]; o_=spline(np.c_[pf,np.zeros(6)],40)[:,:2]; dn_=norm(np.c_[np.gradient(o_[:,1]),-np.gradient(o_[:,0])]); i_=o_-dn_*.075; i_[:,0]=np.maximum(i_[:,0],.012)
add(S,'Epithelium (absorptive cells)',lathe(np.vstack([o_,i_[::-1]]),52,55,305),'membrane','#efa98f'); add(S,'Microvilli (brush border)',join(*[tube([p:=np.array([r*np.sin(a),y,r*np.cos(a)]),p+np.array([n0*np.sin(a),n1,n0*np.cos(a)])*.05],[.011,.008],5,n=3) for (r,y),(n0,n1) in zip(o_[2:-2:2],dn_[2:-2:2]) for a in np.radians(np.arange(60,301,14 if r>.2 else 30))]),'gloss','#f6cdb8')
add(S,'Goblet cells (mucus)',join(*[ball(((r-.03)*np.sin(a),y,(r-.03)*np.cos(a)),(.045,.06,.045),12) for r,y,a in[(.34,-.5,1.02),(.33,.1,5.25),(.31,.5,1.1),(.34,-.75,5.2),(.33,-.1,1.05)]]),'gloss','#8fc3b0')
add(S,'Lacteal (lymph vessel)',tube([(0,-.98,-.02),(0,-.3,-.02),(0,.5,-.02)],[.075,.07,.06],16),'gloss','#8dbb62'); L_=[];R_=[]
for k in(1,-1): (L_ if k>0 else R_).append(tube([(-.17*k,-.98,.02),(-.17*k,-.2,.02),(-.13*k,.45,.02),(0,.66,.0)],[.026,.022,.018,.014],10))
for y in np.linspace(-.8,.5,9): (L_ if y>-.1 else R_).append(tube([(-.17,y,.02),(-.09,y+.05,.10),(.09,y+.05,.10),(.17,y,.02)],.0105,7))
add(S,'Capillaries',join(*L_),'gloss','#d0352c',sub='Arterial side'); add(S,'Capillaries',join(*R_),'gloss','#4c66b0',sub='Venous side')
# ---- long bone, cut open, with a real sponge of trabeculae
S='bonecut'; W=lambda y:.17+.21*np.clip((y-.35)/.55,0,1)**1.7+.13*np.clip((-.55-y)/.4,0,1)**1.7; ys=np.linspace(-.95,.88,60); sh=[(W(y),y) for y in ys]+[(.33,.96),(.2,1.02),(.012,1.04)]; q=np.array(sh); inn=[(max(.012,r-(.075 if -.5<y<.45 else .03)),y-(.03 if y>.9 else 0)) for r,y in sh]
add(S,'Compact bone',lathe(np.vstack([q,np.array(inn)[::-1]]),56,55,305),'bone'); 
def spo(X):
    y=X[:,1]; r=np.hypot(X[:,0],X[:,2]); p=X*34; gy=np.abs(np.sin(p[:,0])*np.cos(p[:,1])+np.sin(p[:,1])*np.cos(p[:,2])+np.sin(p[:,2])*np.cos(p[:,0]))/34-.0095; rim=np.interp(y,q[:,1],q[:,0])-.03; a=np.arctan2(X[:,0],X[:,2]); wedge=np.where(np.abs(a)<np.radians(55),1,-1)*np.minimum(r,.2)*.4; end=np.minimum(.40-y,y+.60); return np.maximum(np.maximum(gy,r-rim),np.maximum(np.maximum(end,y-1.0),wedge))
add(S,'Spongy bone',sdf(spo,(-.42,-.96,-.42),(.42,1.02,.42),170),'bone','#e3c79c',T=26000,err=.012); add(S,'Marrow cavity (yellow marrow)',tube([(0,-.57,0),(0,-.1,0),(0,.36,0)],[.085,.092,.085],20),'fat'); 
add(S,'Periosteum',lathe([(W(y)+.004,y) for y in np.linspace(-.86,-.12,24)]+[(W(y)+.026,y) for y in np.linspace(-.12,-.86,24)],40,95,265),'membrane','#e6b9a4'); add(S,'Articular cartilage',lathe([(.35,.87),(.34,.95),(.21,1.03),(.012,1.05),(.012,1.09),(.23,1.07),(.375,.97),(.385,.87)],56,55,305),'cartilage'); add(S,'Growth plate line',lathe([(.012,.62),(.262,.62),(.262,.64),(.012,.64)],44,57,303),'cartilage'); add(S,'Nutrient artery',join(tube([(.62,.12,-.1),(.4,.1,-.06),(.18,.02,-.02),(.05,-.02,.09)],[.024,.024,.02,.018],10),tube([(.05,-.02,.09),(.03,.18,.10),(.02,.34,.09)],[.016,.013,.01],8),tube([(.05,-.02,.09),(.02,-.25,.10),(0,-.5,.09)],[.016,.013,.01],8)),'gloss','#d0352c')
pickle.dump(M,open('micro.pkl','wb')); import collections; c=collections.Counter()
for p in M: c[p['space']]+=len(p['F'])
print(dict(c))
