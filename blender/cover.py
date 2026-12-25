"""Course covers, path-traced in Blender Cycles from the same geometry the app uses.
python3 cover.py heart brain ...   (no names = all)   options: --q (quick test)"""
import bpy,bmesh,pickle,re,sys,time,numpy as np,cv2,math
from mathutils import Vector
P=pickle.load(open('final.pkl','rb')); QUICK='--q' in sys.argv
T={}
for m in re.finditer(r"^\s+(\w+): T\('#(\w{6})', '#(\w{6})', ([\d., ]+)\)",open('../app/js/tissues.js').read(),re.M):
    c=lambda h:[int(h[i:i+2],16)/255 for i in(0,2,4)]; v=[float(x) for x in m[4].split(',')]; T[m[1]]=(c(m[2]),c(m[3]),*(v+[.5,.5,0,1,.3,1][len(v):]))
class G:
    def __init__(s,mt): s.t=mt.node_tree
    def node(s,ty,**k):
        n=s.t.nodes.new(ty)
        for a,b in k.items(): setattr(n,a,b)
        return n
    def put(s,sock,v):
        if hasattr(v,'is_output'): s.t.links.new(v,sock)
        elif v is not None: sock.default_value=v
    def attr(s,n,o='Vector'): return s.node('ShaderNodeAttribute',attribute_name=n).outputs[o]
    def m(s,op,a,b=None,c=None,clamp=False):
        n=s.node('ShaderNodeMath',operation=op,use_clamp=clamp)
        for i,v in enumerate((a,b,c)):
            if v is not None: s.put(n.inputs[i],v)
        return n.outputs[0]
    def add(s,*a):
        r=a[0]
        for x in a[1:]: r=s.m('ADD',r,x)
        return r
    def mul(s,a,b): return s.m('MULTIPLY',a,b)
    def scale(s,v,k):
        n=s.node('ShaderNodeVectorMath',operation='MULTIPLY'); s.put(n.inputs[0],v); n.inputs[1].default_value=(k,)*3 if np.isscalar(k) else k; return n.outputs[0]
    def noise(s,v,det=0):
        n=s.node('ShaderNodeTexNoise'); n.noise_dimensions='3D'; s.put(n.inputs['Vector'],v); n.inputs['Scale'].default_value=1; n.inputs['Detail'].default_value=det; return s.m('MULTIPLY_ADD',s.m('SUBTRACT',n.outputs[0],.5),1.35,.5,clamp=True)
    def ss(s,a,b,x):
        n=s.node('ShaderNodeMapRange',interpolation_type='SMOOTHSTEP'); s.put(n.inputs[0],x); n.inputs[1].default_value=a; n.inputs[2].default_value=b; return n.outputs[0]
    def ridge(s,n,w): return s.m('SUBTRACT',1.,s.ss(0,w,s.m('ABSOLUTE',s.m('SUBTRACT',n,.5))))
    def mix(s,f,a,b):
        n=s.node('ShaderNodeMix',data_type='RGBA'); s.put(n.inputs[0],f); q=lambda v:(*v,1) if isinstance(v,(tuple,list,np.ndarray)) else v; s.put(n.inputs[6],q(a)); s.put(n.inputs[7],q(b)); return n.outputs[2]
    def dark(s,c,f): 
        n=s.node('ShaderNodeVectorMath',operation='SCALE'); s.put(n.inputs[0],c); s.put(n.inputs[3],f); return n.outputs[0]
    def sq(s,c): n=s.node('ShaderNodeGamma'); s.put(n.inputs[0],c); n.inputs[1].default_value=2.05; return n.outputs[0]
