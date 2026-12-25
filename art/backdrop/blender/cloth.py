# Hood, cloak and tunic fall on him as real cloth. Saves doom.blend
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
# mask back on the face: eyes sit where the mask's own sockets are
m=D['mask']; dgm=solid(m); bv=BVHTree.FromPolygons([v.co for v in dgm.vertices],[p.vertices[:] for p in dgm.polygons]); c=m.location; R3=m.rotation_euler.to_matrix()
def face(x,z):
    q=c+R3@V((x,-.4,z)); h=bv.ray_cast(q,R3@V((0,1,0))); return h[0] if h[0] else q+R3@V((0,.3,0))
for s,x in (('L',1),('R',-1)):
    for n,z in (('socket',.022),('eye',.022)):
        o=D[n+s]; p=sum((v.co for v in o.data.vertices),V())/len(o.data.vertices); q=face(x*.038,z)+R3@V((0,.004 if n=='socket' else -.004,0)); o.data.transform(M.Translation(q-p))
for i in range(5): o=D[f'grille{i}']; p=sum((v.co for v in o.data.vertices),V())/len(o.data.vertices); o.data.transform(M.Translation(face((i-2)*.0105,-.060)+R3@V((0,.003,0))-p))
rig=D['rig']; on,_=carry(rig,'chest'); put,_=carry(rig,'head')
plates=[o for o in D if o.type=='MESH' and o.name.startswith(('pauld','upper','elbow','cuff','thigh','knee','greave','palm','back','fL','fR','breast','belt'))]
col=join('solid',[body,m]+plates); r=col.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=.013; r2=col.modifiers.new('s','SMOOTH'); r2.iterations=3
me=solid(col); D.remove(col); col=link(D.new('solid',me)); print('collider',len(me.vertices),round(time.time()-T0,1),'s')
SEAT=.478
walls=[box('w0',(0,.10,SEAT-.25),(1.30,.66,.5),None,bev=0),box('w1',(0,.50,1.3),(1.6,.16,2.6),None,bev=0),box('w2',(0,0,-.05),(4,4,.1),None,bev=0),box('w3',(.70,.05,.45),(.15,.72,.9),None,bev=0),box('w4',(-.70,.05,.45),(.15,.72,.9),None,bev=0)]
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
jobs=part.split(',') if part!='all' else ['tunic','cloak','hood']
out=[]
if 'tunic' in jobs: # over the lap, then down between his knees to the floor
    W=.33; Lg=1.10; LAP=.36
    def f(u,v):
        x=(u-.5)*2*W; s=v*Lg; y0=-.10
        if s<LAP: return V((x,y0-s,.735-.10*s+.012*sin(u*19)*(.2+v)))
        return V((x*lerp(1,1.12,clamp((s-LAP)*2)),y0-LAP-.030*cos(u*30)*clamp((s-LAP)*4),.699-(s-LAP)))
    o=sheet('tunic',58,92,f,X['tunic'],lambda u,v:abs(u-.5)*2*W<lerp(.185,.235,clamp(v*Lg/.9)))
    out.append(fall(o,{v.index:1 for v in o.data.vertices if v.co.y>-.115},FR,bend=5,stiff=30,self=False,mass=.5))
if 'cloak' in jobs:
    def f(u,v):
        a=rad(lerp(-10,190,u)); sn=max(0,sin(a)); p=on((.128*cos(a),-.392+.222*sn,1.035+.11*sn)); d=V((cos(a)*.8,max(.62,sin(a)),0)).normalized(); Ln=lerp(1.30,1.0,sn**1.5); s=v*Ln # it falls behind his arms, so that they stay free
        up=min(s,.16); z=p.z+up*1.05; k=max(0,s-.10)
        tx=((.575-abs(p.x))/abs(d.x)) if abs(d.x)>1e-3 else 9; ty=((.365-p.y)/d.y) if d.y>1e-3 else 9; t=min(tx,ty)
        q=p+d*min(k,t); z-=max(0,k-t); w=.010*sin(u*64+noise.noise(V((u*9,1,1)))*4)*clamp(v*3)
        return V((q.x,q.y+w*abs(d.x),z+w))
    o=sheet('cloak',108,70,f,X['wool'])
    out.append(fall(o,{i:1 for i in range(108*2)},FR,bend=1.1,mass=.45,self=False,q=6))
if 'hood' in jobs:
    NU,NV=92,58
    def f(u,v): # u: from one side of the chest over the head to the other; v: from the rim over the brow to the nape
        a=lerp(-1,1,u); th=abs(a); sg=1 if a>0 else -1
        # an arch: straight sides, round top
        k=clamp((1-th)/.62); ang=k*pi/2; w=lerp(.150,.165,sin(pi*min(1,v*1.3)))*(1-.55*v**5); top=1.452+.020*sin(pi*v)-.10*v**4; mid=1.235
        if th>.38: q=(th-.38)/.62; x=lerp(w,lerp(.118,.23,min(1,v*1.7)),q**1.4); z=lerp(mid,lerp(1.045,1.135,min(1,v*1.6)),q)
        else: ang=(1-th/.38)*pi/2; x=w*cos(ang); z=mid+(top-mid)*sin(ang)
        y0=-.585+.03*(1-min(1,(z-1.04)/.3)) + .10*clamp((1.24-z)/.2); y1=-.215+.10*clamp((1.30-z)/.2); y=lerp(y0,y1,v**.9)
        fold=.007*sin(v*26+th*5+noise.noise(V((u*4,v*4,3)))*3)*clamp(v*5)*clamp((1-v)*6)
        q=V((sg*(x+fold),y-.030*(1-v)*clamp((z-1.2)/.1),z+fold*.8-.045*(1-v)**2*clamp((z-1.2)/.2))); k=clamp((q.z-1.10)/.16); return on(q).lerp(put(q),k*k*(3-2*k))
    o=sheet('hood',NU,NV,f,X['wool'])
    pin={}
    for j in range(NV):
        for i in range(NU):
            u=i/(NU-1); v=j/(NV-1); w=max(0,1-v/.05) if .12<u<.88 else (1 if v<.12 else 0)
            if u in(0,1) or i in (1,NU-2): w=1
            if j>=NV-2: w=1
            if w>0: pin[j*NU+i]=w
    out.append(fall(o,pin,max(30,FR//2),bend=.35,stiff=14))
for o in [col]+walls: D.remove(o)
for o in out: bpy.data.libraries.write(S+f'/blender/{o.name}.blend',{o},fake_user=True)
print('done',round(time.time()-T0,1),'s')
