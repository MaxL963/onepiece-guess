# The throne hall round Doom. args: width samples name S. Every light group becomes its own picture (name-group.npy), plus depth and his outline
import bpy,sys,math,os
S=sys.argv[-1]; NAME=sys.argv[-2]; SAMP=int(sys.argv[-3]); WID=int(sys.argv[-4]); sys.path.insert(0,S+'/blender')
from kit import *; import cam, json, numpy as np; from cam import W,H,X0,OFF,BOX,F,CX,HOR,CAMY,CAMZ,at
EMP=NAME.startswith('emperor'); bpy.ops.wm.open_mainfile(filepath=S+f"/blender/{'emperor' if EMP else 'doom'}.blend"); X=stuff(); D=bpy.data.objects; sc=cam.gpu(SAMP); vl=bpy.context.view_layer; ART=S+'/art/out/'
for n in ('rig','body'): D.remove(D[n])
STEP=.20; NS=7; HD=STEP*NS; FK=2.4*W/1920 # seven steps; the throne is drawn finer than the hall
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
DAIS=stone('dais',(.060,.043,.028),.34,1.9,.4); WALL=stone('wall',(.034,.046,.044),.62,.7,.6); THR=stone('throne',(.052,.041,.025),.42,2.2,.22); COL=stone('col',(.050,.058,.052),.42,.9,.35); DRAPE=stone('hang',(.016,.0135,.009),.85,1.2,.3); BR=mat('bronze',(.42,.24,.075),1,.34,worn=.5); GOLD=mat('trim',(.80,.46,.13),1,.30,emit=(1,.52,.14),power=.55)
# floor: black polished slabs
FL=bpy.data.materials.new('floor'); FL.use_nodes=True; N=FL.node_tree; b=N.nodes['Principled BSDF']; g=N.nodes.new('ShaderNodeNewGeometry'); br=N.nodes.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value=1; br.inputs['Brick Width'].default_value=9; br.inputs['Row Height'].default_value=9; br.inputs['Mortar Size'].default_value=.0; br.inputs['Color1'].default_value=(.006,.009,.007,1); br.inputs['Color2'].default_value=(.012,.014,.011,1); br.inputs['Mortar'].default_value=(.002,.002,.002,1); N.links.new(g.outputs['Position'],br.inputs['Vector']); N.links.new(br.outputs['Color'],b.inputs['Base Color'])
n=N.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1.3; n.inputs['Detail'].default_value=9; N.links.new(g.outputs['Position'],n.inputs['Vector']); mr=N.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.35; mr.inputs[2].default_value=.7; mr.inputs[3].default_value=.05; mr.inputs[4].default_value=.22; N.links.new(n.outputs['Fac'],mr.inputs[0]); N.links.new(mr.outputs[0],b.inputs['Roughness']); bp=N.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.35; bp.inputs['Distance'].default_value=.012; b.inputs['Specular Tint'].default_value=(1,.86,.50,1); md=N.nodes.new('ShaderNodeMath'); md.operation='SUBTRACT'; N.links.new(n.outputs['Fac'],md.inputs[0]); N.links.new(br.outputs['Fac'],md.inputs[1]); N.links.new(md.outputs[0],bp.inputs['Height']); N.links.new(bp.outputs[0],b.inputs['Normal'])
mesh('floor',[(-20,-14,0),(14,-14,0),(14,8,0),(-20,8,0)],[(0,1,2,3)],FL,False)
def extrude(name,pts,z0,z1,mt,bev=.012,axis='z'): # outline in the ground plan, or in the front view (axis y: z0, z1 are depths)
    n=len(pts); P=(lambda x,y,z:(x,y,z)) if axis=='z' else (lambda x,y,z:(x,z,y)); vs=[P(x,y,z0) for x,y in pts]+[P(x,y,z1) for x,y in pts]; fs=[tuple(range(n)),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    o=mesh(name,vs,fs,mt); import bmesh; bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free(); return hard(o,0,bev,2,30)
def pipe(name,pts,r,mt,closed=False):
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=3; c.materials.append(mt); s=c.splines.new('POLY'); s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts): p.co=(*q,1)
    s.use_cyclic_u=closed; return link(D.new(name,c))
