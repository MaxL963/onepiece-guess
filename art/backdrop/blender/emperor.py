# Emperor Doom: the same man in white. Silver-white armour with a muscled breastplate, a belt with a round gold buckle, plates over his lap, and a great cape edged with fur that lies over the arms of his throne. Saves emperor.blend
import bpy,sys,numpy as np
S=sys.argv[-1]; sys.path.insert(0,S+'/blender'); from kit import *; from mathutils import noise; from mathutils.bvhtree import BVHTree as BV
bpy.ops.wm.open_mainfile(filepath=S+'/blender/doom.blend'); D=bpy.data.objects; R=random.Random(5)
def again(name,*a,**k): # the same material in another color, on everything that wears it
    o=bpy.data.materials.get(name)
    if o: o.name=name+'0'
    m=mat(name,*a,**k)
    if o: o.user_remap(m)
    return m
WHITE=again('steel',(.66,.67,.70),.55,.34,worn=.8,bump=.12,bscale=26,dist=.002); PLATE=again('plate',(.70,.71,.74),.35,.36,worn=.9,bump=.15,bscale=40,dist=.002); again('dark',(.30,.31,.35),.8,.42,worn=.5); MAIL=again('mail',(.30,.31,.35),.7,.5,bump=1,bscale=95,dist=.006)
CLOTH=again('wool',(.70,.68,.67),0,.88,sheen=.3,bump=.25,bscale=220,dist=.0015); again('tunic',(.36,.36,.40),0,.8,sheen=.2,bump=.3,bscale=160,dist=.002); again('dusk',(.50,.49,.51),0,.86,sheen=.2,bump=.3,bscale=200,dist=.0015); again('leather',(.52,.52,.55),.5,.42,worn=.5,bump=.2,bscale=50)
again('eye',(0,0,0),0,1,emit=(1,.84,.52),power=1.6); GOLD=again('gold',(.80,.50,.16),1,.28,worn=.5)
face=mat('face',(.36,.37,.40),.75,.42,worn=.9,bump=.1,bscale=30,dist=.002) # his mask is darker than the rest
for o in D:
    if o.name.startswith(('mask','brow','cheek','nose','lip')): o.data.materials.clear(); o.data.materials.append(face)
hoodcloth=mat('hoodcloth',(.40,.395,.41),0,.85,sheen=.25,bump=.35,bscale=120,dist=.003) # darker than the fur, so that its folds show
for n in ('hood','cowl'): D[n].data.materials.clear(); D[n].data.materials.append(hoodcloth)
# ---- breastplate: chest, six rows over the belly, flanks
rig,body=D['rig'],D['body']; T=BV.FromObject(body,bpy.context.evaluated_depsgraph_get()); bp=lambda n:(rig.matrix_world@rig.pose.bones[n].head,rig.matrix_world@rig.pose.bones[n].tail); U=Limb(T,bp('spine')[0],bp('chest')[1],(0,-1,.2),.30)
for o in list(D):
    if o.name.startswith(('breast','buckle')): D.remove(o)
U.band('under',.12,.96,.016,.020,MAIL,-120,120,thick=.006,rim=0)
for s,a,b in (('L',.8,78),('R',-78,-.8)):
    U.band('pec'+s,.60,.95,.030,.022,PLATE,a,b,bulge=.030,rows=13,thick=.010,cut=lambda q,d:-.10*(1-q)*(1-abs(d)/80)+.07*q*abs(d)/80); U.band('pecline'+s,.60,.63,.040,.044,WHITE,a,b,thick=.006,rim=0,cut=lambda q,d:-.10*(1-abs(d)/80))
    for r in range(4): U.band(f'flank{s}{r}',.30+r*.085,.375+r*.085,.024,.020,WHITE,*((46,98) if s=='L' else (-98,-46)),bulge=.006,thick=.007,cut=lambda q,d:.05*(abs(d)-46)/52)
for r in range(5):
    z=.27+r*.072
    for s,a,b in (('L',.8,42),('R',-42,-.8)): U.band(f'ab{s}{r}',z,z+.066,.027,.025,PLATE,a,b,bulge=.013,thick=.008,cut=lambda q,d:-.035*(1-abs(d)/42))
