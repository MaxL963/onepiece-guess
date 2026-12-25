# The throne hall round Doom. args: width samples name S. Every light group becomes its own picture (name-group.npy), plus depth and his outline
import bpy,sys,math,os
S=sys.argv[-1]; NAME=sys.argv[-2]; SAMP=int(sys.argv[-3]); WID=int(sys.argv[-4]); FK=1.3125; sys.path.insert(0,S+'/blender')
from kit import *; import cam, numpy as np
bpy.ops.wm.open_mainfile(filepath=S+'/blender/doom.blend'); X=stuff(); D=bpy.data.objects; sc=cam.gpu(SAMP); vl=bpy.context.view_layer; ART=S+'/art/out/'
for n in ('rig','body'): D.remove(D[n])
STEP=.155; NS=3; HD=STEP*NS; CAMY=-12.0; CAMZ=1.20; HOR=345; F=1810 # pixels for one metre at one metre, in a 1440 wide picture
BIG=1.12; DOOM=[o for o in D if o.type=='MESH'] # he fills his throne
SLIM=1.06 # across
for o in DOOM: o.data.transform(o.matrix_world); o.matrix_world=M.Identity(4); o.scale=(SLIM,BIG,BIG); o.location.z=HD
SHEET=D['drape']; DOOM.remove(SHEET) # the cloth he sits on is lit with him, but is not part of his outline
# ---- stone and metal
def stone(name,col,rough,scale=1.0,bump=.35,metal=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; N=m.node_tree; b=N.nodes['Principled BSDF']; g=N.nodes.new('ShaderNodeNewGeometry'); mp=N.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(scale,)*3; N.links.new(g.outputs['Position'],mp.inputs[0])
    n=N.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1.7; n.inputs['Detail'].default_value=10; n.inputs['Roughness'].default_value=.66; N.links.new(mp.outputs[0],n.inputs['Vector'])
    r=N.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.28; e[1].position=.74; e[0].color=(*[c*.35 for c in col],1); e[1].color=(*[c*1.5 for c in col],1); N.links.new(n.outputs['Fac'],r.inputs[0]); N.links.new(r.outputs[0],b.inputs['Base Color'])
    mr=N.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.3; mr.inputs[2].default_value=.7; mr.inputs[3].default_value=rough*1.35; mr.inputs[4].default_value=rough*.7; N.links.new(n.outputs['Fac'],mr.inputs[0]); N.links.new(mr.outputs[0],b.inputs['Roughness']); b.inputs['Metallic'].default_value=metal
    v=N.nodes.new('ShaderNodeTexVoronoi'); v.feature='DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value=1.1; N.links.new(mp.outputs[0],v.inputs['Vector']); cr=N.nodes.new('ShaderNodeMapRange'); cr.inputs[2].default_value=.012; N.links.new(v.outputs[0],cr.inputs[0])
    ad=N.nodes.new('ShaderNodeMath'); ad.operation='MULTIPLY_ADD'; ad.inputs[1].default_value=.5; N.links.new(cr.outputs[0],ad.inputs[0]); N.links.new(n.outputs['Fac'],ad.inputs[2]); bp=N.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.02; N.links.new(ad.outputs[0],bp.inputs['Height']); N.links.new(bp.outputs[0],b.inputs['Normal']); return m
DAIS=stone('dais',(.040,.043,.040),.36,1.9,.5); WALL=stone('wall',(.040,.058,.056),.62,.7,.6); THR=stone('throne',(.030,.036,.036),.30,2.2,.18); COL=stone('col',(.045,.060,.058),.5,.9,.5); BR=mat('bronze',(.42,.24,.075),1,.34,worn=.5)
# floor: black polished slabs
FL=bpy.data.materials.new('floor'); FL.use_nodes=True; N=FL.node_tree; b=N.nodes['Principled BSDF']; g=N.nodes.new('ShaderNodeNewGeometry'); br=N.nodes.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value=1; br.inputs['Brick Width'].default_value=1.5; br.inputs['Row Height'].default_value=.75; br.inputs['Mortar Size'].default_value=.008; br.inputs['Color1'].default_value=(.012,.015,.015,1); br.inputs['Color2'].default_value=(.030,.032,.028,1); br.inputs['Mortar'].default_value=(.002,.002,.002,1); N.links.new(g.outputs['Position'],br.inputs['Vector']); N.links.new(br.outputs['Color'],b.inputs['Base Color'])
n=N.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1.3; n.inputs['Detail'].default_value=9; N.links.new(g.outputs['Position'],n.inputs['Vector']); mr=N.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.35; mr.inputs[2].default_value=.7; mr.inputs[3].default_value=.07; mr.inputs[4].default_value=.30; N.links.new(n.outputs['Fac'],mr.inputs[0]); N.links.new(mr.outputs[0],b.inputs['Roughness']); bp=N.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.25; bp.inputs['Distance'].default_value=.01; md=N.nodes.new('ShaderNodeMath'); md.operation='SUBTRACT'; N.links.new(n.outputs['Fac'],md.inputs[0]); N.links.new(br.outputs['Fac'],md.inputs[1]); N.links.new(md.outputs[0],bp.inputs['Height']); N.links.new(bp.outputs[0],b.inputs['Normal'])
mesh('floor',[(-30,-14,0),(16,-14,0),(16,24,0),(-30,24,0)],[(0,1,2,3)],FL,False)
def extrude(name,pts,z0,z1,mt,bev=.012,axis='z'): # outline in the ground plan, or in the front view (axis y: z0, z1 are depths)
    n=len(pts); P=(lambda x,y,z:(x,y,z)) if axis=='z' else (lambda x,y,z:(x,z,y)); vs=[P(x,y,z0) for x,y in pts]+[P(x,y,z1) for x,y in pts]; fs=[tuple(range(n)),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    o=mesh(name,vs,fs,mt); import bmesh; bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free(); return hard(o,0,bev,2,30)
def lancet(w,h,n=14,k=1.15): # a pointed arch, from bottom left round to bottom right
    r=w*k; s=h-math.sqrt(r*r-(r-w/2)**2); a1=math.acos((r-w/2)/r); L=[(-w/2,0)]+[(-w/2+r-r*cos(a1*i/n),s+r*sin(a1*i/n)) for i in range(n+1)]; return L+[(-x,z) for x,z in reversed(L[:-1])]
def pipe(name,pts,r,mt,closed=False):
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=3; c.materials.append(mt); s=c.splines.new('POLY'); s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts): p.co=(*q,1)
    s.use_cyclic_u=closed; return link(D.new(name,c))
def glow(name,img,power,tint=(1,1,1),gamma=1.0):
    m=bpy.data.materials.new(name); m.use_nodes=True; N=m.node_tree; N.nodes.clear(); o=N.nodes.new('ShaderNodeOutputMaterial'); e=N.nodes.new('ShaderNodeEmission'); t=N.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(ART+img,check_existing=True); t.extension='CLIP'; gm=N.nodes.new('ShaderNodeGamma'); gm.inputs[1].default_value=gamma; mx=N.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; mx.inputs[7].default_value=(*tint,1); N.links.new(t.outputs[0],gm.inputs[0]); N.links.new(gm.outputs[0],mx.inputs[6]); N.links.new(mx.outputs[2],e.inputs[0]); e.inputs[1].default_value=power; N.links.new(e.outputs[0],o.inputs[0]); m.cycles.emission_sampling='FRONT_BACK' if hasattr(m,'cycles') else 'AUTO'; return m
def pane(name,cx,y,z,w,h,mt,group,flat=False):
    vs=[(cx-w/2,y,z),(cx+w/2,y,z),(cx+w/2,y,z+h),(cx-w/2,y,z+h)] if not flat else [(cx-w/2,y-h/2,z),(cx+w/2,y-h/2,z),(cx+w/2,y+h/2,z),(cx-w/2,y+h/2,z)]
    o=mesh(name,vs,[(0,1,2,3)],mt,False); uv=o.data.uv_layers.new(); 
    for i,c in enumerate(((0,0),(1,0),(1,1),(0,1))): uv.data[i].uv=c
    o.lightgroup=group; return o
for n in ('winL','winR','rune','lamp'): vl.lightgroups.add(name=n)
# ---- steps
for i in range(NS):
    e=.33*(NS-1-i); w=1.72+e; f=-.95-e; c=.62+e*.25; b=3.4; extrude(f'step{i}',[(-w,b),(-w,f+c),(-w+c,f),(w-c,f),(w,f+c),(w,b)],0 if i==0 else STEP*i-.02,STEP*(i+1),DAIS,.014)
    z=STEP*(i+1)-.030; pipe(f'nose{i}',[(-w-.002,b,z),(-w-.002,f+c,z),(-w+c,f-.002,z),(w-c,f-.002,z),(w+.002,f+c,z),(w+.002,b,z)],.0055,BR)
# ---- throne
BEFORE=set(D)
def tb(n,c,s,m=THR,**k): return box(n,(c[0],c[1],c[2]+HD),s,m,**k)
tb('seat',(0,.10,.263),(1.24,.66,.526),bev=.012); tb('base',(0,.12,.05),(1.78,.98,.10),bev=.014)
for x in (-1,1):
    tb(f'arm{x}',(x*.72,.06,.46),(.17,.80,.80),bev=.014); tb(f'armtop{x}',(x*.635,.03,.885),(.39,.92,.060),BR,bev=.014); tb(f'armfront{x}',(x*.72,-.375,.45),(.20,.09,.82),bev=.012)
    pipe(f'armline{x}',[(x*.72+a*.055,-.424,HD+max(z,.004)) for a,z in lancet(1.0,.62)],.006,BR); ball(f'knob{x}',(x*.72,-.40,HD+.965),.062,BR,1,1,.95,None,28)
    tb(f'post{x}',(x*.72,.52,1.18),(.16,.18,2.36),bev=.014); vs=[(x*.72+a*.095,.52+b*.105,HD+2.36) for a,b in ((-1,-1),(1,-1),(1,1),(-1,1))]+[(x*.72,.52,HD+2.98)]; hard(mesh(f'spire{x}',vs,[(0,1,4),(1,2,4),(2,3,4),(3,0,4),(3,2,1,0)],THR,False),0,.006); tb(f'postcap{x}',(x*.72,.52,2.36),(.225,.24,.05),BR,bev=.01); ball(f'tip{x}',(x*.72,.52,HD+2.99),.026,BR)
    pipe(f'postline{x}',[(x*.72,.425,HD+.95),(x*.72,.425,HD+2.28)],.006,BR)
A=lancet(1.30,2.78); extrude('back',[(x,z+HD) for x,z in A],.46,.60,THR,.016,'y')
pipe('backrim',[(x*.955,.455,HD+z*.985+.02) for x,z in A[1:-1]],.020,BR); I=lancet(.80,1.72); pipe('halorim',[(x,.452,HD+.72+z) for x,z in I],.014,BR,True)
gem=mat('gem',(.02,.35,.12),0,.08,emit=(.15,1,.42),power=3); o=ball('gem',(0,.44,HD+2.58),.050,gem,.8,.5,1.25,None,8); o.lightgroup='rune'
hl=mesh('halo',[(x,.4555,HD+.72+z) for x,z in I],[tuple(range(len(I)))],glow('haloG','glassC.png',.85,(.22,1,.36),1.3),False); uv=hl.data.uv_layers.new(); hl.lightgroup='rune'
for i,l in enumerate(hl.data.loops): x,z=I[l.vertex_index]; uv.data[i].uv=(x/.80+.5,z/1.72)
FRONT=set(D)-BEFORE|set(DOOM)|{SHEET}
# ---- windows far behind
WY=15; Wz=.55
def window(n,cx,w,h,img,power,g):
    pane('w'+n,cx,WY,Wz,w,h,glow('g'+n,img,power,(1,1,.92),1.15),g); pipe('wf'+n,[(cx+x*1.05,WY-.08,Wz+z*1.012) for x,z in lancet(w,h,14,1.02)],.085,WALL); pipe('wg'+n,[(cx+x*1.14,WY-.16,Wz+z*1.03) for x,z in lancet(w,h,14,1.02)],.045,COL)
window('L1',-2.42,2.15,5.75,'glassA.png',7,'winL'); window('R1',2.42,2.15,5.75,'glassB.png',7,'winR'); window('L2',-5.45,1.75,5.0,'glassC.png',2.6,'winL'); window('R2',5.45,1.75,5.0,'glassC.png',2.6,'winR'); window('L3',-8.3,1.5,4.6,'glassC.png',1.1,'winL'); window('L4',-11.0,1.5,4.6,'glassA.png',.7,'winL')
box('backwall',(-5,WY+.35,6),(40,.4,14),WALL,bev=0); extrude('pillar',[(-.62,0),(-.52,6.2),(0,7.6),(.52,6.2),(.62,0)],WY-1.6,WY-.7,COL,.05,'y'); pipe('goldline',[(0,WY-1.64,0),(0,WY-1.64,7.1)],.030,BR)
# ---- pillars: a core with slim shafts, a base and a ring
def column(n,x,y,r,h=11):
    P=[(x+cos(a)*r*(1+.10*cos(8*a)),y+sin(a)*r*(1+.10*cos(8*a))) for a in [2*pi*i/64 for i in range(64)]]; extrude('c'+n,P,0,h,COL,0)
    for i in range(8): a=2*pi*(i+.5)/8; pipe(f'cs{n}{i}',[(x+cos(a)*r*1.10,y+sin(a)*r*1.10,0),(x+cos(a)*r*1.10,y+sin(a)*r*1.10,h)],r*.13,COL)
    for z,k,t in ((0,1.55,.30),(.30,1.38,.12),(5.4,1.30,.12)): extrude(f'cb{n}{z}',[(x+cos(2*pi*i/16)*r*k,y+sin(2*pi*i/16)*r*k) for i in range(16)],z,z+t,COL,.03)
column('a',-3.75,5.5,.40); column('b',3.75,5.5,.40); column('c',-6.6,10,.42); column('d',-5.7,1.0,.50); column('e',-9.6,10,.42); column('f',4.6,-1.5,.5)
for n,x in (('L',-1),('R',1)): pane('strip'+n,x*3.36,4.93,.9,.26,4.7,glow('gs'+n,'strip.png',2.4,(1,1,1),1.1),'win'+n)
for x0,x1,y in ((-3.75,3.75,5.5),(-9.6,-3.75,7),(-5.7,4.6,1.0)): m=(x0+x1)/2; w=abs(x1-x0); pipe(f'rib{x0}',[(m+x,y,4.9+z) for x,z in lancet(w,w*.72,20,.78)],.16,COL)
# ---- lamps on the top step
BEFORE=set(D)
lm=bpy.data.materials.new('lampglow'); lm.use_nodes=True; N=lm.node_tree; N.nodes.clear(); o=N.nodes.new('ShaderNodeOutputMaterial'); e=N.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(1,.66,.32,1); e.inputs[1].default_value=2.6; N.links.new(e.outputs[0],o.inputs[0])
for x in (-1,1):
    cx,cy=x*1.40,-.42; pipe(f'pole{x}',[(cx,cy,HD),(cx,cy,HD+1.12)],.022,BR); extrude(f'foot{x}',[(cx+cos(2*pi*i/8)*.13,cy+sin(2*pi*i/8)*.13) for i in range(8)],HD,HD+.05,THR,.01)
    vs=[];fs=[];rows=[(.02,0),(.075,.012),(.13,.045),(.165,.095),(.158,.098),(.12,.055),(.03,.03)]
    for r,z in rows: vs+=[(cx+cos(2*pi*i/28)*r,cy+sin(2*pi*i/28)*r,HD+1.12+z) for i in range(28)]
    for j in range(len(rows)-1): fs+=[(j*28+i,j*28+(i+1)%28,(j+1)*28+(i+1)%28,(j+1)*28+i) for i in range(28)]
    q=mesh(f'bowl{x}',vs,fs,lm); q.lightgroup='lamp'; pipe(f'bowlrim{x}',[(cx+cos(2*pi*i/28)*.166,cy+sin(2*pi*i/28)*.166,HD+1.216) for i in range(28)],.010,BR,True)
    for j in range(8): a=2*pi*j/8+.2; pipe(f'rib{x}{j}',[(cx+cos(a)*(q0+.004),cy+sin(a)*(q0+.004),HD+1.12+z) for q0,z in rows[:4]],.006,BR)
    l=bpy.data.lights.new(f'lampl{x}','POINT'); l.energy=34; l.color=(1,.60,.28); l.shadow_soft_size=.09; o=link(D.new(f'lampl{x}',l)); o.location=(cx,cy,HD+1.42); o.lightgroup='lamp'
FRONT|=set(D)-BEFORE
# ---- a gold chain between the clasps of his cloak, and soft folds in the tunic
bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); K=17; CH=[]
mid=lambda o:o.matrix_world@(sum((v.co for v in o.data.vertices),V())/len(o.data.vertices)); c0,c1=mid(D['claspR']),mid(D['claspL'])
for i in range(K+1):
    q=c0.lerp(c1,(i+.6)/(K+1.2)); q.z-=.012+.070*(1-(2*i/K-1)**2); hit,loc,*_=sc.ray_cast(dg,V((q.x,-1.2,q.z)),V((0,1,0))); CH.append(V((q.x,(loc.y if hit else q.y)-.009,q.z)))