def glow(name,img,power,tint=(1,1,1),gamma=1.0):
    m=bpy.data.materials.new(name); m.use_nodes=True; N=m.node_tree; N.nodes.clear(); o=N.nodes.new('ShaderNodeOutputMaterial'); e=N.nodes.new('ShaderNodeEmission'); t=N.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(ART+img,check_existing=True); t.extension='CLIP'; gm=N.nodes.new('ShaderNodeGamma'); gm.inputs[1].default_value=gamma; mx=N.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; mx.inputs[7].default_value=(*tint,1); N.links.new(t.outputs[0],gm.inputs[0]); N.links.new(gm.outputs[0],mx.inputs[6]); N.links.new(mx.outputs[2],e.inputs[0]); e.inputs[1].default_value=power; N.links.new(e.outputs[0],o.inputs[0]); m.cycles.emission_sampling='FRONT_BACK' if hasattr(m,'cycles') else 'AUTO'; return m
for n in ('winL','winR','rune','lamp'): vl.lightgroups.add(name=n)
def shape(name,pts,z,mt,group,box): # glass in any outline: pts on the reference, z from the camera, box: what part of the reference its picture covers
    vs=[at(x,y,z) for x,y in pts]; o=mesh(name,vs,[tuple(range(len(pts)))],mt,False); uv=o.data.uv_layers.new(); o.lightgroup=group
    for i,l in enumerate(o.data.loops): x,y=pts[l.vertex_index]; uv.data[i].uv=((x-box[0])/(box[2]-box[0]),1-(y-box[1])/(box[3]-box[1]))
    return o
def slab(name,pts,z,thick,mt,bev=.012): return extrude(name,[(p.x,p.z) for p in (at(x,y,z) for x,y in pts)],CAMY+z,CAMY+z+thick,mt,bev,'y')
def line(name,pts,z,r,mt,closed=False): return pipe(name,[at(x,y,z) for x,y in pts],r,mt,closed)
other=lambda pts:[(2*CX-x,y) for x,y in pts] # the same on the other side
# ---- seven steps: the top one a plain block, the others wider and wider, with slanting corners. A line of light at the foot of each
EDGE=10.9; TREAD=.27; amber=bpy.data.materials.new('amber'); amber.use_nodes=True; q=amber.node_tree.nodes['Principled BSDF']; q.inputs['Base Color'].default_value=(.3,.12,.03,1); q.inputs['Emission Color'].default_value=(1,.50,.17,1); q.inputs['Emission Strength'].default_value=1.5
for i in range(NS):
    top=HD-STEP*i; f=CAMY+EDGE-TREAD*i; w=.86+.224*i; b=5.2; far=2.0+.70*i
    P=[(-2.0,b),(-2.0,f),(2.0,f),(2.0,b)] if i==0 else [(-far,b),(-far,f+(far-w)*.40),(-w,f),(w,f),(far,f+(far-w)*.40),(far,b)]
    extrude(f'step{i}',P,0 if i==NS-1 else top-STEP-.02,top,DAIS,.012)
    o=box(f'led{i}',(0,f-.008,top-STEP+.012),(2*w,.012,.0050),amber,bev=0); o.lightgroup='lamp'
# ---- gold in the floor
J=json.load(open(S+'/art/floor.json')); GF=mat('inlay',(.30,.205,.080),.7,.36,worn=.5,scale=7,bump=.7,bscale=24,dist=.006,emit=(.55,.45,.10),power=.005); RIM=mat('rimgold',(.70,.55,.18),1,.3,emit=(.80,.86,.18),power=.16)
def inlay(n,p,q,w,m,z): d=(V(q)-V(p)).normalized(); s=V((-d.y,d.x,0))*w/2; mesh(n,[V(p)-s+V((0,0,z)),V(q)-s+V((0,0,z)),V(q)+s+V((0,0,z)),V(p)+s+V((0,0,z))],[(0,1,2,3)],m,False)
for i,(z,s) in enumerate(J['diagonals']):
    for x in (-1,1):
        e=(J['far']-z)/s; a,b=(-9,min(6,e)) if x>0 else (max(-9,-e),6); a=(a,CAMY+z+a*s*x,0); b=(b,CAMY+z+b*s*x,0); # up to the slabs before the steps
        inlay(f'gold{i}{x}',a,b,.062,GF,.002+.0004*i+.0002*x); d=(V(b)-V(a)).normalized(); e=V((-d.y,d.x,0))*.036
        for k in (-1,1): inlay(f'rim{i}{x}{k}',V(a)+e*k,V(b)+e*k,.006,RIM,.007+.0004*i+.0002*x)
