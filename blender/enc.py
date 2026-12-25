"""Quantise + meshopt-compress packs. Output: out/models/<pack>.bin and a manifest entry."""
import numpy as np,meshoptimizer as mo,gzip,os,json
OUT='/home/claude/work/app/models/'; os.makedirs(OUT,exist_ok=True)
def oct16(N,bits=10):
    n=N/(np.abs(N).sum(1,keepdims=True)+1e-12); x,y=n[:,0].copy(),n[:,1].copy(); k=n[:,2]<0; ax,ay=x.copy(),y.copy()
    x[k]=(1-np.abs(ay[k]))*np.where(ax[k]>=0,1,-1); y[k]=(1-np.abs(ax[k]))*np.where(ay[k]>=0,1,-1)
    m=(1<<(bits-1))-1; q=np.round(np.stack([x,y],1)*m).astype(np.int32); return (q*(32767//m)).astype(np.int16)
def encv(a): a=np.ascontiguousarray(a); return mo.encode_vertex_buffer(a,len(a),a.dtype.itemsize*a.shape[1])
def pack(name,parts,meta,bits=14):
    """parts: dicts with V,F,F1,N,ao,(fib). meta: per-part list to store in the manifest."""
    lo=np.min([p['V'].min(0) for p in parts],0); hi=np.max([p['V'].max(0) for p in parts],0); size=float((hi-lo).max())
    A=[];B=[];C=[];D=[];I0=[];I1=[];rows=[];vo=0;i0=0;i1=0; fib=any('fib' in p for p in parts)
    for k,p in enumerate(parts):
        F=p['F'].astype(np.uint32).ravel(); n=len(p['V']); d=np.zeros_like(F); mo.optimize_vertex_cache(d,F,len(F),n); F=d
        rm=np.zeros(n,np.uint32); mo.optimize_vertex_fetch_remap(rm,F,len(F),n); F=rm[F]; inv=np.argsort(rm)
        F1=p['F1'].astype(np.uint32).ravel(); d=np.zeros_like(F1); mo.optimize_vertex_cache(d,F1,len(F1),n); F1=rm[d]
        V=p['V'][inv]; M=(1<<bits)-1; q=np.clip(np.round((V-lo)/size*M),0,M).astype(np.uint16); A.append(np.concatenate([q,np.full((n,1),k,np.uint16)],1)); B.append(oct16(p['N'][inv]))
        ao=np.round(np.clip(p['ao'][inv],0,1)*255).astype(np.uint8); ex=np.zeros((n,3),np.uint8)
        if 'fib' in p:
            a,b,s,t=[np.asarray(x)[inv] for x in p['fib']]; s=s-s.min(); ex[:,0]=np.round(np.clip(t,0,1)*255); ex[:,1]=np.round(np.clip(s/.5,0,1)*255); D.append(np.clip(np.round(np.stack([a,b],1)/.4*32767),-32767,32767).astype(np.int16))
        elif fib: D.append(np.zeros((n,2),np.int16))
        if 'ex' in p: ex=p['ex'][inv]
        C.append(np.concatenate([ao[:,None],ex],1)); I0.append(F+vo); I1.append(F1+vo); c=(V.min(0)+V.max(0))/2; hx=(V.max(0)-V.min(0))/2
        rows.append(meta[k]+[vo,n,i0,len(F),i1,len(F1),*[round(float(x),4) for x in c],*[round(float(x),4) for x in hx]]); vo+=n;i0+=len(F);i1+=len(F1)
    st=[encv(np.concatenate(A)),encv(np.concatenate(B)),encv(np.concatenate(C)),encv(np.concatenate(D)) if fib else b'']
    for I,m in((I0,i0),(I1,i1)): st.append(mo.encode_index_buffer(np.concatenate(I).astype(np.uint32),m,vo))
    b=b''.join(st); open(OUT+name+'.bin','wb').write(b)
    return dict(file=name+'.bin',bytes=len(b),gz=len(gzip.compress(b,6)),v=vo,i=[i0,i1],lo=[round(float(x),5) for x in lo],size=round(size,5),q=M,len=[len(x) for x in st],parts=rows)