U.band('collar',.93,1.03,.026,.012,WHITE,-95,95,bulge=.008,thick=.008)
for z in (.13,.275): U.band(f'beltedge{z}',z,z+.022,.036,.036,WHITE,-150,150,thick=.006,rim=0)
o=U.at(.215,0,.050); q=M.Rotation(rad(-8),3,'X')
for n,r,m,k in (('a',.070,WHITE,0),('b',.054,GOLD,.007),('c',.036,MAIL,.013),('d',.020,GOLD,.019)): ball('seal'+n,o+q@V((0,-k,0)),r,m,1,.20,1,q,40)
c=[U.at(.93,a,.050) for a in (-34,34)] # a chain from clasp to clasp
for i in range(15): t=(i+.5)/15; p=c[0].lerp(c[1],t)+V((0,-.022,-.055*sin(pi*t))); ball(f'link{i}',p,.0085,GOLD if i%2 else WHITE,1.35,.6,.8,seg=12)
# ---- plates over his lap, laid on the cloth
bpy.context.view_layer.update(); t=D['tunic'].evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); bv=BV.FromPolygons([D['tunic'].matrix_world@v.co for v in t.vertices],[p.vertices[:] for p in t.polygons]); P=[]
for i in range(60):
    a=rad(4+i*1.42); h=bv.ray_cast(V((-.01,-.10,.10))+V((0,-cos(a),sin(a)))*1.6,-V((0,-cos(a),sin(a))),2)
    if h[0]: P.append((h[0],h[1]))
P.sort(key=lambda h:h[0].z+h[0].y*.6); L=0; last=None
for p,n in reversed(P):
    if last is not None and (p-last).length<.050: continue
    d=((last-p).normalized() if last is not None else V((0,1,0))); last=p; d=(V((0,d.y,d.z))).normalized(); n=V((1,0,0)).cross(d); m=M((V((1,0,0)),d,n)).transposed()
    box(f'lap{L}',p+n*.010,(.150,.040,.014),PLATE,m,.004); box(f'lapm{L}',p+n*.018,(.055,.022,.010),WHITE,m,.003); rivets(f'lapr{L}',[p+n*.018+m@V((x,0,0)) for x in (-.058,.058)],.006,GOLD); L+=1
print('lap plates',L)
# ---- the cape, shaped in the hall's own metres (hall.py stretches him by SLIM and BIG and lifts him by HD)
SLIM,BIG,HD=1.06,1.12,1.4; own=lambda p:V((p[0]/SLIM,p[1]/BIG,(p[2]-HD)/BIG))
def along(P,t): # a soft line through points
    n=len(P)-1; i=min(n-1,int(t*n)); f=t*n-i; g=lambda k:V(P[clamp(k,0,n)]); p0,p1,p2,p3=g(i-1),g(i),g(i+1),g(i+2); return .5*(2*p1+(p2-p0)*f+(2*p0-5*p1+4*p2-p3)*f*f+(3*p1-p0-3*p2+p3)*f**3)
INNER={-1:[(.17,-.17,2.60),(.27,-.17,2.71),(.41,-.07,2.72),(.55,-.06,2.44),(.61,-.24,2.08),(.67,-.50,1.72),(.76,-.76,1.47),(.86,-1.00,1.43),(.93,-1.13,1.37)],
        1:[(.12,-.17,2.60),(.23,-.17,2.72),(.37,-.06,2.74),(.53,-.05,2.48),(.60,-.20,2.12),(.63,-.45,1.74),(.70,-.72,1.48),(.79,-.98,1.43),(.86,-1.13,1.37)]}