SLB=stone('slabs',(.046,.037,.028),.32,2.6,.5)
for i,P in enumerate((((60,1041),(318,1044),(214,1064),(120,1062)),((426,1047),(552,1037),(690,1037),(640,1065),(480,1066)),((130,1077),(296,1074),(268,1095),(160,1096)),((302,1080),(450,1072),(498,1095),(352,1100)),((96,1024),(352,1024),(330,1034),(110,1035)),((380,1024),(640,1024),(610,1033),(402,1034)),((-170,1045),(30,1040),(70,1064),(-120,1070)),((700,1044),(860,1040),(1100,1040),(1100,1068),(668,1066)),((-420,1042),(-210,1045),(-160,1068),(-460,1072)))):
    mesh(f'slab{i}',[at(x,y,F*CAMZ/(y-HOR))+V((0,0,.012)) for x,y in P],[tuple(range(len(P)))],SLB,False)
for i,z in enumerate(J['across']): inlay(f'cross{i}',(-9,CAMY+z,0),(6,CAMY+z,0),.020,GF,.001)
for o in D:
    if o.name.startswith(('gold','rim','cross')): o.lightgroup='rune'
# ---- two tall windows, each half of an arch, and the mouldings round them
BACK=set(D); ZW=17.0
LW=[(273,818),(273,6),(258,10),(245,17),(220,36),(195,64),(177,99),(166,149),(161,210),(160,400),(160,818)]; RW=[(463,818),(463,6),(478,10),(491,17),(516,36),(541,64),(559,99),(570,149),(575,210),(577,400),(578,818)]
def smoothed(P,n=7): # a soft line through the points
    out=[]
    for i in range(len(P)-1):
        p0,p1,p2,p3=[V((*P[max(0,min(len(P)-1,k))],0)) for k in (i-1,i,i+1,i+2)]
        for t in [j/n for j in range(n)]: q=.5*(2*p1+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t**3); out.append((q.x,q.y))
    return out+[P[-1]]
def outward(P,d,s): # the outline moved out by d points; s: which side is out
    out=[]
    for i,(x,y) in enumerate(P):
        a,b=P[max(0,i-1)],P[min(len(P)-1,i+1)]; t=V((b[0]-a[0],b[1]-a[1])).normalized(); out.append((x-s*t.y*d,y+s*t.x*d))
    return out
for n,P,s,x0 in (('L',LW,1,156),('R',RW,-1,460)):
    A=smoothed(P[1:]); shape('glass'+n,[P[0]]+A,ZW,glow('g'+n,'win'+n+'.png',1.15,(1,1,1),1.0),'win'+n,(x0,0,x0+120,820)); B=[(P[1][0],-14)]+A[4:]
    for k,(d,z,r,m) in enumerate(((1,16.9,.045,BR),(6,16.7,.055,COL),(11,16.45,.040,COL),(17,16.2,.075,COL),(25,15.9,.040,BR),(32,15.7,.080,COL))): line(f'arch{n}{k}',outward(B,d,s),z,r,m)
# ---- the walls: slender shafts from floor to vault, nearer and nearer to the sides, slits of old gold between them
def depth(x): d=abs(x-CX); return 17.4 if d<205 else lerp(17.0,11.2,clamp((d-205)/235)) if d<440 else lerp(11.2,9.6,clamp((d-440)/800))
XS=[-900,-700,-500,-300,-150,-68,-20,40,100,150,166]; PW=[at(x,0,depth(x)+.35) for x in XS]; PW+=[at(2*CX-x,0,depth(x)+.35) for x in reversed(XS)]
mesh('wall',[(p.x,p.y,h) for h in (0,17) for p in PW],[(i,i+1,len(PW)+i+1,len(PW)+i) for i in range(len(PW)-1)],WALL,False)
R=random.Random(11); GLS=glow('gslit','slit.png',.36,(1,1,.75),1.0); GLD=glow('gslit2','slit.png',.22,(1,1,.7),1.0)
SLITS=[(113,7,120,862,GLS),(22,5,-10,862,GLS),(-86,6,60,880,GLD),(-205,6,60,900,GLD),(-330,7,60,900,GLD),(-470,7,60,900,GLD),(-640,8,60,900,GLD)]
for side in (0,1):
    M_=other if side else (lambda p:p); g='win'+'LR'[side]
    for i,(x,w,y0,y1,m) in enumerate(SLITS):
        z=depth(x)-.02; lean=0 if i!=1 else 11; P=M_([(x+lean-w*.5,y0),(x+lean+w*.5,y0),(x-lean+w*.6,y1),(x-lean-w*.6,y1)]); a=(0,0,14,860); o=shape(f'slit{side}{i}',P,z,m,g,(0,0,1,1)); 
        for l,uv in zip(o.data.loops,o.data.uv_layers[0].data): uv.uv=(((0,1),(1,1),(1,0),(0,0))[l.vertex_index]); 
        for k in (-1,1): line(f'sl{side}{i}{k}',M_([(x+lean+k*(w*.5+1.2),-60),(x-lean+k*(w*.6+1.2),930)]),z-.12,.022,BR)
    x=152
    while x>-880:
        gap=R.choice((5,6,8,9,12)); x-=gap; r=R.choice((.035,.05,.05,.08,.13)) if abs(x-113)>9 and abs(x-22)>17 and min(abs(x-q[0]) for q in SLITS[2:])>9 else 0
        if not r: continue
        z=depth(x)-R.uniform(.05,.45); p=at(2*CX-x if side else x,0,z); pipe(f'rib{side}{x}',[(p.x,p.y,0),(p.x,p.y,17)],r,BR if r<.04 else COL)
    for i,(x,r,z) in enumerate(((135,.17,15.6),(66,.26,13.9),(-52,.34,11.0),(-150,.30,10.6),(-268,.36,10.3),(-400,.34,10.1),(-560,.36,9.9),(-730,.36,9.7))): p=at(2*CX-x if side else x,0,z); pipe(f'shaft{side}{i}',[(p.x,p.y,0),(p.x,p.y,17)],r,COL)
