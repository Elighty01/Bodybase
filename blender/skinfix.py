"""The source skin is a 2 mm shell with an inside and an outside. Keep only the outside, at full detail, and bake its own shading.
Run after ao.py; it patches parts_ao.pkl in place (and parts.pkl, so a rebuild keeps it)."""
import raw,geom,ao,pickle,numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
_,m=raw.male(); o=next(o for o in m if o['name']=='Skin'); V,F,N=geom.weld(o['V'],o['F'],o['N'])
fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-12; C=V[F].mean(1); T=BVHTree.FromPolygons(V.tolist(),F.tolist())
rng=np.random.default_rng(3); D=rng.normal(size=(56,3)); D/=np.linalg.norm(D,axis=1,keepdims=True); esc=np.zeros(len(F))
for i in range(len(F)):
    n=fn[i]; d=D@n; k=0
    for q in D[d>.12]:
        if T.ray_cast(Vector(C[i]+n*2e-4),Vector(q))[0] is None: k+=1
    esc[i]=k/max(1,(d>.12).sum())
keep=esc>0
# majority vote among neighbours cleans single wrong faces, then keep the one big sheet
e=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1); fi=np.tile(np.arange(len(F)),3); key=e[:,0]*10**7+e[:,1]; od=np.argsort(key); key,fi=key[od],fi[od]; s=np.flatnonzero(key[1:]==key[:-1]); A=coo_matrix((np.ones(len(s)*2),(np.r_[fi[s],fi[s+1]],np.r_[fi[s+1],fi[s]])),shape=(len(F),)*2).tocsr(); deg=np.asarray(A.sum(1)).ravel()
for _ in range(4): v=(A@keep.astype(float))/np.maximum(deg,1); keep=np.where(v>.6,True,np.where(v<.4,False,keep))
def comp(mask): ix=np.flatnonzero(mask); k,l=connected_components(A[ix][:,ix],False); c=np.bincount(l); return ix,l,c
ix,l,c=comp(keep); big=np.zeros(len(F),bool); big[ix[l==c.argmax()]]=True; ix,l,c=comp(~big)
for t in np.flatnonzero(c<220): big[ix[l==t]]=True                                     # close pinholes
F2,V2,N2=geom.compact(F[big],V,N); print('outer faces',len(F2),'of',len(F),'verts',len(V2),'area',round(geom.area(V2,F2),3))
N2=geom.vnorm(V2,F2); a=np.clip(ao.bake([[(V2,F2)]],samples=96,dist=.12)[0],0,1); print('ao',np.percentile(a,[0,5,25,50,75]).round(2))
L1=geom.simp(V2,F2,len(F2)*.42,.05)
for fn_ in('parts.pkl','parts_ao.pkl'):
    P=pickle.load(open(fn_,'rb')); p=next(p for p in P if p['n']=='Skin'); p.update(V=V2,F=F2,N=N2,F1=L1); 
    if 'ao' in p: p['ao']=a
    pickle.dump(P,open(fn_,'wb'))
print('patched; lod1',len(L1))