for i in range(K):
    a,b=CH[i],CH[i+1]; m=(a+b)/2; d=(b-a).normalized(); s=V((0,-1,0)).cross(d).normalized() if i%2 else V((0,-1,0)); h=(b-a).length*.80; o=pipe(f'link{i}',[m+d*(cos(q)*h)+s*(sin(q)*.0066) for q in [2*pi*j/14 for j in range(14)]],.0030,X['steel'],True); FRONT.add(o); DOOM.append(o)
m=X['tunic']; N=m.node_tree; old=[n for n in N.nodes if n.type=='BUMP'][0]; g=N.nodes.new('ShaderNodeNewGeometry'); mp=N.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(9,9,2.2); mp.inputs['Rotation'].default_value=(0,.25,0); ns=N.nodes.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=1.4; ns.inputs['Detail'].default_value=3; ns.inputs['Distortion'].default_value=.6; bp=N.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.8; bp.inputs['Distance'].default_value=.045
N.links.new(g.outputs['Position'],mp.inputs[0]); N.links.new(mp.outputs[0],ns.inputs['Vector']); N.links.new(ns.outputs['Fac'],bp.inputs['Height']); N.links.new(bp.outputs[0],old.inputs['Normal'])
# ---- the circle on the floor
pane('runes',0,-4.05,.004,4.3,4.3,None,'rune',True); rm=glow('gr','runes.png',5.5,(.055,1,.20),1.6); N=rm.node_tree; mixs=N.nodes.new('ShaderNodeMixShader'); tr=N.nodes.new('ShaderNodeBsdfTransparent'); out=[n for n in N.nodes if n.type=='OUTPUT_MATERIAL'][0]; em=[n for n in N.nodes if n.type=='EMISSION'][0]; im=[n for n in N.nodes if n.type=='TEX_IMAGE'][0]; bw=N.nodes.new('ShaderNodeRGBToBW'); N.links.new(im.outputs[0],bw.inputs[0]); N.links.new(bw.outputs[0],mixs.inputs[0]); N.links.new(tr.outputs[0],mixs.inputs[1]); N.links.new(em.outputs[0],mixs.inputs[2]); N.links.new(mixs.outputs[0],out.inputs[0]); D['runes'].data.materials.clear(); D['runes'].data.materials.append(rm)
# ---- light that shapes him
def area(n,loc,to,size,e,col,g,spread=180):
    l=bpy.data.lights.new(n,'AREA'); l.size=size; l.energy=e; l.color=col; l.spread=rad(spread); o=link(D.new(n,l)); o.location=loc; o.rotation_euler=(V(to)-V(loc)).to_track_quat('-Z','Y').to_euler(); o.lightgroup=g; o.visible_camera=False; o.visible_glossy=True; return o