# ---- between the windows: a dark pier with shafts, cloth that hangs from the vault and spreads over the throne, the strip of gold
slab('pier',[(268,-60),(476,-60),(476,850),(268,850)],16.6,.5,WALL,0)
for x,r in ((274,.075),(281,.045),(289,.09),(300,.05),(310,.11),(322,.06)):
    for s in (0,1): p=at(2*CX-x if s else x,0,16.3); pipe(f'ps{s}{x}',[(p.x,p.y,0),(p.x,p.y,17)],r,COL if r>.05 else BR)
WD=[(-60,44),(60,47),(150,53),(230,62),(300,73),(370,87),(440,98),(520,105),(612,109)]; NU,NV=220,44; vs=[]
for j in range(NV):
    y=lerp(-60,612,j/(NV-1)); k=next(i for i in range(len(WD)-1) if y<=WD[i+1][0]+.01); w=lerp(WD[k][1],WD[k+1][1],clamp((y-WD[k][0])/(WD[k+1][0]-WD[k][0])))
    for i in range(NU): u=i/(NU-1)*2-1; vs.append(at(CX+w*u,y,15.6-1.15*math.sqrt(max(0,1-u*u*.96))+.055*sin(u*24+sin(u*7)*2)*(.35+.65*abs(u))+.03*sin(u*61)))
o=mesh('hanging',vs,[(j*NU+i,j*NU+i+1,(j+1)*NU+i+1,(j+1)*NU+i) for j in range(NV-1) for i in range(NU-1)],DRAPE)
for u,r in ((-.52,.007),(-.43,.006),(-.36,.007),(-.30,.005),(.60,.005)): line(f'thread{u}',[(CX+lerp(.62*WD[k][1],WD[k][1],.25)*u*1.15,WD[k][0]) for k in range(len(WD))],14.28,r,GOLD)
PLATE=[(346,-60),(338,200),(326,380),(312,540),(302,588),(318,680),(318,850),(426,850),(426,680),(442,588),(432,540),(418,380),(406,200),(398,-60)]; slab('plate',PLATE,14.05,.25,THR,.03)
for s in (0,1):
    M_=other if s else (lambda p:p); slab(f'wing{s}',M_([(264,585),(300,585),(320,674),(320,850),(300,850),(306,674)]),13.9,.5,THR,.02); slab(f'side{s}',M_([(268,592),(306,674),(300,850),(262,850)]),14.6,.3,WALL,.02)
    line(f'pl{s}',M_([(340,-60),(331,300),(319,540),(309,590),(324,676)]),14.02,.008,BR); line(f'pm{s}',M_([(352,-60),(352,606)]),14.02,.010,BR); line(f'pn{s}',M_([(357.5,-60),(357.5,606)]),13.95,.016,THR)
