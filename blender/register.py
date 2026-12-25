"""Warp the older BodyParts3D meshes onto the 4.0 body, using 600+ shared structures as anchors."""
import raw,json,numpy as np,pickle,time
from scipy.spatial import cKDTree
rng=np.random.default_rng(1)
_,m=raw.male(); M={o['id']:o for o in m}
def sample(V,F,n):
    a=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1); a=a+1e-15
    f=rng.choice(len(F),n,p=a/a.sum()); u=rng.random((n,2)); s=u.sum(1)>1; u[s]=1-u[s]
    return V[F[f,0]]+u[:,:1]*(V[F[f,1]]-V[F[f,0]])+u[:,1:]*(V[F[f,2]]-V[F[f,0]])
def fit(P,Q):
    cp,cq=P.mean(0),Q.mean(0); H=(P-cp).T@(Q-cq); U,S,Vt=np.linalg.svd(H); D=np.diag([1,1,np.sign(np.linalg.det(Vt.T@U.T))]); R=Vt.T@D@U.T
    s=(S*np.diag(D)).sum()/((P-cp)**2).sum(); return s*R, cq-s*R@cp
X=[];D=[];bad=[];t=time.time()
for pid,name,cid,sy in json.load(open('/tmp/shared.json')):
    V,F=raw.stl(f'/tmp/sharedstl/{cid}.stl'); o=M[pid]
    P=sample(V,F,1500); Q=sample(o['V'],o['F'],6000); T=cKDTree(Q)
    ext=np.linalg.norm(o['V'].max(0)-o['V'].min(0))
    # start from bounding boxes, then refine
    A=np.diag((o['V'].max(0)-o['V'].min(0))/(np.ptp(V,axis=0)+1e-9)); A=np.diag(np.clip(np.diag(A),.85,1.18)); b=(o['V'].max(0)+o['V'].min(0))/2-A@((V.max(0)+V.min(0))/2)
    W=P@A.T+b
    for it in range(40):
        d,i=T.query(W); k=d<=np.quantile(d,.92); A,b=fit(P[k],Q[i[k]]); W=P@A.T+b
    d,_=T.query(W); r=np.median(d)/ext
    if r>.02: bad.append((name,round(r,3),round(np.median(d)*1000,1))); continue
    n=60 if sy!='muscular' else 40
    X.append(P[:n]); D.append(W[:n]-P[:n])
X=np.concatenate(X); D=np.concatenate(D); print('anchors',len(X),'rejected',len(bad),bad[:12],round(time.time()-t))
np.savez('field.npz',X=X,D=D)
T=cKDTree(X)
def warp(V,k=48):
    d,i=T.query(V,k=k); w=1/(d**2+.006**2); w/=w.sum(1,keepdims=True); return V+(D[i]*w[...,None]).sum(1)
def lap(V,F,U,n=30):
    from scipy.sparse import coo_matrix
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); e=np.concatenate([e,e[:,::-1]]); A=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(V),)*2).tocsr(); A.data[:]=1
    g=np.asarray(A.sum(1)).ravel()+1e-9
    for _ in range(n): U=.4*U+.6*(A@U)/g[:,None]
    return U
out=[]
for o in raw.extra():
    U=warp(o['V'])-o['V']; U=lap(o['V'],o['F'],U); o['V']=o['V']+U; o['shift']=np.linalg.norm(U,axis=1).mean(); out.append(o)
pickle.dump(out,open('extra_reg.pkl','wb'))
import collections
for o in out:
    if any(q in o['name'] for q in ['latissimus','rectus abdom','lobe of','liver','temporalis','orbicularis oris','ear','extensor digitorum brevis']): print(o['name'],raw.rep(o),round(o['shift']*1000,1),'mm')