OUTER=[(.06,.30,2.74),(.28,.33,2.78),(.56,.36,2.76),(.82,.32,2.56),(1.02,.20,2.36),(1.18,.02,2.20),(1.32,-.24,1.96),(1.47,-.52,1.62),(1.60,-.78,1.44)]
cape=bpy.data.materials.new('cape'); cape.use_nodes=True; N=cape.node_tree; b=N.nodes['Principled BSDF']; tx=N.nodes.new('ShaderNodeTexImage'); tx.image=bpy.data.images.load(S+'/art/out/cape.png'); N.links.new(tx.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.8; b.inputs['Sheen Weight'].default_value=.3; bu=N.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.5; bu.inputs['Distance'].default_value=.004; N.links.new(tx.outputs[0],bu.inputs['Height']); N.links.new(bu.outputs[0],b.inputs['Normal'])
FUR=mat('fur',(.80,.78,.76),0,1,sheen=.6); LINE=mat('lining',(.055,.060,.085),0,.8,sheen=.3,bump=.3,bscale=120,dist=.002)
def fur(name,P,r): # a soft roll with thousands of short hairs
    n=len(P); vs=[]; fs=[]; K=14; hv=[]; hf=[]
    for i,p in enumerate(P):
        d=(P[min(n-1,i+1)]-P[max(0,i-1)]).normalized(); u=d.cross(V((0,0,1)) if abs(d.z)<.9 else V((0,1,0))).normalized(); v=d.cross(u); e=clamp(min(i,n-1-i)/4,.35,1)
        for k in range(K): a=2*pi*k/K; w=u*cos(a)+v*sin(a); vs.append(p+w*r*e*(.82+.5*noise.noise((p+w*r)*26)+.25*noise.noise((p+w*r)*70)))
        for k in range(26):
            a=R.uniform(0,2*pi); w=u*cos(a)+v*sin(a); o=p+w*r*e*.75+d*R.uniform(-.02,.02); q=o+(w+d*R.uniform(-.7,.7)+V((0,0,-.35))).normalized()*r*R.uniform(.45,.95); x=(q-o).cross(w+V((.01,.02,.03))).normalized()*.0032; j=len(hv); hv+=[own(o-x),own(o+x),own(q)]; hf.append((j,j+1,j+2))
    for i in range(n-1):
        for k in range(K): a=i*K+k; c=i*K+(k+1)%K; fs.append((a,c,c+K,a+K))
    mesh(name,[own(p) for p in vs],fs,FUR); mesh(name+'h',hv,hf,FUR,False)
for s in (-1,1):
    NU,NV=120,110; I=INNER[s]; G=[]; side='R' if s<0 else 'L'; Q=np.zeros((NV,NU,3))
    for j in range(NV): # where it lies: from shoulder to foot, over the arm of the throne, smoothed as cloth would be
        t=j/(NV-1); a,o=along(I,t),along(OUTER,t)
        for i in range(NU): u=i/(NU-1); w=sin(pi*u); p=a.lerp(o,u); Q[j,i]=(p.x,p.y-.10*w*t,p.z-.10*w*clamp(t*3)*clamp((1-t)*2.2))
    X_,Y_=Q[...,0],Q[...,1]; top=np.where((np.abs(Y_+.08+.4*(X_-1.06))<.15)&(X_>.5),1.90+.26*np.clip((X_-.5)/1.12,0,1)+.05,HD+.02); top[Y_<-1.08]=0
    for _ in range(60): Q[1:-1,1:-1]=(Q[:-2,1:-1]+Q[2:,1:-1]+Q[1:-1,:-2]+Q[1:-1,2:])/4; Q[...,2]=np.maximum(Q[...,2],top)
    for _ in range(14): Q[1:-1,1:-1]=(Q[:-2,1:-1]+Q[2:,1:-1]+Q[1:-1,:-2]+Q[1:-1,2:])/4
    for j in range(NV):
        t=j/(NV-1); row=[]
        for i in range(NU):
            u=i/(NU-1); p=V(Q[j,i]); w=sin(pi*u)
            k=u*21+2.6*noise.noise(V((u*2.4,t*1.6,3+s)))+s; f=(.5+.5*sin(k))**1.5-.4+.35*sin(k*2.3+1); A=(.010+.085*t**1.3)*(.35+.65*clamp(w*2.5)); p+=V((s*0,-.78,.55)).normalized()*f*A
            if p.y>-1.10: p.z=max(p.z,HD+.018+.05*max(0,f)*w)
            row.append(V((s*p.x,p.y,p.z)))
        G.append(row)
    o=mesh('cape'+side,[own(p) for r in G for p in r],[(j*NU+i,j*NU+i+1,(j+1)*NU+i+1,(j+1)*NU+i) for j in range(NV-1) for i in range(NU-1)],cape); uv=o.data.uv_layers.new()
    for l in o.data.loops: uv.data[l.index].uv=(l.vertex_index%NU/(NU-1),1-l.vertex_index//NU/(NV-1))
    q=o.modifiers.new('t','SOLIDIFY'); q.thickness=.012; q.offset=0
    fur('furI'+side,[G[j][0] for j in range(0,NV)],.058); fur('furH'+side,[G[-1][i] for i in range(0,NU)],.055); fur('furO'+side,[G[j][-1] for j in range(38,NV)],.045)
    M_=40; o=mesh('lining'+side,[own(V((lerp(G[j][0].x,s*(.40+.10*j/NV),k/(M_-1)),lerp(G[j][0].y,.30-.25*j/NV,k/(M_-1))+.03*sin(k*.8+j*.03),max(HD+.02,G[j][0].z-.05*sin(pi*k/(M_-1)))))) for j in range(24,NV) for k in range(M_)],[(j*M_+k,j*M_+k+1,(j+1)*M_+k+1,(j+1)*M_+k) for j in range(NV-25) for k in range(M_-1)],LINE)
bpy.ops.wm.save_as_mainfile(filepath=S+'/blender/emperor.blend'); print('emperor saved')