shape('strip',[(360,-1),(382,-1),(382,607),(360,607)],13.98,glow('gstrip','strip.png',1.15,(1,1,1),1.0),'lamp',(360,0,382,607)).name='strip'
# ---- throne
BEFORE=set(D)
def tb(n,c,s,m=THR,**k): return box(n,(c[0],c[1],c[2]+HD),s,m,**k)
tb('seat',(0,.10,.263),(1.24,.66,.526),bev=.012); tb('base',(0,.15,.05),(1.5,.9,.10),bev=.014)
slab('head',[(344,608),(393.5,608),(393.5,720),(344,720)],12.75,.12,mat('headm',(.050,.030,.016),1,.42,worn=.5),.006)
for s in (0,1):
    M_=other if s else (lambda p:p); q=3.2 if s else 0
    slab(f'low{s}',M_([(297,672),(338,672),(338,823.4),(271,823.4)]),12.62,.55,THR,.016); line(f'lowl{s}',M_([(334,681),(313,681),(309,752),(334,752)]),12.60,.008,BR); line(f'lowr{s}',M_([(297,672),(271,823)]),12.60,.012,THR)
    slab(f'ledge{s}',M_([(290,754),(340,754),(340,764),(292,764)]),12.35,.34,THR,.01)
    a,b=at(*M_([(214,761)])[0],11.7),at(*M_([(325,787)])[0],12.15); d=(b-a).normalized(); m=M((d,V((0,0,1)).cross(d).normalized(),d.cross(V((0,0,1)).cross(d).normalized()))).transposed(); box(f'arm{s}',(a+b)/2,((b-a).length,.20,.155),THR,m,.012); box(f'armi{s}',(a*.72+b*.28)+V((0,-.105,.005)),((b-a).length*.42,.02,.07),DAIS,m,.006); box(f'armt{s}',(a+b)/2+d.cross(V((0,0,1)).cross(d).normalized())*.082,((b-a).length*1.01,.23,.022),THR,m,.006)
    line(f'brace{s}',M_([(300,776),(322,812)]),12.3,.045,THR)
    # gold on the head: a frame, a studded band, a notch at half height
    x=lambda v:v-368.75; e=(lambda P:[(368.75-(v-368.75),y) for v,y in P]) if s else (lambda P:P); z=12.72
    line(f'h1{s}',e([(368.75,609),(345.5,609),(345.5,632),(343.6,639),(345.5,646),(345.5,722)]),z,.0125,GOLD); line(f'h2{s}',e([(354.5,611),(354.5,630),(348,639),(354.5,648),(354.5,722)]),z,.0115,GOLD); line(f'h3{s}',e([(347.6,612),(347.6,631)]),z,.005,GOLD)
    rivets(f'hs{s}',[at(*e([(350,614+4.6*i)])[0],12.735) for i in range(22) if abs(614+4.6*i-639)>5],.014,GOLD); 
    for i,(cx,cy,r0,t0) in enumerate(((362,634,6.5,.6),(361,645,5,2.4),(364,625,4.5,-.9),(363,655,4,3.4),(357.5,639,3.6,1.6))): line(f'curl{s}{i}',e([(cx+cos(t0+t*.5)*r0*(1-t/15),cy+sin(t0+t*.5)*r0*(1-t/15)) for t in range(14)]),12.73,.012,BR)
line('hf',[(355,610.5),(382.5,610.5)],12.72,.007,GOLD); line('spike',[(368.75,613),(368.75,664)],12.73,.013,BR); ball('boss',at(368.75,639,12.74),.055,mat('headb',(.10,.060,.028),1,.35,worn=.7),1.5,.5,1)
if EMP: import palace; palace.room(globals()) # the same hall in marble and gold
FRONT=set(D)-BEFORE|set(DOOM)|{SHEET}
for o in D:
    if o.type in ('MESH','CURVE') and GOLD in list(o.data.materials): o.lightgroup='lamp'
# ---- a gold chain between the clasps of his cloak, and soft folds in the tunic
bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); K=17; CH=[]
mid=lambda o:o.matrix_world@(sum((v.co for v in o.data.vertices),V())/len(o.data.vertices)); c0,c1=mid(D['claspR']),mid(D['claspL'])
for i in range(K+1):
    q=c0.lerp(c1,(i+.6)/(K+1.2)); q.z-=.012+.070*(1-(2*i/K-1)**2); hit,loc,*_=sc.ray_cast(dg,V((q.x,-1.2,q.z)),V((0,1,0))); CH.append(V((q.x,(loc.y if hit else q.y)-.009,q.z)))
