"""Per-muscle fibre coordinates (streaks run along the real pull direction) and a tendon mask."""
import numpy as np, re
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import spsolve
from scipy.ndimage import gaussian_filter1d
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def pca(V): c=V.mean(0); w,E=np.linalg.eigh(np.cov((V-c).T)); return c,E[:,::-1].T
def lapl(V,F):
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); e=np.concatenate([e,e[:,::-1]])
    w=1/(np.linalg.norm(V[e[:,0]]-V[e[:,1]],axis=1)+1e-5); A=coo_matrix((w,(e[:,0],e[:,1])),shape=(len(V),)*2).tocsr(); return A
def default(V,F,tend=1.0):
    c,E=pca(V); a=E[0]; t=(V-c)@a; r=np.ptp(t)+1e-9; tn=(t-t.min())/r
    lo,hi=tn<.05,tn>.95; A=lapl(V,F); d=np.asarray(A.sum(1)).ravel(); fix=lo|hi
    try:
        L=diags(d+1e-6)-A; fr=~fix; b=A[fr][:,hi]@np.ones(hi.sum()); u=tn.copy(); u[lo]=0; u[hi]=1; x=spsolve(L[fr][:,fr].tocsc(),b+1e-6*tn[fr]); u[fr]=x
        if not np.isfinite(u).all(): raise ValueError
    except Exception: u=tn
    u=np.clip(u,0,1); q=np.argsort(np.argsort(u))/len(u)      # rank keeps bins even
    q=.5*q+.5*tn; nb=22; b=np.clip((q*nb).astype(int),0,nb-1); C=np.zeros((nb,3)); ok=np.zeros(nb,bool)
    for i in range(nb):
        k=b==i
        if k.sum()>2: C[i]=V[k].mean(0); ok[i]=1
    ix=np.arange(nb); C=np.stack([np.interp(ix,ix[ok],C[ok,j]) for j in range(3)],1); C=gaussian_filter1d(C,1.2,axis=0,mode='nearest')
    T=np.gradient(C,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-9
    n=E[1]-T[0]*(E[1]@T[0]); n/=np.linalg.norm(n); R=[]
    for i in range(nb): n=n-T[i]*(n@T[i]); n/=np.linalg.norm(n)+1e-9; R.append((n.copy(),np.cross(T[i],n)))
    e1=np.array([x[0] for x in R]); e2=np.array([x[1] for x in R]); p=np.clip(q*nb-.5,0,nb-1)
    I=lambda M:np.stack([np.interp(p,ix,M[:,j]) for j in range(3)],1)
    w=V-I(C); w1=(w*I(e1)).sum(1); w2=(w*I(e2)).sum(1); g=np.array([np.sqrt((w1[b==i]**2+w2[b==i]**2)).mean() if (b==i).any() else np.nan for i in range(nb)])
    g=np.interp(ix,ix[~np.isnan(g)],g[~np.isnan(g)]); g=gaussian_filter1d(g,1,mode='nearest'); gm=np.quantile(g,.9); gv=np.interp(p,ix,g); k=gm/np.maximum(gv,.18*gm)
    end=np.maximum(ss(.36,.02,q),ss(.64,.98,q)); td=end*ss(.78,.34,gv/gm)*tend+ss(.045,.0,np.minimum(q,1-q))*.8
    s=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]); return w1*k,w2*k,np.interp(p,ix,s),np.clip(td,0,1)
