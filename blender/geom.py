"""Assemble, simplify and attribute every body part. Output: parts.pkl"""
import raw,structs,fibre,pickle,re,numpy as np,meshoptimizer as mo,time,collections,sub as subdiv
def vnorm(V,F):
    n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); N=np.zeros_like(V)
    for k in range(3): np.add.at(N,F[:,k],n)
    return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
def simp(V,F,target,err=.01):
    idx=F.astype(np.uint32).ravel(); dst=np.zeros_like(idx); n=mo.simplify(dst,idx,V.astype(np.float32),target_index_count=int(target)*3,target_error=err,options=mo.SIMPLIFY_PRUNE); return dst[:n].reshape(-1,3).astype(np.int64)
def weld(V,F,N,tol=2e-5):
    k=np.round(V/tol).astype(np.int64); _,ix,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); M=np.zeros((len(ix),3)); np.add.at(M,inv,N); M/=np.linalg.norm(M,axis=1,keepdims=True)+1e-12
    F=inv[F]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
    return V[ix],F,M
def compact(F,*arr):
    u,inv=np.unique(F,return_inverse=True); return (inv.reshape(-1,3),)+tuple(a[u] for a in arr)
def area(V,F): return np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1).sum()/2
REN={'Lip':'Lips','Peduncle of midbrain':'Cerebral peduncle','Septum of telencephalon':'Septum pellucidum','Pineal body':'Pineal gland','Deferent duct':'Vas deferens','Optic part of retina':'Retina','Corona ciliaris':'Ciliary body','Triquetral':'Triquetrum','Cuboid bone':'Cuboid','Superficial palmar arterial arch':'Superficial palmar arch','Uvular muscle':'Musculus uvulae','Superficial perineal muscle':'Superficial transverse perineal','Peduncle':'Cerebral peduncle','Stria terminalis':'Stria terminalis','Apical segmental bronchial tree':'Upper lobe bronchi','Set of oesophageal branches of thoracic aorta':'Oesophageal arteries','Bronchial branch of arch of aorta':'Bronchial arteries','Ascending branch of colic artery':'Colic artery','Descending branch of colic artery':'Colic artery','Inferior mesenteric artery':'Inferior mesenteric artery','Pulmonary artery':'Pulmonary artery','Suspensory ligament of lens':'Suspensory ligament of lens','Vitreous body':'Vitreous body','Fibular vein':'Fibular vein','Ventricles':'Ventricles','Left atrium cavity':'Left atrium cavity'}
OR={'First':'1st','Second':'2nd','Third':'3rd','Fourth':'4th','Fifth':'5th'}
def nice(n,sub):
    n=REN.get(n,n); m=re.match(r'(Anterior|Posterior) part of superior temporal gyrus$',n)
    if m: return 'Superior temporal gyrus',m[1]+' part'
    m=re.match(r'(First|Second|Third|Fourth|Fifth) (metacarpal|metatarsal) bone$',n)
    if m: return f'{OR[m[1]]} {m[2]}',sub
    return n.replace('cuneiform bone','cuneiform'),sub
PACK={'skeletal':'bones','muscular':'muscles','connective':'muscles','arterial':'arteries','venous':'veins','cardiac':'heart','respiratory':'lungs','digestive':'organs','urinary':'organs','endocrine':'organs','lymphatic':'organs','reproductive':'organs','nervous':'brain','sensory':'brain','integumentary':'skin'}
def pack(n,sy):
    if n in('Ascending aorta','Arch of aorta','Pulmonary trunk','Superior vena cava'): return 'heart'
    if n in('Pulmonary artery','Pulmonary veins'): return 'lungs'
    if n in('Pituitary gland','Pineal gland'): return 'brain'
    return PACK[sy]