for i in range(K):
    a,b=CH[i],CH[i+1]; m=(a+b)/2; d=(b-a).normalized(); s=V((0,-1,0)).cross(d).normalized() if i%2 else V((0,-1,0)); h=(b-a).length*.80; o=pipe(f'link{i}',[m+d*(cos(q)*h)+s*(sin(q)*.0066) for q in [2*pi*j/14 for j in range(14)]],.0030,X['steel'],True); FRONT.add(o); DOOM.append(o)
m=X['tunic']; N=m.node_tree; old=[n for n in N.nodes if n.type=='BUMP'][0]; g=N.nodes.new('ShaderNodeNewGeometry'); mp=N.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(9,9,2.2); mp.inputs['Rotation'].default_value=(0,.25,0); ns=N.nodes.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=1.4; ns.inputs['Detail'].default_value=3; ns.inputs['Distortion'].default_value=.6; bp=N.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.8; bp.inputs['Distance'].default_value=.045
N.links.new(g.outputs['Position'],mp.inputs[0]); N.links.new(mp.outputs[0],ns.inputs['Vector']); N.links.new(ns.outputs['Fac'],bp.inputs['Height']); N.links.new(bp.outputs[0],old.inputs['Normal'])
# ---- light. Windows light the hall from behind; the strip and the steps give a little gold; the floor burns green
def area(n,loc,to,size,e,col,g,spread=180,sy=0):
    l=bpy.data.lights.new(n,'AREA'); l.size=size; l.energy=e; l.color=col; l.spread=rad(spread); o=link(D.new(n,l)); o.location=loc; o.rotation_euler=(V(to)-V(loc)).to_track_quat('-Z','Y').to_euler(); o.lightgroup=g; o.visible_camera=False; o.visible_glossy=False
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    return o
C=(0,-.25,HD+.95)
KC=bpy.data.collections.new('him')
for o in DOOM+[SHEET]: KC.objects.link(o)
def his(o): o.light_linking.receiver_collection=KC; o.visible_glossy=True; return o
YEL=(1,.80,.36); PALE=(.86,1,.58); TEAL=(.22,.80,.66)
for x,s,rx in ((-1,'L',217),(1,'R',519)):
    g='win'+s; mx=lambda v:v if x<0 else 2*CX-v
    area('sun'+s,at(rx,300,15.2),at(CX,1000,9.5),1.5,380,YEL,g,120,6) # onto the steps and the floor
    for i,(a,b,e,c) in enumerate(((275,14.6,13,YEL),(400,14.2,16,(.9,.95,.5)),(620,13.4,13,TEAL),(800,12.4,9,TEAL))): area(f'wash{s}{i}',at(mx(186),a,b),at(mx(40),a+20,b+.6),1.2,e,c,g,170,2.2) # along the shafts of the side walls
    area('thr'+s,at(mx(205),640,13.0),at(mx(320),720,12.6),.8,16,(1,.82,.46),g,170,1.6) # the flank of the throne
    his(area('rim'+s,(x*1.9,1.3,HD+2.4),C,.7,95,(1,.84,.42),g)); his(area('top'+s,(x*.9,1.2,HD+3.0),(0,-.3,HD+1.2),.6,44,(1,.88,.50),g)); his(area('side'+s,(x*3.4,-1.0,HD+1.9),C,1.0,24,(.86,.98,.60),g))
    his(area('warm'+s,(x*1.55,-1.3,HD+1.35),(0,-.4,HD+.75),.35,8,(1,.74,.48),'lamp'))
area('front',(0,-7.5,5.4),(0,-1.6,.7),4,46,(1,.76,.48),'lamp'); TC=bpy.data.collections.new('seat')
for o in D:
    if o in FRONT and o not in DOOM and o is not SHEET or o.name.startswith(('pl0','pl1','pm')): TC.objects.link(o)
