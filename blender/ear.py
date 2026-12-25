"""Middle and inner ear, modelled in millimetres and seated in the temporal bone."""
import numpy as np,pickle
from kit import *
E=[]; O=np.array([.0475,1.590,-.009])
def place(m,g): V,F=m; W=V*1e-3*np.array([g,1,1])+O*np.array([g,1,1]); return W,(F if g>0 else F[:,::-1])
X=lambda m:rot(m,'z',-90)                       # lathe axis Y -> X (lateral is +)
def build(g,s):
    def add(n,m,mat,T=None,sub='',err=.01): V,F=place(m,g); E.append(dict(part('body',n,(V*1000,F),mat,None,s,sub,T,err,1e-3),sys='sensory'))
    c=lambda x,y,z:np.array([x,y,z],float)
    can=lathe([(3.4,0),(4.3,0),(4.1,8),(4.4,16),(5.2,23),(4.2,23),(3.5,16),(3.3,8)],40,40,320); V,F=X(can); V=V.copy(); V[:,1]+=1.2*np.sin(V[:,0]/24*np.pi); add('Ear canal',(V,F),'skinin')
    add('Eardrum (tympanic membrane)',X(lathe([(.05,-1.7),(2.2,-1.0),(4.5,0),(4.5,.28),(2.2,-.7),(.05,-1.42)],40)),'membrane')
    add('Malleus',sdf(lambda P:smin(dball(P,(-2.7,5.1,.1),(1.25,1.5,1.25)),smin(dcap(P,c(-2.5,4.2,0),c(-1.65,-.3,0),.62,.38),dcap(P,c(-2.4,3.4,0),c(-1.4,3.2,.6),.4,.25),.3),.6),(-4.6,-1.2,-2),(-.6,7,2),72),'ossicle',1800)
    add('Incus',sdf(lambda P:smin(smin(dball(P,(-3.8,5.0,-1.7),(1.15,1.45,1.2)),dcap(P,c(-3.9,5.1,-2.4),c(-4.0,5.2,-4.6),.8,.34),.5),smin(dcap(P,c(-3.9,4.2,-1.7),c(-4.6,.7,-1.4),.7,.36),dcap(P,c(-4.6,.7,-1.4),c(-5.2,.4,-1.4),.36,.34),.3),.6),(-5.8,-.4,-5.4),(-2.3,7,-.2),72),'ossicle',1800)
    add('Stapes',join(tube([(-5.35,.4,-1.4),(-5.75,.4,-1.4)],.36,10,n=4),tube([(-5.7,.4,-1.4),(-6.4,.4,-2.35),(-7.2,.4,-2.6),(-7.75,.4,-2.55)],[.26,.22,.2,.26],8),tube([(-5.7,.4,-1.4),(-6.4,.4,-.45),(-7.2,.4,-.2),(-7.75,.4,-.25)],[.26,.22,.2,.26],8),ball((-7.95,.4,-1.4),(.24,.78,1.5),18)),'ossicle')
    add('Vestibule',ball((-10,.5,-1.3),(2.0,2.4,2.5),26),'innerear')
    t=np.radians(np.linspace(-35,245,40)); C=[]
    for ce,e1,e2,sb in((c(-9.8,1.5,-5.0),c(1,0,0),c(0,0,-1),'Lateral canal'),(c(-10.6,4.0,-1.4),norm(c(.7,0,.7)),c(0,1,0),'Anterior canal'),(c(-11.6,1.6,-4.2),norm(c(.7,0,-.7)),c(0,1,0),'Posterior canal')):
        P=ce+3.1*(np.cos(t)[:,None]*e1+np.sin(t)[:,None]*e2); am=P[2]; add('Semicircular canals',join(tube(np.vstack([c(-10,.6,-1.6),P,c(-10.2,.8,-1.8)]),.52,10,n=70),ball(am,(.95,.95,.95),14)),'innerear',sub=sb)
    u=np.linspace(0,1,150); a=u*2.6*2*np.pi; R=3.7*(1-u)**.8+.55; L=np.c_[R*np.cos(a),R*np.sin(a),4.4*u**1.15]; ax=norm(c(.42,-.12,.9)); e1=norm(np.cross(c(0,1,0),ax)); e2=np.cross(ax,e1); base=c(-9.8,-1.6,1.6); Q=base+L[:,:1]*e1+L[:,1:2]*e2+L[:,2:]*ax; add('Cochlea',tube(np.vstack([c(-9.8,-.4,-.4),Q]),np.interp(np.linspace(0,1,151),[0,.05,1],[1.3,1.25,.55]),14,smooth=False),'innerear')
    add('Round window',X(mv(lathe([(.05,-.12),(1.0,-.12),(1.0,.12),(.05,.12)],20),(0,0,0))) if 0 else mv(X(lathe([(.05,-.12),(1.0,-.12),(1.0,.12),(.05,.12)],20)),(-8.0,-2.6,.2)),'membrane')
    st=np.array([-34.5,-20,-17.]); add('Cochlear nerve',tube([base+ax*1.2,c(-13,-1.6,.2),c(-20,-3,-3),(c(-20,-3,-3)+st)/2,st],[.55,.8,.95,1.0,1.0],10),'nerve'); add('Vestibular nerve',tube([c(-10.4,1.2,-2),c(-13,1.2,-2),c(-20,-1.4,-4),(c(-20,-1.4,-4)+st)/2+c(0,1.4,0),st+c(0,1.6,0)],[.5,.7,.85,.95,.95],10),'nerve')
    add('Eustachian tube',tube([(-4,-2.4,3.4),(-9,-6,9),(-18,-12,17),(-30,-20,26)],[1.1,.9,1.1,1.7],12),'membrane')
build(1,'L'); build(-1,'R'); pickle.dump(E,open('ear.pkl','wb')); print(len(E),sum(len(p['F']) for p in E))
