# Quick looks: helper used by the other scripts
import bpy,math
from mathutils import Vector as V
def gpu(samples=32):
    sc=bpy.context.scene; sc.render.engine='CYCLES'; p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='OPTIX'; p.get_devices()
    for d in p.devices: d.use=d.type=='OPTIX'
    sc.cycles.device='GPU'; sc.cycles.samples=samples; sc.cycles.use_denoising=True; sc.cycles.denoiser='OPTIX' ; return sc
def camera(loc,look,lens=50,name='cam'):
    c=bpy.data.cameras.new(name); c.lens=lens; o=bpy.data.objects.new(name,c); bpy.context.scene.collection.objects.link(o); o.location=loc; o.rotation_euler=(V(look)-V(loc)).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.camera=o; return o
def studio(e=1.0):
    sc=bpy.context.scene; w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.10,.12,.15,1)
    for n,r,en,c in (('key',(.8,.2,.7),3.2*e,(1,.95,.85)),('rim',(-1.0,0,2.7),4*e,(.6,1,.75))):
        l=bpy.data.lights.new(n,'SUN'); l.energy=en; l.color=c; l.angle=.1; o=bpy.data.objects.new(n,l); o.rotation_euler=r; sc.collection.objects.link(o)
def shot(path,w=900,h=900):
    sc=bpy.context.scene; sc.render.resolution_x=w; sc.render.resolution_y=h; sc.render.filepath=path; bpy.ops.render.render(write_still=True)