def tissue(mat,tint,L,half=0):
    key=mat+str(tint)+str(half); mt=bpy.data.materials.get(key)
    if mt: return mt
    mt=bpy.data.materials.new(key); mt.use_nodes=True; g=G(mt); b=mt.node_tree.nodes['Principled BSDF']; A,B,rough,wet,pat,sc,sss,bump=T[mat]; pat=int(pat); O=g.attr('P0'); ao=g.attr('ao','Fac'); cav=g.m('SUBTRACT',1.,ao); N=lambda k,d=0:g.noise(g.scale(O,k),d); r=rough; D=.00042
    if mat in('cornea','glass'):
        b.inputs['Alpha'].default_value=.07; b.inputs['Roughness'].default_value=.03; b.inputs['IOR'].default_value=1.45; b.inputs['Base Color'].default_value=(.9,1,1,1); b.inputs['Coat Weight'].default_value=1; b.inputs['Coat Roughness'].default_value=.02; return mt
    if pat==1:
        F=g.attr('fib'); f1=g.noise(g.scale(F,(3744,3744,52)),1); f2=g.noise(g.scale(F,(1008,1008,21)),1); f3=g.noise(g.scale(F,(336,336,12)))
        t=g.ss(.30,.72,g.add(g.attr('ten','Fac'),g.mul(g.m('SUBTRACT',f2,.5),.85),g.mul(g.m('SUBTRACT',f1,.5),.35)))
        col=g.dark(g.mix(g.ss(.28,.72,g.add(g.mul(f2,.62),g.mul(f1,.38))),B,A),g.add(g.mul(f3,.36),.82)); col=g.mix(t,col,g.mix(g.ss(.3,.7,f1),(.74,.62,.47),(.93,.87,.76))); h=g.add(g.mul(f1,.55),g.mul(f2,1.5))
    elif pat==2:
        a,b1,c=N(240*sc),N(1250*sc,1),N(4560*sc); col=g.mix(g.add(g.mul(cav,1.25),-.08,g.mul(g.m('SUBTRACT',a,.5),.55)),A,B); col=g.dark(col,g.add(.87,g.mul(b1,.14))); h=g.add(g.mul(b1,.5),g.mul(c,.7))
    elif pat in(3,6):
        a,b1,c=N(336*sc),N(1730*sc,1),N(5280*sc); col=g.mix(g.ss(.2,.95,g.add(g.mul(a,.7),g.mul(b1,.3))),A,B); v=g.add(g.mul(g.ridge(N(220*sc,1),.016),.34 if pat==6 else .12),g.mul(g.ridge(N(384*sc,1),.012),.2 if pat==6 else .05)); v=g.mul(v,g.ss(.35,.6,N(149))); col=g.mix(v,col,(.50,.08,.07)); h=g.add(g.mul(b1,.7),g.mul(c,.5),g.mul(v,.25))
    elif pat==4:
        a,b1,c=N(240),N(1440,1),N(5760); net=g.add(g.mul(g.ridge(N(720),.06),.6),g.mul(g.ridge(N(1296),.05),.4)); col=g.mix(g.ss(.2,1.,g.add(g.mul(a,.8),g.mul(cav,.5))),A,B); col=g.mix(g.mul(net,.5),col,(.24,.15,.19)); h=g.add(g.mul(b1,.5),g.mul(net,-.45),g.mul(c,.6))
    elif pat==5:
        a,b1=N(432),N(2112,1); v=g.add(g.mul(g.ridge(N(576,1),.022),.7),g.mul(g.ridge(N(1200,1),.02),.35)); col=g.mix(g.add(g.mul(cav,1.5),g.mul(g.m('SUBTRACT',a,.5),.4)),A,B); col=g.mix(g.mul(v,.55),col,(.5,.07,.07)); h=g.add(g.mul(b1,.35),g.mul(v,.4))
    elif pat==7:
        a,b1,c=N(115),N(3360,1),N(7680); col=g.mix(g.add(g.mul(g.m('SUBTRACT',a,.35),.55),g.mul(cav,.7)),A,B); h=g.add(g.mul(b1,.45),g.mul(c,.7))
    elif pat==8: a,b1=N(768*sc,1),N(1920*sc,1); col=g.mix(g.ss(.35,.7,a),A,B); h=g.add(g.mul(a,2.4),g.mul(b1,.9))
    elif pat in(10,14,15):
        n=g.node('ShaderNodeSeparateXYZ'); g.put(n.inputs[0],O); c=g.node('ShaderNodeCombineXYZ'); g.put(c.inputs[0],g.mul(n.outputs[0],2600)); g.put(c.inputs[1],g.mul(n.outputs[1],336)); g.put(c.inputs[2],g.mul(n.outputs[2],2600)); a=g.noise(c.outputs[0],1); col=g.mix(g.ss(.3,.7,a),B,A); h=g.mul(a,.7)
    elif pat==11: a,b1=N(480),N(2400,1); col=g.mix(g.ss(.3,.75,g.add(g.mul(a,.8),g.mul(cav,.5))),A,B); h=g.mul(b1,.25)
    elif pat==13: a=N(2500*sc,1); col=g.dark(g.mix(g.ss(.42,.6,N(432*sc)),A,B),g.add(.93,g.mul(a,.14))); h=g.mul(a,.35)
    else: a=N(672*sc); col=g.mix(g.ss(.25,1.1,g.add(a,g.mul(cav,.5))),A,B); h=g.mul(N(1920*sc),.3)
    if tint: col=g.mix(tint[3] if len(tint)>3 else 1.,col,tuple(tint[:3]))
    col=g.dark(g.sq(col),g.ss(-.35,.75,ao)); g.put(b.inputs['Base Color'],col); b.inputs['Roughness'].default_value=r; b.inputs['Coat Weight'].default_value=min(1.,wet*.95); b.inputs['Coat Roughness'].default_value=.10; b.inputs['Coat IOR'].default_value=1.42; b.inputs['Specular IOR Level'].default_value=.42
    b.inputs['Subsurface Weight'].default_value=min(.45,sss*.42); b.inputs['Subsurface Radius'].default_value=(1.,.32,.2); b.inputs['Subsurface Scale'].default_value=.0032*L; bn=g.node('ShaderNodeBump'); bn.inputs['Strength'].default_value=.85; bn.inputs['Distance'].default_value=D*bump*1.15; g.put(bn.inputs['Height'],h); g.put(b.inputs['Normal'],bn.outputs[0]); g.put(b.inputs['Coat Normal'],None)
    if half:
        n=g.node('ShaderNodeSeparateXYZ'); g.put(n.inputs[0],O); q=g.mul(g.m('SUBTRACT',N(38),.5),.013); g.put(b.inputs['Alpha'],g.m('LESS_THAN',n.outputs[0],g.add(q,.0085 if half==2 else 0.)) if half>0 else g.m('GREATER_THAN',n.outputs[0],g.add(q,-.02)))
    if mat in('metal',): b.inputs['Metallic'].default_value=1
    return mt
