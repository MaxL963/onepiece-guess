# Mantle, cloak and tunic fall on him as real cloth. Saves doom.blend
import bpy,sys,time
S=sys.argv[-1]; FR=int(sys.argv[-2]) if sys.argv[-2].isdigit() else 60; sys.path.insert(0,S+'/blender')
from kit import *; from mathutils.bvhtree import BVHTree; from mathutils import noise
T0=time.time(); bpy.ops.wm.open_mainfile(filepath=S+'/blender/armour.blend'); X=stuff(); sc=bpy.context.scene; D=bpy.data.objects; body=D['body']; vl=bpy.context.view_layer
def solid(o): # a plain copy of what is shown
    dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg); me=bpy.data.meshes.new_from_object(e); me.transform(o.matrix_world); return me
def join(name,obs):
    import bmesh; bm=bmesh.new()
    for o in obs: bm.from_mesh(solid(o))
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return link(D.new(name,me))
m=D['mask']
rig=D['rig']; on,_=carry(rig,'chest'); put,_=carry(rig,'head')
plates=[o for o in D if o.type=='MESH' and o.name.startswith(('pauld','upper','elbow','cuff','thigh','knee','greave','palm','back','fL','fR','breast','belt','cowl'))]
col=join('solid',[body,m]+plates); r=col.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=.013; r2=col.modifiers.new('s','SMOOTH'); r2.iterations=3
me=solid(col); D.remove(col); col=link(D.new('solid',me)); print('collider',len(me.vertices),round(time.time()-T0,1),'s')
SEAT=.478
walls=[box('w5',(0,-.305,.235),(1.1,.10,.47),None,bev=0),box('w0',(0,.10,SEAT-.25),(1.30,.66,.5),None,bev=0),box('w1',(0,.50,1.3),(1.6,.16,2.6),None,bev=0),box('w2',(0,0,-.05),(4,4,.1),None,bev=0),box('w3',(.70,.05,.45),(.15,.72,.9),None,bev=0),box('w4',(-.70,.05,.45),(.15,.72,.9),None,bev=0)]
for o in [col]+walls:
    c_=o.modifiers.new('c','COLLISION'); o.collision.thickness_outer=.006; o.collision.thickness_inner=.03; o.collision.cloth_friction=14; o.collision.damping=.6
def fall(o,pins,frames,**k):
    g=o.vertex_groups.new(name='pin')
    for i,w in pins.items(): g.add([i],w,'REPLACE')
    m=o.modifiers.new('cloth','CLOTH'); s=m.settings; s.quality=k.get('q',7); s.mass=k.get('mass',.35); s.tension_stiffness=s.compression_stiffness=k.get('stiff',18); s.shear_stiffness=k.get('shear',6); s.bending_stiffness=k.get('bend',.7); s.tension_damping=s.compression_damping=6; s.air_damping=2; s.vertex_group_mass='pin'; s.pin_stiffness=1
    c=m.collision_settings; c.collision_quality=3; c.distance_min=.007; c.use_self_collision=k.get('self',True); c.self_distance_min=.006; c.self_friction=6
    m.point_cache.frame_end=frames+1; sc.frame_end=frames+1
    for f in range(1,frames+2): sc.frame_set(f)
    me=solid(o); n=o.name; mt=o.data.materials[0]; D.remove(o); me.materials.clear(); me.materials.append(mt); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); q=link(D.new(n,me)); print(n,len(me.vertices),round(time.time()-T0,1),'s'); return q
def sheet(name,nu,nv,f,mt,keep=None):
    vs=[f(i/(nu-1),j/(nv-1)) for j in range(nv) for i in range(nu)]; fs=[(j*nu+i,j*nu+i+1,(j+1)*nu+i+1,(j+1)*nu+i) for j in range(nv-1) for i in range(nu-1) if not keep or keep((i+.5)/(nu-1),(j+.5)/(nv-1))]
    o=mesh(name,vs,fs,mt)
    if keep:
        import bmesh; bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS'); bm.to_mesh(o.data); bm.free()
    return o