area('seatlight',(-1.8,-5,HD+3.4),(0,.4,HD+.9),2.2,82,(1,.86,.60),'lamp',50).light_linking.receiver_collection=TC; area('striplight',at(371,520,13.5),at(371,640,14.2),.25,7,(1,.55,.16),'lamp',180,2.5)
his(area('under',(0,-3.0,HD-.2),(0,-.3,HD+.7),1.6,20,(.30,1,.22),'rune')); area('green',(0,-3.4,.9),(0,-1.2,.35),3.2,16,(.30,1,.12),'rune'); his(area('fill',(-1.6,-6,HD+2.6),C,2.0,40,(.94,.95,.86),'lamp'))
# the sun outside: through the painted glass, so that leads, throne and Doom throw long shadows over the steps and the floor. A sheet that only shadows see stands in for the glass
def gobo(n,x0,g,turn):
    m=bpy.data.materials.new('gobo'+n); m.use_nodes=True; N=m.node_tree; N.nodes.clear(); o=N.nodes.new('ShaderNodeOutputMaterial'); t=N.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(ART+'win'+n+'.png',check_existing=True); t.extension='CLIP'; b=N.nodes.new('ShaderNodeBsdfTransparent'); N.links.new(t.outputs[0],b.inputs[0]); N.links.new(b.outputs[0],o.inputs[0])
    q=shape('gobo'+n,[(-900,1600),(1650,1600),(1650,-900),(-900,-900)],ZW,m,'',(x0,0,x0+120,820)); q.visible_diffuse=q.visible_glossy=q.visible_transmission=q.visible_volume_scatter=False
    l=bpy.data.lights.new('sky'+n,'SUN'); l.energy=SUN; l.angle=rad(.55); l.color=(1,.84,.50); s=link(D.new('sky'+n,l)); s.rotation_euler=V((sin(rad(turn)),-cos(rad(turn)),-math.tan(rad(37)))).to_track_quat('-Z','Y').to_euler(); s.lightgroup=g; s.visible_glossy=False
    K=bpy.data.collections.new('stops'+n)
    for o in D:
        if o.type in ('MESH','CURVE') and not o.name.startswith(('wall','glass','gobo')): K.objects.link(o)
    K.objects.link(q); s.light_linking.blocker_collection=K
SUN=15; gobo('L',156,'winL',5); gobo('R',460,'winR',-5)
l=bpy.data.lights.new('skyC','SUN'); l.energy=8; l.angle=rad(1.6); l.color=(1,.80,.42); s=link(D.new('skyC',l)); s.rotation_euler=V((0,-1,-math.tan(rad(27)))).to_track_quat('-Z','Y').to_euler(); s.lightgroup='lamp'; s.hide_render=True # low, straight behind him: only for the shadow he throws towards you
K=bpy.data.collections.new('stopsC'); s.light_linking.blocker_collection=K
for o in FRONT:
    if o.type in ('MESH','CURVE'): K.objects.link(o)
if EMP: palace.light(area)
for o in D:
    if o.type=='LIGHT' and not o.lightgroup: o.lightgroup='lamp'
for o in DOOM:
    if o.name.startswith('eye'): o.lightgroup='rune'
for m in {o.active_material for o in DOOM if o.name.startswith('eye')}:
    for n in m.node_tree.nodes:
        if n.type=='EMISSION': n.inputs['Strength'].default_value=2.0
        if n.type=='BSDF_PRINCIPLED': n.inputs['Emission Strength'].default_value=2.0
sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True; sc.world.node_tree.nodes['Background'].inputs[1].default_value=0
# ---- camera: he stands right of the middle, straight lines stay straight
c=cam.camera((0,CAMY,CAMZ),(0,0,CAMZ),F/W*36,'eye'); c.data.sensor_width=36; c.data.sensor_fit='HORIZONTAL'; c.data.shift_x=-(X0-W/2)/W; c.data.shift_y=-(H/2-HOR)/W; c.data.clip_end=80
sc.render.resolution_x=WID; sc.render.resolution_y=round(WID*H/W); sc.cycles.max_bounces=6; sc.cycles.diffuse_bounces=3; sc.cycles.glossy_bounces=4; sc.cycles.transparent_max_bounces=12; sc.cycles.sample_clamp_indirect=4; sc.cycles.caustics_reflective=False; sc.cycles.use_adaptive_sampling=True; sc.cycles.adaptive_threshold=.02; sc.cycles.use_denoising=False
if '-save' in sys.argv: bpy.ops.wm.save_as_mainfile(filepath=S+f"/blender/hall-{NAME}.blend"); sys.exit() # for film.py
# ---- passes through the denoiser, each to its own file
vl.use_pass_z=True; vl.use_pass_ambient_occlusion=True; sc.world.light_settings.distance=.55; vl.use_pass_object_index=True
for o in D: o.pass_index=1 if o in DOOM else 2 if o.type!='LIGHT' and o.lightgroup else 0 # 2: shines by itself
vl.cycles.denoising_store_passes=True; sc.use_nodes=True; T=sc.node_tree; T.nodes.clear(); R=T.nodes.new('CompositorNodeRLayers'); TMP=S+f'/blender/out/{NAME}-'; G=['winL','winR','rune','lamp']
f=T.nodes.new('CompositorNodeOutputFile'); f.base_path=S+'/blender/out/'; f.format.file_format='OPEN_EXR'; f.format.color_depth='32'; f.format.exr_codec='ZIP'; f.file_slots.clear()
for g in G: d=T.nodes.new('CompositorNodeDenoise'); d.use_hdr=True; T.links.new(R.outputs['Combined_'+g],d.inputs[0]); T.links.new(R.outputs['Denoising Normal'],d.inputs[1]); T.links.new(R.outputs['Denoising Albedo'],d.inputs[2]); f.file_slots.new(f'{NAME}-{g}-'); T.links.new(d.outputs[0],f.inputs[f'{NAME}-{g}-'])
d=T.nodes.new('CompositorNodeDenoise'); T.links.new(R.outputs['AO'],d.inputs[0]); T.links.new(R.outputs['Denoising Normal'],d.inputs[1]); f.file_slots.new(f'{NAME}-ao-'); T.links.new(d.outputs[0],f.inputs[f'{NAME}-ao-']) # how open each spot is: creases lie in shadow
f.file_slots.new(f'{NAME}-z-'); T.links.new(R.outputs['Depth'],f.inputs[f'{NAME}-z-']); f.file_slots.new(f'{NAME}-who-'); T.links.new(R.outputs['IndexOB'],f.inputs[f'{NAME}-who-'])
from bpy_extras.object_utils import world_to_camera_view as wv
bpy.context.view_layer.update()
def px(p): q=wv(sc,c,V(p)); return (round(q.x*W,1),round((1-q.y)*H,1),round(q.z,2))
for n in ('eyeL','eyeR'): o=D[n]; p=o.matrix_world@(sum((v.co for v in o.data.vertices),V())/len(o.data.vertices)); print('AT',n,px(p))
print('AT hood',px((0,-.2,HD+1.8)),'feet',px((0,-.6,HD)),'ref',px(at(372,835,11)))
def grab(p):
    i=bpy.data.images.load(p); i.colorspace_settings.name='Non-Color'; a=np.empty(len(i.pixels),np.float32); i.pixels.foreach_get(a); w,h=i.size; bpy.data.images.remove(i); return a.reshape(h,w,4)[::-1]
f.file_slots.new(f'{NAME}-a-'); T.links.new(R.outputs['Alpha'],f.inputs[f'{NAME}-a-'])
import time; ALL={}
for part in ('b','f','s'): # b: the hall without the throne, but with its shadows and reflections. f: throne, lamps and him, cut out. s: only the sun, on white: the stone is too dark to show its patches, so air.py lays them over it
    if part=='s':
        white=bpy.data.materials.new('white'); white.use_nodes=True; white.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=0; sc.cycles.max_bounces=0; sc.cycles.samples=min(SAMP,12)
        for o in D:
            if o.type=='LIGHT': o.hide_render=not o.name.startswith('sky')
            elif o.type in ('MESH','CURVE') and not o.name.startswith('gobo'):
                for i in range(len(o.data.materials)): o.data.materials[i]=white
    sc.render.film_transparent=part=='f'
    for o in D: o.visible_camera=(o in FRONT)==(part=='f') and o.type!='LIGHT' and not o.name.startswith('gobo')
    w=WID if part!='f' else round(WID*FK); sc.render.resolution_x=w; sc.render.resolution_y=round(w*H/W)
    sc.render.use_border=sc.render.use_crop_to_border=part=='f'; x,y,bw,bh=BOX; sc.render.border_min_x=x/W; sc.render.border_max_x=(x+bw)/W; sc.render.border_min_y=1-(y+bh)/H; sc.render.border_max_y=1-y/H
    t0=time.time(); bpy.ops.render.render(); print('render',part,round(time.time()-t0,1),'s')
    for g in G: ALL[part+'_'+g]=grab(TMP+g+'-0001.exr')[...,:3]
    ALL[part+'_ao']=grab(TMP+'ao-0001.exr')[...,0]; ALL[part+'_z']=grab(TMP+'z-0001.exr')[...,0]
    if part=='b': ALL['lit']=(grab(TMP+'who-0001.exr')[...,0]>1.5).astype(np.float32)
    if part=='f': ALL['who']=grab(TMP+'who-0001.exr')[...,0]; ALL['alpha']=grab(TMP+'a-0001.exr')[...,0]
np.savez_compressed(TMP+'all.npz',**ALL); print({k:v.shape for k,v in ALL.items()})
for g in G+['z','who','a','ao']: os.remove(TMP+g+'-0001.exr')