def mesh(p,L,keep=None,half=0,cut=None):
    V,F=p['V'],p['F']
    if keep is not None: F=F[keep(V[F].mean(1))]
    if not len(F): return
    me=bpy.data.meshes.new(p['n']); W=np.stack([V[:,0],-V[:,2],V[:,1]],1); me.vertices.add(len(W)); me.vertices.foreach_set('co',W.astype('f4').ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.astype('i4').ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,F.size,3,dtype='i4')); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth',np.ones(len(F),bool)); n=p['N']
    if cut is None: me.normals_split_custom_set_from_vertices(np.stack([n[:,0],-n[:,2],n[:,1]],1).tolist())
    def at(k,ty,v): a=me.attributes.new(k,ty,'POINT'); a.data.foreach_set('vector' if ty=='FLOAT_VECTOR' else 'value',np.ascontiguousarray(v,'f4').ravel())
    at('P0','FLOAT_VECTOR',V); at('ao','FLOAT',p['ao'])
    if p['fib']: a,b,s,t=p['fib']; at('fib','FLOAT_VECTOR',np.stack([a,b,s-s.min()],1)); at('ten','FLOAT',np.clip(t,0,1))
    if cut is not None:
        bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-6); co,no=cut; r=bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),plane_co=co,plane_no=no,clear_outer=True); ed=[e for e in r['geom_cut'] if isinstance(e,bmesh.types.BMEdge)]
        if ed and p['mat'] not in('cornea','glass'):
            for f in bmesh.ops.triangle_fill(bm,edges=ed,use_beauty=True)['geom']:
                if isinstance(f,bmesh.types.BMFace): f.smooth=False
        bm.to_mesh(me); bm.free()
    ob=bpy.data.objects.new(p['n'],me); bpy.context.collection.objects.link(ob); mat=p['mat']
    if T[mat][4]==1 and not p['fib']: mat='tendon'
    me.materials.append(tissue(mat,p['tint'],L,half)); return ob
