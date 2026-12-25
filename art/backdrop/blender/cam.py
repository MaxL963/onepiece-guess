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
# ---- the hall's picture: W by H points, he sits at X0. Every part of the hall was measured on one reference picture, 736 points across, which lies in it from OFF to OFF+736
W,H,X0,OFF=1740,1308,1214,842; BOX=(1034,590,360,270) # BOX: the throne's own picture: x, y, width, height
F,CX,HOR,CAMY,CAMZ=1140,372,745,-12.0,2.27 # points for one metre at one metre; the reference's middle and horizon; where the camera stands
def at(x,y,z): return V(((x-CX)*z/F,CAMY+z,CAMZ+(HOR-y)*z/F)) # what is seen at (x, y) of the reference, z metres from the camera
