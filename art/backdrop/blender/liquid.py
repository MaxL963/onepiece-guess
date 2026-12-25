# The white liquid that erupts under Doom's throne (film.py): a real flow of water, on real steps and walls. args: resolution frames S. Writes out/liquidRES/NNNN.npz, one mesh for each 1/48 s after it breaks out
import bpy,sys,os,time,math,random,shutil,numpy as np
S=sys.argv[-1]; RES,LAST=[int(v) for v in sys.argv[-3:-1]]; OUT=S+f'/blender/out/liquid{RES}/'; TMP=S+f'/blender/out/flow{RES}'
for d in (OUT,TMP): shutil.rmtree(d,ignore_errors=True); os.makedirs(d)
bpy.ops.wm.read_homefile(use_empty=True); sc=bpy.context.scene; sc.render.fps=48; sc.frame_start=1; sc.frame_end=LAST
def solid(n,poly,z0,z1): # a prism over an outline
    k=len(poly); me=bpy.data.meshes.new(n); me.from_pydata([(x,y,z) for z in (z0,z1) for x,y in poly],[],[tuple(range(k))[::-1],tuple(range(k,2*k))]+[(i,(i+1)%k,k+(i+1)%k,k+i) for i in range(k)]); o=bpy.data.objects.new(n,me); sc.collection.objects.link(o)
    bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(False); return o
rect=lambda x0,x1,y0,y1:[(x0,y0),(x1,y0),(x1,y1),(x0,y1)]
def wall(o): m=o.modifiers.new('f','FLUID'); m.fluid_type='EFFECTOR'; m.effector_settings.effector_type='COLLISION'; m.effector_settings.surface_distance=.3
for i in range(7): # the steps as in hall.py
    f=-1.1-.27*i; w=.86+.224*i; far=2.0+.70*i; wall(solid(f'step{i}',rect(-2,2,f,5.4) if i==0 else [(-far,5.4),(-far,f+(far-w)*.40),(-w,f),(w,f),(far,f+(far-w)*.40),(far,5.4)],-.4,1.4-.2*i))
R_=[(1.6,5.0),(3.2,4.6),(3.35,3.3),(3.45,1.6),(3.8,-.7),(4.6,-1.15),(5.6,-1.45),(7.4,-1.8),(7.4,6.4)]; wall(solid('room',[(-x,y) for x,y in reversed(R_)]+R_,-.4,14)) # the walls, solid up to the outside
wall(solid('him',rect(-.80,.80,-.75,1.15),1.2,3.05))
def jet(n,poly,z0,z1,keys): # keys: when (s), how fast; the last one stops it. The flow takes on about 1/1.6 of a jet's speed
    o=solid(n,poly,z0,z1); m=o.modifiers.new('f','FLUID'); m.fluid_type='FLOW'; s=m.flow_settings; s.flow_type='LIQUID'; s.flow_behavior='INFLOW'; s.use_initial_velocity=True; s.surface_distance=.2
    for t,v in keys: fr=1+round(t*48); s.velocity_coord=[c*1.6 for c in (v or keys[-2][1])]; s.use_inflow=v is not None; s.keyframe_insert('velocity_coord',frame=fr); s.keyframe_insert('use_inflow',frame=fr)
R=random.Random(9); disc=lambda x,y,r:[(x+r*math.cos(i*math.pi/5),y+r*math.sin(i*math.pi/5)) for i in range(10)]
for i,(x,y,r,vx,vy,vz) in enumerate(((-.42,1.75,.27,-.8,-.5,12.6),(.38,1.95,.30,.5,-.3,14.6),(0,1.55,.24,.1,-1.2,9.4),(-.95,1.7,.20,-2.2,-.7,11.0),(1.0,1.6,.20,2.5,-.6,10.2))): t0=.03*i; jet(f'behind{i}',disc(x,y,r),1.45,1.72,[(t0,(vx,vy,vz:=vz*1.25)),(t0+.2,(vx*1.3,vy,vz*.92)),(t0+.42,(vx*.6,vy*1.5,vz*.55)),(t0+.5,None)]) # the great ones, behind him
for i in range(17): # a crown around him: low in front, high at the sides
    a=math.radians(-205+230*i/16+R.uniform(-4,4)); x,y=1.38*math.cos(a),.05+1.0*math.sin(a); side=abs(math.cos(a)); up=2.6+6.2*side**1.5+R.uniform(-.8,1.5)*side; out=R.uniform(3.0,5.2); t0=R.uniform(0,.12); r=R.uniform(.13,.21); v=(math.cos(a)*out,math.sin(a)*out-.6,up)
    jet(f'crown{i}',disc(x,y,r),1.45,1.70,[(t0,v),(t0+.16,(v[0]*1.25,v[1]*1.25,v[2]*.8)),(t0+R.uniform(.28,.45),(v[0],v[1],v[2]*.4)),(t0+.5,None)])
X=(-6.6,6.6,-8.0,5.2,0,12.4); me=solid('domain',rect(*X[:4]),X[4],X[5]); m=me.modifiers.new('f','FLUID'); m.fluid_type='DOMAIN'; d=m.domain_settings; d.domain_type='LIQUID'; d.resolution_max=RES; d.cache_directory=TMP; d.cache_type='ALL'; d.cache_frame_start=1; d.cache_frame_end=LAST
d.use_mesh=True; d.mesh_scale=2; d.mesh_particle_radius=1.45; d.use_adaptive_timesteps=True; d.cfl_condition=3; d.timesteps_max=5; d.timesteps_min=1; d.use_fractions=True; d.particle_radius=1.2; d.flip_ratio=.95
for s,v in (('top',False),('front',False),('back',True),('left',False),('right',False),('bottom',True)): setattr(d,'use_collision_border_'+s,v)
t0=time.time(); bpy.context.view_layer.objects.active=me; me.select_set(True)
print(bpy.ops.fluid.bake_all(),'baked',round(time.time()-t0),'s',flush=True)
for f in range(1,LAST+1):
    sc.frame_set(f); e=me.evaluated_get(bpy.context.evaluated_depsgraph_get()); q=e.to_mesh(); n=len(q.vertices); q.calc_loop_triangles(); v=np.empty(n*3,np.float32); q.vertices.foreach_get('co',v); t=np.empty(len(q.loop_triangles)*3,np.int32); q.loop_triangles.foreach_get('vertices',t); v=v.reshape(-1,3)
    np.savez(OUT+f'{f:04d}.npz',v=v,t=t.reshape(-1,3)); 
    if f%8==1: print(f,round((f-1)/48,2),n,'z',v[:,2].max().round(1) if n else '-','reach',np.hypot(v[:,0],v[:,1]+.9).max().round(1) if n else '-',flush=True)
    e.to_mesh_clear()