def pick(*names,sp='body',side=None,no=()):
    o=[]
    for p in P:
        if p['space']!=sp or p['n'] in no or (side and p['s'] and p['s']!=side): continue
        if any((re.search(q,p['n']) if isinstance(q,str) else q(p)) for q in names): o.append(p)
    return o
def shot(name,parts,az=15,el=6,pad=1.16,box=None,up=0,w=640,h=800,keep={},spp=44,key=1.,at=(0,0),dof=0,half=None,cut=None):
    t0=time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; B=box or (np.min([p['V'].min(0) for p in parts],0),np.max([p['V'].max(0) for p in parts],0)); lo,hi=np.array(B[0]),np.array(B[1]); c=(lo+hi)/2; hx=(hi-lo)/2; L=float(np.linalg.norm(hx))/.09
    for p in parts: mesh(p,min(1.6,max(.35,L)),keep.get(p['n'],keep.get(p['pack'])),half(p) if half else 0,cut)
    a,e=math.radians(az),math.radians(el); f=np.array([math.sin(a)*math.cos(e),math.sin(e),math.cos(a)*math.cos(e)]); r=np.array([math.cos(a),0,-math.sin(a)]); u=np.cross(f,r); S=np.array([[x,y,z] for x in(-1,1) for y in(-1,1) for z in(-1,1)])*hx; mx,my,mz=[np.abs(S@v).max() for v in(r,u,f)]; th=math.tan(math.radians(13)); d=max(my*pad/th,mx*pad/(th*w/h))+mz*.55; c=c+u*up*my+r*at[0]*mx+u*at[1]*my; X=lambda v:Vector((v[0],-v[2],v[1]))
    cam=bpy.data.cameras.new('c'); cam.angle=math.radians(26) if h>=w else math.radians(26)*w/h; cam.sensor_fit='VERTICAL'; cam.angle_y=math.radians(26); cam.clip_start=d*.02; cam.clip_end=d*20; co=bpy.data.objects.new('c',cam); bpy.context.collection.objects.link(co); co.location=X(c+f*d); co.rotation_euler=X(-f).to_track_quat('-Z','Y').to_euler(); sc.camera=co
    if dof: cam.dof.use_dof=True; cam.dof.focus_distance=d-mz*.6; cam.dof.aperture_fstop=dof
    R=float(np.linalg.norm(hx)); q=lambda x,y,z:r*x+u*y+f*z
    for v,pw,col,sz in((q(-.60,.72,.62),3.3,(1,.95,.88),1.1),(q(.95,.10,.45),1.0,(.80,.92,1),1.3),(q(.30,.70,-.85),3.2,(1,.90,.80),.9),(q(-.85,-.1,-.6),1.5,(.55,.95,.88),1.),(q(0,-.55,.9),.35,(1,.8,.7),1.2)):
        l=bpy.data.lights.new('l','AREA'); l.shape='DISK'; l.size=sz*R*2.1; l.color=col; D=R*3.4; l.energy=pw*key*D*D*7.2; lo_=bpy.data.objects.new('l',l); bpy.context.collection.objects.link(lo_); v=v/np.linalg.norm(v); lo_.location=X(c+v*D); lo_.rotation_euler=X(-v).to_track_quat('-Z','Y').to_euler()
    sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True; bg=sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value=(.10,.17,.165,1); bg.inputs[1].default_value=.8
    k=.45 if QUICK else 1; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=24 if QUICK else spp; sc.cycles.use_adaptive_sampling=True; sc.cycles.adaptive_threshold=.02; sc.cycles.use_denoising=True; sc.cycles.max_bounces=5; sc.cycles.diffuse_bounces=2; sc.cycles.glossy_bounces=2; sc.cycles.transmission_bounces=6; sc.cycles.transparent_max_bounces=8; sc.cycles.caustics_reflective=False; sc.cycles.caustics_refractive=False
    sc.render.film_transparent=True; sc.render.resolution_x=int(w*k); sc.render.resolution_y=int(h*k); sc.view_settings.view_transform='ACES 2.0'; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.filepath=f'/tmp/cov_{name}.png'; bpy.ops.render.render(write_still=True)
    im=cv2.imread(f'/tmp/cov_{name}.png',cv2.IMREAD_UNCHANGED).astype(np.float32)/255; H,W=im.shape[:2]; y,x=np.mgrid[0:H,0:W].astype(np.float32); s=np.clip(np.hypot((x/W-.5)*1.35,(y/H-.46)*1.25)/.86,0,1); s=(s*s*(3-2*s))[...,None]; bgc=(1-s)*np.array([.325,.365,.10])+s*np.array([.128,.135,.022]); al=im[...,3:]; o=im[...,:3]*al+bgc*(1-al); o=np.clip(o*255+np.random.default_rng(1).normal(0,.6,o.shape),0,255).astype(np.uint8); cv2.imwrite(f'/tmp/cov_{name}.jpg',o,[1,92])
    if not QUICK: cv2.imwrite(f'../app/img/{name}.webp',o,[cv2.IMWRITE_WEBP_QUALITY,84])
    print(name,len(parts),'parts',round(time.time()-t0),'s',flush=True)
