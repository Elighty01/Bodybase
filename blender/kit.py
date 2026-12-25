"""Small modelling kit: tubes, lathes, balls, rounded boxes, signed-distance shapes."""
import numpy as np, meshoptimizer as mo
from geom import weld,simp,compact,vnorm
def norm(v): v=np.asarray(v,float); return v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12)
def spline(P,n=40,tension=0.5):
    P=np.asarray(P,float)
    if len(P)<3: t=np.linspace(0,1,n)[:,None]; return P[0]*(1-t)+P[-1]*t
    Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); d=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]); s=np.linspace(0,d[-1],n); out=[]
    for x in s:
        i=min(np.searchsorted(d,x,side='right')-1,len(P)-2); u=(x-d[i])/(d[i+1]-d[i]+1e-12); a,b,c,e=Q[i],Q[i+1],Q[i+2],Q[i+3]
        out.append(.5*((2*b)+(-a+c)*u+(2*a-5*b+4*c-e)*u*u+(-a+3*b-3*c+e)*u**3))
    return np.array(out)
def tube(P,r=.05,seg=10,n=None,smooth=True,caps=True,closed=False,flat=1.0):
    P=spline(P,n or max(8,len(P)*6)) if smooth and not closed else np.asarray(P,float); m=len(P)
    R=np.interp(np.linspace(0,1,m),np.linspace(0,1,len(r)),r) if np.ndim(r) else np.full(m,float(r))
    if caps and not closed:                      # rounded ends: two extra shrinking rings each side
        t0,t1=norm(P[0]-P[1]),norm(P[-1]-P[-2]); P=np.vstack([P[0]+t0*R[0]*.55,P[0]+t0*R[0]*.34,P,P[-1]+t1*R[-1]*.34,P[-1]+t1*R[-1]*.55]); R=np.r_[R[0]*.5,R[0]*.86,R,R[-1]*.86,R[-1]*.5]; m+=4
    T=norm(np.roll(P,-1,0)-np.roll(P,1,0)) if closed else norm(np.gradient(P,axis=0)); a=np.array([0,0,1.]) if abs(T[0][2])<.8 else np.array([1.,0,0]); u=norm(a-T[0]*(a@T[0])); V=[]
    for i in range(m):
        u=norm(u-T[i]*(u@T[i])); w=np.cross(T[i],u); th=np.linspace(0,2*np.pi,seg,endpoint=False); V.append(P[i]+R[i]*(np.cos(th)[:,None]*u+flat*np.sin(th)[:,None]*w))
    V=np.concatenate(V); F=[]
    for i in range(m if closed else m-1):
        j=(i+1)%m
        for k in range(seg): k2=(k+1)%seg; F+=[[i*seg+k,i*seg+k2,j*seg+k2],[i*seg+k,j*seg+k2,j*seg+k]]
    if caps and not closed:
        a,b=len(V),len(V)+1; V=np.vstack([V,P[0]+T[0]*-R[0]*.25,P[-1]+T[-1]*R[-1]*.25]); e=(m-1)*seg
        for k in range(seg): k2=(k+1)%seg; F+=[[a,k2,k],[b,e+k,e+k2]]
    elif not closed:
        a,b=len(V),len(V)+1; V=np.vstack([V,P[0],P[-1]]); e=(m-1)*seg
        for k in range(seg): k2=(k+1)%seg; F+=[[a,k2,k],[b,e+k,e+k2]]
    V,F=np.array(V),np.array(F); return fixn(V,F)
def fixn(V,F):                                   # make a closed mesh face outwards
    v=np.einsum('ij,ij->',V[F[:,0]],np.cross(V[F[:,1]],V[F[:,2]])); return (V,F[:,::-1].copy()) if v<0 else (V,F)
def lathe(prof,seg=48,a0=0,a1=360,close=True):   # revolve (r,y) points around Y; open wedge when a1-a0<360
    p=np.asarray(prof,float); full=abs(a1-a0)>=359.9; n=seg if full else seg+1; th=np.radians(np.linspace(a0,a1,n,endpoint=not full)); m=len(p); V=np.concatenate([np.stack([p[:,0]*np.sin(t),p[:,1],p[:,0]*np.cos(t)],1) for t in th]); F=[]; M=m if close else m-1
    for i in range(seg):
        j=(i+1)%n
        for k in range(M): k2=(k+1)%m; F+=[[i*m+k,j*m+k,j*m+k2],[i*m+k,j*m+k2,i*m+k2]]
    if not full and close:                       # close the two cut faces with triangles
        from matplotlib.path import Path
        import scipy.spatial as sp
        q=sp.Delaunay(p); path=Path(p); T=[t for t in q.simplices if path.contains_point(p[t].mean(0))]
        for t in T:
            a,b,c=t; w=(p[b][0]-p[a][0])*(p[c][1]-p[a][1])-(p[c][0]-p[a][0])*(p[b][1]-p[a][1]); a,b,c=(a,b,c) if w>0 else (a,c,b); e=(n-1)*m; F+=[[a,b,c],[e+a,e+c,e+b]]
    return V,np.array(F)
