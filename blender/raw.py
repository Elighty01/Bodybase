"""Load every source mesh into one frame: metres, Y up, facing +Z, body's left at +X."""
import json, numpy as np, os, re, struct, collections
HA='/home/claude/ashemag/human-atlas/public/models/'
FE='/home/claude/work/female/'
KM='/home/claude/kevin-mattheus-moerman/bodyparts3d/assets/BodyParts3D_data/'
def _chunks(js,base):
    a=json.load(open(js)); bufs=[open(base+c['url'].split('/')[-1],'rb').read() for c in a['chunks']]
    out=[]
    for p in a['parts']:
        b=bufs[p['chunk']]
        V=np.frombuffer(b,'<f4',p['vertexCount']*3,p['positions']).reshape(-1,3).astype(np.float64)
        F=np.frombuffer(b,'<u4',p['indexCount'],p['indices']).reshape(-1,3).astype(np.int64)
        N=np.frombuffer(b,'<i2',p['vertexCount']*3,p['normals']).reshape(-1,3).astype(np.float64)/32767
        out.append(dict(id=p['id'],name=p['name'],cid=p['conceptId'],sys=p['system'],V=V,F=F,N=N))
    return a,out
def stl(path):
    b=open(path,'rb').read()
    if b[:5]==b'solid' and b'facet' in b[:400]:
        v=np.array([list(map(float,l.split()[1:4])) for l in b.decode('ascii','ignore').splitlines() if l.strip().startswith('vertex')])
    else:
        n=struct.unpack('<I',b[80:84])[0]
        d=np.frombuffer(b,dtype=np.dtype([('n','<f4',3),('v','<f4',(3,3)),('a','<u2')]),count=n,offset=84); v=d['v'].reshape(-1,3).astype(np.float64)
    k=np.round(v*1000).astype(np.int64); _,idx,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1)
    V=v[idx]; F=inv.reshape(-1,3); F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
    return np.stack([V[:,0]*.001, V[:,2]*.001+.0781112, -V[:,1]*.001-.1],1), F
def male(): return _chunks(HA+'atlas.json',HA)
def female(): return _chunks(FE+'atlas-female.json',FE)
def extra():
    names={}
    for l in open(KM+'parts_list_e.txt',encoding='utf-8',errors='replace'):
        r=l.rstrip('\n').split('\t')
        if len(r)>1: names[r[0]]=r[1]
    out=[]
    for f in sorted(os.listdir(KM+'stl')):
        i=f[:-4]; V,F=stl(KM+'stl/'+f); out.append(dict(id='K'+i,name=names.get(i,i),cid=i,sys='extra',V=V,F=F))
    return out
def rep(o): return o['V'].min(0).round(3),o['V'].max(0).round(3),len(o['F'])