wob=lambda C:np.sin(C[:,1]*34)*.0045+np.sin(C[:,1]*91+C[:,2]*40)*.0022
VEIN=lambda p:p['pack'] in('arteries','veins') and p['V'][:,1].mean()>1.02 and not re.search('Digital|palm|Radial|Ulnar|Cephalic|Basilic|cubital|inteross',p['n'],re.I)
def under():                                   # the fat just below the skin, so the cut edge has a body to it
    p=next(p for p in P if p['n']=='Skin' and p['space']=='body'); return [dict(p,n='Under skin',V=p['V']-p['N']*.0028,mat='fat',half=2)]
KA=EA=0
for a in sys.argv:
    if a.startswith('--ka='): KA=float(a[5:])
    if a.startswith('--ea='): EA=float(a[5:])
C={
 'start':lambda:shot('start',under()+pick(lambda p:p['pack']=='skin' or p['pack']=='muscles' or p['n'] in('Sclera','Iris') or (p['pack']=='bones' and p['V'][:,1].mean()>1.0)),az=24,el=3,box=((-.20,1.16,-.10),(.20,1.735,.13)),pad=.98,half=lambda p:p.get('half') or (1 if p['pack']=='skin' else 0 if p['pack']=='eyes' else -1)),
 'bones':lambda:shot('bones',pick(lambda p:p['pack']=='bones'),az=34,el=2,box=((-.135,1.33,-.09),(.135,1.725,.10)),pad=.98),
 'joints':lambda:shot('joints',pick('.',sp='knee'),az=30,el=10,box=((-.05,-.075,-.05),(.05,.075,.05)),pad=.98) if 0 else kneeshot(),
 'muscles':lambda:shot('muscles',pick(lambda p:p['pack'] in('muscles',) or (p['pack']=='bones' and p['V'][:,1].mean()>.8)),az=158,el=8,box=((-.26,1.07,-.12),(.26,1.66,.10)),pad=.92),
 'heart':lambda:shot('heart',pick(lambda p:p['pack']=='heart' and not re.search('cavity|valve|Papillary',p['n'])),az=14,el=8,pad=.98),
 'vessels':lambda:shot('vessels',pick(lambda p:(p['pack'] in('arteries','veins') and re.search(r'aorta|vena cava|carotid|jugular|ubclavian|xillary|rachial|enal (art|ve)|liac|oeliac|esenteric|Brachiocephalic|Splenic|epatic (art|ve)|Portal|gastric',p['n']) and not re.search('nternal carotid|xternal carotid',p['n']) and not re.search('Deep|deep|ircumflex|recurrent|branches',p['n'])) or (p['pack']=='heart' and not re.search('cavity|valve|Papillary',p['n'])) or p['n']=='Kidney'),az=16,el=5,box=((-.15,1.09,-.08),(.15,1.475,.12)),pad=.94),
 'lungs':lambda:shot('lungs',pick(lambda p:p['pack']=='lungs' and p['n'] not in('Pulmonary artery','Pulmonary veins') and not(re.search('lobe of lung',p['n']) and p['s']=='L'),'Thyroid cartilage','Cricoid'),az=16,el=4,pad=.96),
 'brain':lambda:shot('brain',pick(lambda p:p['pack']=='brain' and not re.search('Olfactory|nerve|chiasm|tract',p['n'])),az=62,el=16,pad=.94),
 'nerves':lambda:shot('nerves',pick('.',sp='neuron'),az=20,el=14,pad=.8),
 'digest':lambda:shot('digest',pick(lambda p:p['pack']=='organs' and re.search('Stomach|Liver|Gallbladder|Pancreas|colon|Jejunum|Ileum|Duodenum|Oesoph|Rectum|Appendix|Taenia|Ileocecal|Spleen|Bile duct|Cystic',p['n']) and 'meso' not in p['n']),az=14,el=6,box=((-.15,.94,-.06),(.15,1.31,.12)),pad=.98),
 'kidney':lambda:cutshot('kidney',pick('.',sp='kidney',no=('Ureter','Renal capsule')),'Renal cortex',KA),
 'repro':lambda:shot('repro',pick('Uterus','Cervix','Ovary','Uterine .fallop','Vagina','Ovarian lig',sp='female'),az=14,el=10,pad=.98,box=None),
 'senses':lambda:cutshot('senses',pick('.',sp='eye',no=('Conjunctiva','Vitreous body','Aqueous humour','Superior oblique','Inferior oblique','Lateral rectus')),'Sclera',EA),
 'control':lambda:shot('control',pick(lambda p:p['n'] in('Thyroid gland','Trachea','Thyroid cartilage','Cricoid cartilage','Common carotid artery','Internal jugular vein','Arch of aorta','Brachiocephalic trunk','Brachiocephalic vein','Superior vena cava','Subclavian artery','Parathyroid glands'  ,'Arytenoid cartilage')),az=20,el=4,box=((-.05,1.375,-.04),(.05,1.485,.06)),pad=.98),
}
CUT={'kidney':('z',0.),'senses':('x',0.)}
def cutshot(n,ps,ref,az):
    q=[p for p in ps if p['n']==ref]; lo=np.min([p['V'].min(0) for p in q],0); hi=np.max([p['V'].max(0) for p in q],0); c=(lo+hi)/2; ax=CUT[n][0]; no={'x':(1,0,0),'z':(0,-1,0)}[ax]; print(n,'centre',c.round(4),'size',(hi-lo).round(4)); shot(n,ps,az=az or {'kidney':-18,'senses':62}[n],el=10,pad=1.0 if n=='kidney' else 1.12,box=(lo,hi) if n=='kidney' else (lo-[0,0,.012],hi+[0,0,.001]),cut=((c[0],-c[2],c[1]),no))
def kneeshot():
    k=pick('.',sp='knee'); m=[p for p in k if re.search('ligament|Menisci|tendon|cartilage',p['n'])]; lo=np.min([p['V'].min(0) for p in m],0); hi=np.max([p['V'].max(0) for p in m],0); print('knee',lo,hi); shot('joints',k,az=34,el=10,box=(lo-.012,hi+.012),pad=1.0)
if __name__=='__main__':
    ns=[a for a in sys.argv[1:] if a[0]!='-'] or list(C)
    for n in ns: C[n]()