C=(0,-.25,HD+.95)
KC=bpy.data.collections.new('him')
for o in DOOM+[SHEET]: KC.objects.link(o)
def his(o): o.light_linking.receiver_collection=KC; return o
for x,s in ((-1,'L'),(1,'R')):
    his(area('rim'+s,(x*1.9,1.5,HD+2.6),C,.7,150,(.86,1,.50),'win'+s)); his(area('top'+s,(x*.9,1.2,HD+3.4),(0,-.3,HD+1.2),.6,60,(.86,1,.55),'win'+s)); his(area('side'+s,(x*3.6,-1.2,HD+2.2),C,1.0,34,(.62,1,.60),'win'+s))
    his(area('warm'+s,(x*1.55,-1.3,HD+1.35),(0,-.4,HD+.75),.35,10,(1,.76,.52),'lamp'))
his(area('under',(0,-3.0,.22),(0,-.3,HD+.7),1.6,44,(.10,1,.30),'rune')); area('underS',(0,-3.2,.10),(0,-.6,HD+.2),2.2,14,(.10,1,.30),'rune'); his(area('fill',(-1.6,-6,3.2),C,2.0,46,(.84,.95,.90),'lamp'))
for o in D:
    if o.type=='LIGHT' and not o.lightgroup: o.lightgroup='lamp'
