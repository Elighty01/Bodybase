"""Fast Cycles preview: render(list of (V,F,rgb)), camera from direction."""
import bpy,numpy as np,math
from mathutils import Vector
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def add(V,F,rgb,name='m',rough=.45,sss=0,alpha=1,smooth=True):
    me=bpy.data.meshes.new(name); W=np.stack([V[:,0],-V[:,2],V[:,1]],1)
    me.vertices.add(len(W)); me.vertices.foreach_set('co',W.astype(np.float32).ravel())
    me.loops.add(len(F)*3); me.loops.foreach_set('vertex_index',F.astype(np.int32).ravel())
    me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,len(F)*3,3,dtype=np.int32))
    me.update(calc_edges=True)
    if smooth: me.polygons.foreach_set('use_smooth',np.ones(len(F),bool))
    ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob)
    key='%.2f%.2f%.2f%.2f%.2f'%(*rgb,rough,alpha); mt=bpy.data.materials.get(key)
    if not mt:
        mt=bpy.data.materials.new(key); mt.use_nodes=True; b=mt.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*rgb,1); b.inputs['Roughness'].default_value=rough; b.inputs['Alpha'].default_value=alpha
        if sss: b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(.01,.004,.002)
    me.materials.append(mt); return ob
def shot(path,center,size,direction=(0,0,1),w=700,h=1000,samples=24,bg=(.02,.09,.085)):
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=samples; sc.cycles.use_denoising=True; sc.cycles.max_bounces=4
    sc.render.resolution_x=w; sc.render.resolution_y=h; sc.render.filepath=path; sc.render.image_settings.file_format='PNG'
    if not sc.world: sc.world=bpy.data.worlds.new('w')
    sc.world.use_nodes=True; sc.world.node_tree.nodes['Background'].inputs[0].default_value=(*bg,1); sc.world.node_tree.nodes['Background'].inputs[1].default_value=1
    for o in [o for o in bpy.data.objects if o.type in('CAMERA','LIGHT')]: bpy.data.objects.remove(o)
    c=Vector((center[0],-center[2],center[1])); d=Vector((direction[0],-direction[2],direction[1])).normalized()
    cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=size; co=bpy.data.objects.new('c',cam); bpy.context.collection.objects.link(co); co.location=c+d*3; co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); sc.camera=co
    right=d.cross(Vector((0,0,1))).normalized()*-1 if abs(d.z)<.99 else Vector((1,0,0)); up=right.cross(d)*-1
    for off,e,s in [((d*1.2+up*1.1-right*1.0),60,1.2),((d*.9+right*1.4+up*.2),22,1.4),((-d*1.2+up*.9+right*.6),50,.8)]:
        l=bpy.data.lights.new('l','AREA'); l.energy=e*size; l.size=s*size*.8; lo=bpy.data.objects.new('l',l); bpy.context.collection.objects.link(lo); lo.location=c+off*max(size,.3)*1.1; lo.rotation_euler=(c-lo.location).to_track_quat('-Z','Y').to_euler(); l.energy=e*max(size,.3)**2
    bpy.ops.render.render(write_still=True)