part=sys.argv[-3] if len(sys.argv)>3 else 'all'
jobs=part.split(',') if part!='all' else ['tunic','cloak','mantle']
out=[]
if 'tunic' in jobs: # over the lap, then down between his knees to the floor
    W=.24; Lg=.84; LAP=.40
    def f(u,v):
        x=(u-.5)*2*W; s=v*Lg; y0=-.09
        if s<LAP: return V((x,y0-s,.735-.10*s+.012*sin(u*19)*(.2+v)))
        return V((x*lerp(1,1.12,clamp((s-LAP)*2)),y0-LAP-.022*cos(u*24)*clamp((s-LAP)*4),.695-(s-LAP)))
    o=sheet('tunic',58,92,f,X['tunic'],lambda u,v:abs(u-.5)*2*W<lerp(.18,.20,v))
    out.append(fall(o,{v.index:1 for v in o.data.vertices if v.co.y>-.105},FR,bend=5,stiff=30,self=False,mass=.5))
if 'cloak' in jobs:
    def f(u,v):
        a=rad(lerp(-10,190,u)); sn=max(0,sin(a)); p=on((.128*cos(a),-.392+.222*sn,1.035+.11*sn)); d=V((cos(a),max(.36,sin(a)),0)).normalized(); Ln=lerp(1.42,1.05,sn**1.5); s=v*Ln # over his shoulders, then down behind his arms
        up=min(s,.13); z=p.z+up*1.05; k=max(0,s-.06)
        tx=((.42-abs(p.x))/abs(d.x)) if abs(d.x)>1e-3 else 9; ty=((.365-p.y)/d.y) if d.y>1e-3 else 9; t=min(tx,ty)
        q=p+d*min(k,t); z-=max(0,k-t); w=.010*sin(u*64+noise.noise(V((u*9,1,1)))*4)*clamp(v*3)
        return V((q.x,q.y+w*abs(d.x),z+w))
    o=sheet('cloak',108,70,f,X['wool'])
    out.append(fall(o,{i:1 for i in range(108*2)},FR,bend=1.1,mass=.45,self=False,q=6))
if 'mantle' in jobs: # a short cape over his shoulders, open at the front between the clasps. Laid by walking outward from his neck: along what is below, and down where that falls away
    nk=rig.matrix_world@rig.pose.bones['neck'].head; NU,NV=168,48; bv=BVHTree.FromPolygons([v.co for v in col.data.vertices],[p.vertices[:] for p in col.data.polygons]); g=[]
    def under(x,y): h=bv.ray_cast(V((x,y,nk.z+.16)),V((0,0,-1)),.6); return h[0].z+.016 if h[0] else -9
    for i in range(NU):
        u=i/(NU-1); a=rad(lerp(-66,246,u)); L=lerp(.17,.43,clamp((sin(a)+.90)/.75)**.8); r=.10; z=nk.z+.045; ds=L/(NV-1); at=lambda r:(nk.x+cos(a)*r*(1+.06*abs(cos(a))),nk.y+.01+sin(a)*r*.92); line=[]
        for j in range(NV):
            line.append((*at(r),z)); h=under(*at(r+ds))
            if h>z-1.3*ds: d=clamp((h-z)/ds,-1.3,.9); k=(1+d*d)**-.5; r+=ds*k; z+=ds*d*k
            else: r+=.22*ds; z-=.975*ds; z=max(z,under(*at(r)))
        g.append(line)
    for _ in range(6): g=[[tuple((g[max(0,i-1)][j][q]+g[min(NU-1,i+1)][j][q]+g[i][max(0,j-1)][q]+g[i][min(NV-1,j+1)][q]+2*g[i][j][q])/6 for q in range(3)) for j in range(NV)] for i in range(NU)]
    vs=[]
    for j in range(NV):
        for i in range(NU):
            u=i/(NU-1); a=rad(lerp(-66,246,u)); v=j/(NV-1); w=sin(u*58+noise.noise(V((u*6,v*1.5,2)))*5)*.013*v**1.3; x,y,z=g[i][j]; vs.append((x+cos(a)*(w+.006),y+sin(a)*(w+.006),z+.4*abs(w)+.004*noise.noise(V((x*14,y*14,1)))))
    out.append(mesh('mantle',vs,[(j*NU+i,j*NU+i+1,(j+1)*NU+i+1,(j+1)*NU+i) for j in range(NV-1) for i in range(NU-1)],X['wool']))
for o in [col]+walls: D.remove(o)
for o in out: bpy.data.libraries.write(S+f'/blender/{o.name}.blend',{o},fake_user=True)
print('done',round(time.time()-T0,1),'s')