for o in DOOM:
    if o.name.startswith('eye'): o.lightgroup='rune'
for m in {o.active_material for o in DOOM if o.name.startswith('eye')}:
    for n in m.node_tree.nodes:
        if n.type=='EMISSION': n.inputs['Strength'].default_value=2.0
        if n.type=='BSDF_PRINCIPLED': n.inputs['Emission Strength'].default_value=2.0
area('left',(-9.5,2.5,5.5),(-5.5,7,1.5),2.5,90,(.62,1,.62),'winL'); area('far',(-1.5,9.5,7),(-4.5,5.5,2),2.0,40,(.80,1,.62),'winL')
sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True; sc.world.node_tree.nodes['Background'].inputs[1].default_value=0
# ---- camera: he stands right of the middle, straight lines stay straight
c=cam.camera((0,CAMY,CAMZ),(0,0,CAMZ),F/1440*36,'eye'); c.data.sensor_width=36; c.data.shift_x=-(1060-720)/1440; c.data.shift_y=-(380-HOR)/1440; c.data.clip_end=80
sc.render.resolution_x=WID; sc.render.resolution_y=round(WID*760/1440); sc.cycles.max_bounces=6; sc.cycles.diffuse_bounces=3; sc.cycles.glossy_bounces=4; sc.cycles.transparent_max_bounces=12; sc.cycles.sample_clamp_indirect=4; sc.cycles.caustics_reflective=False; sc.cycles.use_adaptive_sampling=True; sc.cycles.adaptive_threshold=.02; sc.cycles.use_denoising=False
if '-save' in sys.argv: bpy.ops.wm.save_as_mainfile(filepath=S+'/blender/hall.blend')
# ---- passes through the denoiser, each to its own file
vl.use_pass_z=True; vl.use_pass_object_index=True
for o in DOOM: o.pass_index=1
vl.cycles.denoising_store_passes=True; sc.use_nodes=True; T=sc.node_tree; T.nodes.clear(); R=T.nodes.new('CompositorNodeRLayers'); TMP=S+f'/blender/out/{NAME}-'; G=['winL','winR','rune','lamp']
f=T.nodes.new('CompositorNodeOutputFile'); f.base_path=S+'/blender/out/'; f.format.file_format='OPEN_EXR'; f.format.color_depth='32'; f.format.exr_codec='ZIP'; f.file_slots.clear()
for g in G: d=T.nodes.new('CompositorNodeDenoise'); d.use_hdr=True; T.links.new(R.outputs['Combined_'+g],d.inputs[0]); T.links.new(R.outputs['Denoising Normal'],d.inputs[1]); T.links.new(R.outputs['Denoising Albedo'],d.inputs[2]); f.file_slots.new(f'{NAME}-{g}-'); T.links.new(d.outputs[0],f.inputs[f'{NAME}-{g}-'])
f.file_slots.new(f'{NAME}-z-'); T.links.new(R.outputs['Depth'],f.inputs[f'{NAME}-z-']); f.file_slots.new(f'{NAME}-who-'); T.links.new(R.outputs['IndexOB'],f.inputs[f'{NAME}-who-'])
from bpy_extras.object_utils import world_to_camera_view as wv
bpy.context.view_layer.update()
def px(p): q=wv(sc,c,V(p)); return (round(q.x*1440,1),round((1-q.y)*760,1),round(q.z,2))
for n in ('eyeL','eyeR'): o=D[n]; p=o.matrix_world@(sum((v.co for v in o.data.vertices),V())/len(o.data.vertices)); print('AT',n,px(p))
print('AT circle',px((0,-4.05,0)),px((2.15,-4.05,0)),px((0,-1.9,0)),'win',px((-2.42,WY,3.4)),px((2.42,WY,3.4)),'lamps',px((-1.4,-.42,HD+1.2)),px((1.4,-.42,HD+1.2)))
def grab(p):
    i=bpy.data.images.load(p); i.colorspace_settings.name='Non-Color'; a=np.empty(len(i.pixels),np.float32); i.pixels.foreach_get(a); w,h=i.size; bpy.data.images.remove(i); return a.reshape(h,w,4)[::-1]