# triangles per square metre, per pack (denser for small parts through the exponent)
def budget(n,pk,A,nf,mat):
    k={'bones':(2600,.42),'muscles':(1900,.42),'arteries':(1500,.46),'veins':(1100,.46),'heart':(7000,.40),'lungs':(3600,.42),'organs':(3600,.42),'brain':(5200,.42),'skin':(26000,.35)}[pk]
    t=k[0]*(A/.01)**k[1]
    if n in('Digital arteries','Digital veins','Metacarpal veins','Metatarsal veins','Perforating veins','Phrenic veins','Inferior phrenic artery'): t*=.45
    if n in('Pulmonary artery','Pulmonary veins'): t*=.55
    if 'intercostals' in n: t=6000
    if n=='Diaphragm': t=6500
    if n in('Mesentery',): t=5000
    if n=='Skin': t=26000
    if n in('Hair of head','Eyebrow'): t=1800
    if n in('External oblique','Serratus anterior'): t=3600
    if n in('Latissimus dorsi','Rectus abdominis','Internal oblique','Transversus abdominis'): t=4200
    if n in('Temporalis','Masseter','Orbicularis oculi','Orbicularis oris','Occipitofrontalis','Buccinator'): t=2200
    if n in('Ventricles',): t=30000
    if n in('Left atrium','Right atrium'): t=15000
    if 'lobe of lung' in n: t=6500
    t*={'muscles':.50,'bones':.70,'arteries':.56,'veins':.66,'organs':.64,'brain':.62,'lungs':.52,'heart':.42}.get(pk,1)
    return int(min(nf,max(56,t)))
if __name__=='__main__':
    t0=time.time(); _,m=raw.male(); ex=pickle.load(open('extra_reg.pkl','rb')); P=[]
    for src,L,fn in(('v4',m,structs.male),('v3',[o for o in ex if structs.KEEPX.search(o['name'])],structs.extra)):
        for o in L:
            n,s,sub,sy,mt=fn(o); n,sub=nice(n,sub)
            if n in('Pubic hair',): continue
            P.append(dict(id=o['id'],raw=o['name'],n=n,s=s,sub=sub,sys=sy,mat=mt,V=o['V'],F=o['F'],N=o.get('N')))
    # a lone side guessed from position is not a real side
    has=collections.defaultdict(set)
    for p in P: has[p['n']].add(p['s'])
    for p in P:
        if len(has[p['n']]-{''})==1 and not re.search(r'\b(left|right)\b',p['raw'],re.I): p['s']=''
    W=collections.Counter(); R=collections.Counter()
    for p in P:
        p['pack']=pack(p['n'],p['sys']); V,F=p['V'],p['F']; N=p['N'] if p['N'] is not None else vnorm(V,F)
        w0=len(V); V,F,N=weld(V,F,N); W[p['pack']]+=w0-len(V)
        A=area(V,F); T=budget(p['n'],p['pack'],A,10**9,p['mat'])
        # the scans store many parts with very few faces: round those off before cutting to size
        if p['pack']!='skin' and len(F)<T*(.62 if p['pack'] in('arteries','veins','brain') else .85) and len(F)>40: V,F=subdiv.loopfit(V,F); N=vnorm(V,F); R[p['pack']]+=1
        if len(F)>T*1.15: F=simp(V,F,T,.05 if p['pack'] in('arteries','veins') else .035)
        F,V,N=compact(F,V,N); p['V'],p['F'],p['N']=V,F,N
        L1=simp(V,F,max(40,len(F)*.34),.05); p['F1']=L1 if len(L1)>=12 else F
        if p['sys'] in('muscular','connective') : p['fib']=fibre.coords(p['n'],p['sub'],p['s'],V,F)
    pickle.dump(P,open('parts.pkl','wb'))
    c=collections.Counter(); c1=collections.Counter(); v=collections.Counter()
    for p in P: c[p['pack']]+=len(p['F']); c1[p['pack']]+=len(p['F1']); v[p['pack']]+=len(p['V'])
    for k in c: print(f'{k:9s} tris {c[k]:7d} lod1 {c1[k]:6d} verts {v[k]:7d}')
    print('welded',dict(W),'rounded',dict(R)); print('total',sum(c.values()),sum(c1.values()),sum(v.values()),'parts',len(P),'structures',len({(p['sys'],p['n']) for p in P}),round(time.time()-t0,1),'s')
