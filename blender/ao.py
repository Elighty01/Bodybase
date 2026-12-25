"""Bake ambient occlusion in Blender (Cycles). Parts are spread apart so only true crevices darken."""
import bpy,pickle,numpy as np,time,sys,collections
def bake(groups,samples=48,dist=.22):
    """groups: list of lists of (V,F). Each group is scaled to unit size and placed in its own cell."""
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=samples; sc.cycles.use_denoising=False
    sc.world=bpy.data.worlds.new('w'); sc.world.light_settings.distance=dist
    Vs=[];Fs=[];o=0;cnt=[]; side=int(np.ceil(len(groups)**.5))
    for gi,g in enumerate(groups):
        A=np.concatenate([v for v,_ in g]); lo,hi=A.min(0),A.max(0); s=(hi-lo).max()+1e-9; off=np.array([gi%side*3.,gi//side*3.,0.])
        for V,F in g:
            Vs.append((V-(lo+hi)/2)/s+off); Fs.append(F+o); o+=len(V); cnt.append(len(V))
    V=np.concatenate(Vs).astype(np.float32); F=np.concatenate(Fs).astype(np.int32)
    me=bpy.data.meshes.new('a'); me.vertices.add(len(V)); me.vertices.foreach_set('co',V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,F.size,3,dtype=np.int32)); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth',np.ones(len(F),bool))
    ob=bpy.data.objects.new('a',me); bpy.context.collection.objects.link(ob); mt=bpy.data.materials.new('m'); mt.use_nodes=True; me.materials.append(mt)
    ca=me.color_attributes.new('ao','FLOAT_COLOR','POINT'); me.color_attributes.active_color=ca; bpy.context.view_layer.objects.active=ob; ob.select_set(True)
    bpy.ops.object.bake(type='AO',target='VERTEX_COLORS'); c=np.zeros(len(me.color_attributes['ao'].data)*4,np.float32); me.color_attributes['ao'].data.foreach_get('color',c); c=c.reshape(-1,4)[:,0]
    out=[];i=0
    for n in cnt: out.append(c[i:i+n]); i+=n
    return out
import re
SK=re.compile(r'Frontal bone|Parietal|Occipital bone|Temporal bone|Sphenoid|Ethmoid|Vomer|Nasal bone|Maxilla|Mandible|Zygomatic bone|Palatine|Lacrimal bone|nasal concha|incisor|canine|molar|nasal cartilage|alar cartilage')
GY=re.compile(r'gyrus|lobule|Occipital lobe|Cerebellum|Pons|Medulla|Midbrain|Insula')
def cluster(p):
    n=p['n']; k=p['pack']
    if k=='bones': return 'skull' if SK.search(n) else (n+p['s'])
    if k=='brain' and GY.search(n): return 'gyri'
    if k=='heart': return 'inside' if re.search('cavity|valve|Papillary',n) else 'outside'
    if k=='organs' and n in('Jejunum','Ileum'): return 'gut'
    if k=='organs' and n=='Liver': return 'liver'
    if k=='lungs': return n+p['s'] if 'lobe of' in n else 'x'+n+p['s']
    if k in('arteries','veins'): return n+p['s']
    return n+p['s']+p['sub']
if __name__=='__main__':
    P=pickle.load(open('parts.pkl','rb')); g=collections.OrderedDict()
    for i,p in enumerate(P): g.setdefault((p['pack'],cluster(p)),[]).append(i)
    t=time.time(); G=list(g.values()); r=bake([[(P[i]['V'],P[i]['F']) for i in L] for L in G]); k=0
    for L in G:
        for i in L: P[i]['ao']=np.clip(r[k],0,1); k+=1
    pickle.dump(P,open('parts_ao.pkl','wb')); print('baked',len(G),'clusters',sum(len(x) for x in r),'verts',round(time.time()-t),'s; mean',np.concatenate(r).mean())