f.file_slots.new(f'{NAME}-a-'); T.links.new(R.outputs['Alpha'],f.inputs[f'{NAME}-a-'])
import time; ALL={}; BOX=(804,4,512,480)
for part in ('b','f'): # b: the hall without the throne, but with its shadows and reflections. f: throne, lamps and him, cut out
    sc.render.film_transparent=part=='f'
    for o in D: o.visible_camera=(o in FRONT)==(part=='f') and o.type!='LIGHT'
    w=WID if part=='b' else round(WID*FK); sc.render.resolution_x=w; sc.render.resolution_y=round(w*760/1440)
    sc.render.use_border=sc.render.use_crop_to_border=part=='f'; x,y,bw,bh=BOX; sc.render.border_min_x=x/1440; sc.render.border_max_x=(x+bw)/1440; sc.render.border_min_y=1-(y+bh)/760; sc.render.border_max_y=1-y/760
    t0=time.time(); bpy.ops.render.render(); print('render',part,round(time.time()-t0,1),'s')
    for g in G: ALL[part+'_'+g]=grab(TMP+g+'-0001.exr')[...,:3]
    ALL[part+'_z']=grab(TMP+'z-0001.exr')[...,0]
    if part=='f': ALL['who']=grab(TMP+'who-0001.exr')[...,0]; ALL['alpha']=grab(TMP+'a-0001.exr')[...,0]
np.savez_compressed(TMP+'all.npz',**ALL); print({k:v.shape for k,v in ALL.items()})
for g in G+['z','who','a']: os.remove(TMP+g+'-0001.exr')