def ball(c=(0,0,0),r=1,seg=24):
    r=np.broadcast_to(np.asarray(r,float),3); a=np.linspace(0,np.pi,seg//2+1); b=np.linspace(0,2*np.pi,seg,endpoint=False); V=np.array([[np.sin(x)*np.cos(y),np.cos(x),np.sin(x)*np.sin(y)] for x in a for y in b]); F=[]
    for i in range(seg//2):
        for j in range(seg): k=(j+1)%seg; F+=[[i*seg+j,i*seg+k,(i+1)*seg+k],[i*seg+j,(i+1)*seg+k,(i+1)*seg+j]]
    return fixn(V*r+np.asarray(c),np.array(F))
def rbox(c,s,b=.05,n=4):                         # rounded box
    s=np.asarray(s,float)/2; b=min(b,s.min()*.98); inner=s-b; sg=np.r_[-np.ones(n+1),np.ones(n+1)]; an=np.tan(np.radians(np.r_[np.linspace(-45,0,n+1),np.linspace(0,45,n+1)])); k=2*n+2; V=[];F=[]
    for ax in range(3):
        for q in(-1,1):
            o=len(V); a1,a2=(ax+1)%3,(ax+2)%3
            for i in range(k):
                for j in range(k): d=np.zeros(3); d[ax]=q; d[a1]=an[i]; d[a2]=an[j]; B=np.zeros(3); B[ax]=q*inner[ax]; B[a1]=sg[i]*inner[a1]; B[a2]=sg[j]*inner[a2]; V.append(B+b*d/np.linalg.norm(d))
            for i in range(k-1):
                for j in range(k-1): t=[o+i*k+j,o+(i+1)*k+j,o+(i+1)*k+j+1,o+i*k+j+1]; t=t if q>0 else t[::-1]; F+=[[t[0],t[1],t[2]],[t[0],t[2],t[3]]]
    return np.array(V)+np.asarray(c),np.array(F)
def torus(c,R,r,ax=1,a0=0,a1=360,n=48,seg=12):
    th=np.radians(np.linspace(a0,a1,n,endpoint=abs(a1-a0)<359.9)); e=[(1,2),(2,0),(0,1)][ax]; P=np.zeros((n,3)); P[:,e[0]]=R*np.cos(th); P[:,e[1]]=R*np.sin(th); return tube(P+np.asarray(c),r,seg,smooth=False,closed=abs(a1-a0)>=359.9)
def join(*L):
    V=[];F=[];o=0
    for v,f in L: V.append(v);F.append(np.asarray(f)+o);o+=len(v)
    return np.concatenate(V),np.concatenate(F)
def rot(m,ax,deg,c=(0,0,0)):
    V,F=m; a=np.radians(deg); s,k=np.sin(a),np.cos(a); R=np.eye(3); i,j=[(1,2),(2,0),(0,1)]['xyz'.index(ax)]; R[i,i]=k;R[i,j]=-s;R[j,i]=s;R[j,j]=k; return (V-np.asarray(c))@R.T+np.asarray(c),F
def mv(m,d): return m[0]+np.asarray(d,float),m[1]
def sc(m,s): return m[0]*np.asarray(s,float),m[1]
def sdf(fn,lo,hi,res=96,iso=0.0):                # marching cubes on a signed-distance function
    from skimage.measure import marching_cubes
    lo,hi=np.asarray(lo,float),np.asarray(hi,float); h=(hi-lo).max()/res; n=np.ceil((hi-lo)/h).astype(int)+1; g=[lo[i]+h*np.arange(n[i]) for i in range(3)]; X=np.stack(np.meshgrid(*g,indexing='ij'),-1).reshape(-1,3); D=fn(X).reshape(n); D[0]=D[-1]=np.maximum(D[0],1e-3); D[:,0]=np.maximum(D[:,0],1e-3); D[:,-1]=np.maximum(D[:,-1],1e-3); D[:,:,0]=np.maximum(D[:,:,0],1e-3); D[:,:,-1]=np.maximum(D[:,:,-1],1e-3)
    V,F,_,_=marching_cubes(D,iso,spacing=(h,)*3); return fixn(V+lo,F.astype(np.int64))
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def dcap(X,a,b,ra,rb=None):                      # tapered capsule
    a,b=np.asarray(a,float),np.asarray(b,float); rb=ra if rb is None else rb; t=np.clip(((X-a)@(b-a))/((b-a)@(b-a)+1e-12),0,1); return np.linalg.norm(X-a-t[:,None]*(b-a),axis=1)-(ra+(rb-ra)*t)
def dball(X,c,r): r=np.broadcast_to(np.asarray(r,float),3); q=(X-np.asarray(c))/r; return (np.linalg.norm(q,axis=1)-1)*r.min()
def part(space,n,m,mat='paint',tint=None,s='',sub='',T=None,err=.02,scale=1):
    V,F=m; V,F,N=weld(V,F,vnorm(V,F),1e-6*max(1,np.ptp(V)*20)); N=vnorm(V,F)
    if T and len(F)>T: F2=simp(V,F,T,err); F,V,N=compact(F2,V,N)
    F1=simp(V,F,max(24,len(F)*.4),.05); F1=F1 if len(F1)>12 else F
    if tint is not None: h=tint.lstrip('#'); tint=[round(int(h[i:i+2],16)/255,3) for i in(0,2,4)]+[1]
    return dict(space=space,n=n,s=s,sub=sub,mat=mat,V=V*scale,F=F,N=N,F1=F1,tint=tint,raw=n)