def fan(V,F,pick,rad=None,tcore=.10,trim=0):
    i=pick(V); P=V[np.argsort(np.linalg.norm(V-V[i],axis=1))[:max(6,len(V)//60)]].mean(0); c,E=pca(V); n=E[2]; d=V-P; a0=(c-P); a0=a0-n*(a0@n); a0/=np.linalg.norm(a0)+1e-9; b0=np.cross(n,a0)
    r=np.linalg.norm(d,axis=1); R=r.max(); th=np.arctan2(d@b0,d@a0); td=ss(tcore*2.2,tcore*.5,r/R)+(ss(1-trim,1,r/R) if trim else 0)
    return th*R*.62,(d@n),r,np.clip(td,0,1)
def direction(V,F,dv,td=None):
    dv=np.array(dv,float); dv/=np.linalg.norm(dv); c,E=pca(V); n=E[2]; b=np.cross(n,dv); 
    if np.linalg.norm(b)<.2: b=np.cross(E[1],dv)
    b/=np.linalg.norm(b); return (V-c)@b,(V-c)@np.cross(dv,b),(V-c)@dv,td if td is not None else np.zeros(len(V))
def cyl(V,F,ang,sd,td=None,R=.135):
    ph=np.arctan2(V[:,0]*sd,V[:,2]+.02)*R; y=V[:,1]-V[:,1].mean(); ca,sa=np.cos(ang),np.sin(ang); return ph*sa+y*ca,np.hypot(V[:,0],V[:,2])*.5,ph*ca-y*sa,td if td is not None else np.zeros(len(V))
def ring(V,F):
    c,E=pca(V); d=V-c; a,b=d@E[0],d@E[1]; r=np.hypot(a,b*np.ptp(a)/max(np.ptp(b),1e-6)); return r,d@E[2],np.arctan2(b,a)*r.mean(),np.zeros(len(V))
low=lambda V:V[:,1].argmin(); top=lambda V:V[:,1].argmax(); latr=lambda V:np.abs(V[:,0]).argmax()
def coords(name,sub,sd,V,F):
    g=-1 if sd=='R' else 1; ax=np.abs(V[:,0])
    if name=='Latissimus dorsi': 
        v1,v2,s,td=fan(V,F,lambda V:(V[:,1]+ax*.6).argmax(),tcore=.05); return v1,v2,s,np.maximum(td,ss(.075,.02,ax)*ss(1.20,1.08,V[:,1]))
    if name=='Pectoralis major': return fan(V,F,latr,tcore=.11,trim=.05)
    if name=='Trapezius': return fan(V,F,latr,tcore=.05,trim=.06)
    if name in('Temporalis','Deltoid','Gluteus medius','Gluteus minimus','Iliacus'): return fan(V,F,low,tcore=.12)
    if name in('Infraspinatus','Subscapularis','Teres minor'): return fan(V,F,latr,tcore=.12)
    if name=='Gluteus maximus': return direction(V,F,(g*.72,-.68,.1),ss(.93,.86,(V[:,1]-V[:,1].min())/np.ptp(V[:,1])*0+1)*0+ss(.155,.175,ax)*.8)
    if name=='External oblique': return cyl(V,F,np.radians(-40),g,ss(.075,.05,ax)*ss(.0,.04,V[:,2]))
    if name=='Internal oblique': return cyl(V,F,np.radians(42),g,ss(.075,.05,ax)*ss(.0,.04,V[:,2]))
    if name=='Transversus abdominis': return cyl(V,F,np.radians(0),g,ss(.08,.055,ax)*ss(.0,.04,V[:,2]))
    if name=='External intercostals': return cyl(V,F,np.radians(-50),g)
    if name in('Internal intercostals','Innermost intercostals','Transversus thoracis'): return cyl(V,F,np.radians(50),g)
    if name=='Diaphragm':
        P=np.array([0,0,.02]); d=V[:,[0,2]]-P[[0,2]]; r=np.hypot(d[:,0],d[:,1]*1.5); y=(V[:,1]-V[:,1].min())/np.ptp(V[:,1]); return np.arctan2(d[:,1],d[:,0])*.12,r*.1,r,ss(.075,.045,r)*ss(.55,.8,y)
    if name in('Orbicularis oculi','Orbicularis oris','External anal sphincter'): return ring(V,F)
    if name=='Serratus anterior': return direction(V,F,(0,-.35,1),None)
    if name=='Rectus abdominis':
        y=(V[:,1]-V[:,1].min())/np.ptp(V[:,1]); td=sum(np.exp(-((y-k-.012*np.sin(ax*90))/.011)**2) for k in(.56,.72,.87)); return direction(V,F,(0,1,0),np.clip(td*.9+ss(.05,0,y),0,1))
    if name in('Platysma','Occipitofrontalis','Multifidus','Semispinalis','Spinalis','Longissimus','Iliocostalis'): return direction(V,F,(0,1,0) if name!='Occipitofrontalis' else (0,1,.2),ss(.12,0,(V[:,1]-V[:,1].min())/np.ptp(V[:,1]))*(.8 if name in('Longissimus','Iliocostalis','Multifidus') else 0))
    if name in('Iliotibial tract','Epicranial aponeurosis','Achilles tendon'): 
        v1,v2,s,_=direction(V,F,(0,1,0)); return v1,v2,s,np.ones(len(V))
    if name=='Quadratus lumborum': return direction(V,F,(0,1,0))
    return default(V,F)
