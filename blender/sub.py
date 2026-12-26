"""Loop subdivision (smooth), attribute-aware simplification and small smoothing helpers."""
import numpy as np, meshoptimizer as mo
from scipy.sparse import coo_matrix
import ctypes as C, meshoptimizer.simplifier as _S
_P=C.POINTER; _S.lib.meshopt_simplifyWithAttributes.argtypes=[_P(C.c_uint),_P(C.c_uint),C.c_size_t,_P(C.c_float),C.c_size_t,C.c_size_t,_P(C.c_float),C.c_size_t,_P(C.c_float),C.c_size_t,_P(C.c_ubyte),C.c_size_t,C.c_float,C.c_uint,_P(C.c_float)]; _S.lib.meshopt_simplifyWithAttributes.restype=C.c_size_t   # the Python binding forgets to declare these
def edges(F):
    E=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); op=np.concatenate([F[:,2],F[:,0],F[:,1]]); s=np.sort(E,1); u,inv,cnt=np.unique(s,axis=0,return_inverse=True,return_counts=True); return u,inv.reshape(-1),cnt,op
def loop(V,F,*attr):
    """one level of Loop subdivision; extra per-vertex arrays are carried along linearly"""
    n=len(V); u,inv,cnt,op=edges(F); m=len(u); bd=cnt!=2; S=np.zeros((m,3)); np.add.at(S,inv,V[op]); mid=(V[u[:,0]]+V[u[:,1]])*.5
    ev=np.where(bd[:,None],mid,.375*(V[u[:,0]]+V[u[:,1]])+.125*S)
    A=coo_matrix((np.ones(2*m),(np.r_[u[:,0],u[:,1]],np.r_[u[:,1],u[:,0]])),shape=(n,n)).tocsr(); k=np.asarray(A.sum(1)).ravel(); be=np.where(k==3,3/16,3/(8*np.maximum(k,1))); vv=(1-k*be)[:,None]*V+be[:,None]*(A@V)
    b=u[bd]
    if len(b): B=coo_matrix((np.ones(2*len(b)),(np.r_[b[:,0],b[:,1]],np.r_[b[:,1],b[:,0]])),shape=(n,n)).tocsr(); kb=np.asarray(B.sum(1)).ravel(); i=kb>0; vb=.75*V+.25*(B@V)/np.maximum(kb,1)[:,None]; vv[i]=vb[i]
    q=len(F); a,bb,c=inv[:q]+n,inv[q:2*q]+n,inv[2*q:]+n; F2=np.concatenate([np.stack([F[:,0],a,c],1),np.stack([F[:,1],bb,a],1),np.stack([F[:,2],c,bb],1),np.stack([a,bb,c],1)])
    return (np.vstack([vv,ev]),F2)+tuple(np.concatenate([x,(x[u[:,0]]+x[u[:,1]])*.5]) for x in attr)
def refine(V,F,sel,*attr):
    """split only the selected faces (red-green, no smoothing) so detail has vertices to live on"""
    u,inv,cnt,op=edges(F); q=len(F); fe=np.stack([inv[:q],inv[q:2*q],inv[2*q:]],1); on=np.zeros(len(u),bool); on[fe[sel].ravel()]=True
    while True:                                            # two split edges -> split all three
        k=on[fe].sum(1); g=k==2
        if not g.any(): break
        on[fe[g].ravel()]=True
    ix=np.full(len(u),-1); ix[on]=np.arange(on.sum())+len(V); mid=(V[u[on,0]]+V[u[on,1]])*.5; m=ix[fe]; k=(m>=0).sum(1); o=[F[k==0]]; f=F[k==3]; a,b,c=m[k==3].T
    o+=[np.stack([f[:,0],a,c],1),np.stack([f[:,1],b,a],1),np.stack([f[:,2],c,b],1),np.stack([a,b,c],1)]
    for j in range(3): t=(k==1)&(m[:,j]>=0); f=F[t]; x=m[t,j]; o+=[np.stack([f[:,j],x,f[:,(j+2)%3]],1),np.stack([x,f[:,(j+1)%3],f[:,(j+2)%3]],1)]
    return (np.vstack([V,mid]),np.concatenate(o))+tuple(np.concatenate([x,(x[u[on,0]]+x[u[on,1]])*.5]) for x in attr)
def lap(V,F):
    u,_,cnt,_=edges(F); n=len(V); A=coo_matrix((np.ones(2*len(u)),(np.r_[u[:,0],u[:,1]],np.r_[u[:,1],u[:,0]])),shape=(n,n)).tocsr(); k=np.asarray(A.sum(1)).ravel(); bd=np.zeros(n,bool); bd[u[cnt==1].ravel()]=True; return A,np.maximum(k,1),bd
def taubin(V,F,it=10,w=None,l=.5,m=-.53):
    A,k,bd=lap(V,F); w=np.ones(len(V)) if w is None else w; w=np.where(bd,0,w)[:,None]; V=V.copy()
    for _ in range(it):
        for s in(l,m): V+=s*w*((A@V)/k[:,None]-V)
    return V
def blur(x,F,it=3):
    A,k,_=lap(x,F); x=x.astype(float).copy(); kk=k if x.ndim==1 else k[:,None]
    for _ in range(it): x=.5*x+.5*(A@x)/kk
    return x
def simpa(V,F,target,attr,wt,err=.02,lock=None):
    idx=F.astype(np.uint32).ravel(); dst=np.zeros_like(idx); lock=np.zeros(len(V),np.uint8) if lock is None else lock.astype(np.uint8); n=mo.simplify_with_attributes(dst,idx,V.astype(np.float32),attr.astype(np.float32),np.asarray(wt,np.float32),vertex_lock=lock,target_index_count=int(target)*3,target_error=err); return dst[:n].reshape(-1,3).astype(np.int64)
def loopfit(V,F,*attr,k=.85):
    """Loop subdivision that keeps the original size: nudge the points outwards first, so the smooth surface passes through them"""
    n=len(V); W=loop(V,F)[0][:n]; d=V-W; u,_,cnt,_=edges(F); l=np.linalg.norm(V[u[:,0]]-V[u[:,1]],axis=1); s=np.zeros(n); c=np.zeros(n)
    for j in(0,1): np.add.at(s,u[:,j],l); np.add.at(c,u[:,j],1)
    lim=.35*s/np.maximum(c,1); m=np.linalg.norm(d,axis=1); d*=np.minimum(1,lim/(m+1e-12))[:,None]; bad=np.unique(u[cnt>2]); d[bad]=0; return loop(V+k*d,F,*attr)
