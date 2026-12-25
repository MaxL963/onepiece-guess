import bpy,sys,math
S=sys.argv[-1]; sys.path.insert(0,S+'/blender')
from kit import *; from mathutils.bvhtree import BVHTree
import glob
bpy.ops.wm.open_mainfile(filepath=S+'/blender/pose.blend'); X=stuff(); body=bpy.data.objects['body']; rig=bpy.data.objects['rig']; dg=bpy.context.evaluated_depsgraph_get(); T=BVHTree.FromObject(body,dg)
bp=lambda n:(rig.matrix_world@rig.pose.bones[n].head,rig.matrix_world@rig.pose.bones[n].tail)
st,dk,go=X['steel'],X['dark'],X['gold']
for s,x in (('L',1),('R',-1)):
    h,t=bp('arm.'+s); A=Limb(T,h,t,(x,-.35,.1),.12)
    d=V((x*.86,-.10,.50)).normalized(); q=d.to_track_quat('Z','Y').to_matrix(); c=h+V((x*.012,-.012,-.008))
    for k in range(4): ball(f'pauld{k}{s}',c+d*(.004-.022*k)-V((0,0,.010*k)),.118+.004*k,st,1,1.06,.80,q,56,lambda p,a,b:p*(1+.018*(b>1.18)) if b<1.32 else p*0+V((0,0,.02)))
    F=Limb(T,*bp('fore.'+s),(x*.2,-.6,.8),.10); F.band('cuff'+s,.10,.40,.030,.013,st,bulge=.003,thick=.006); F.band('cuff2'+s,.05,.13,.036,.031,go,thick=.004,rim=0)
    F.band('brace'+s,.36,.98,.012,.010,st,bulge=.004,crest=.006,thick=.005)
    for k in range(3): F.band(f'wrist{k}{s}',.90+k*.06,.985+k*.06,.014-.001*k,.010,st,thick=.004)
    rivets('rv1'+s,[F.at(.15,a,.034) for a in range(-170,180,24)]+[F.at(.42,a,.018) for a in range(-170,180,30)],.0045,go)
    e=(t+(t-h).normalized()*.004); d=((t-h).normalized()-(bp('fore.'+s)[1]-t).normalized()).normalized(); q=d.to_track_quat('Z','Y').to_matrix()
    ball('elbow'+s,e+d*.018,.062,st,1,1,.86,q,48,lambda p,a,b:p*(1+.05*max(0,cos(b))*abs(cos(a*4)))); ball('elbowtip'+s,e+d*.064,.012,go,1,1,1.2,q)
    h,t=bp('thigh.'+s); H=Limb(T,h,t,(x*.25,-.2,1),.16)
    G=Limb(T,*bp('shin.'+s),(x*.12,-1,0),.12); G.band('greave'+s,.13,.90,.016,.012,st,bulge=.006,crest=.012,cw=34,thick=.006,cut=lambda q,d:-.05*(1-q)*max(0,1-abs(d)/50)); G.band('greaveT'+s,.10,.17,.026,.021,go,thick=.004,rim=0,cut=lambda q,d:-.05*max(0,1-abs(d)/50)); G.band('ankle'+s,.86,.99,.020,.024,st,thick=.005)
    for a in (-62,62): rivets('rv2'+s+str(a),[G.at(.2+.09*i,a,.024) for i in range(8)],.0045,go)
    kn=t; d=V((x*.18,-.92,.36)).normalized(); q=d.to_track_quat('Z','Y').to_matrix()
    ball('knee'+s,kn+d*.030,.078,st,.95,1.06,.80,q,64,lambda p,a,b:p*(1+.07*max(0,1-abs(sin(a))*5)*sin(b)**.6+.03*abs(cos(a*5))*sin(b)))
    ball('kneetip'+s,kn+d*.092,.017,go,1,1,.9,q); H.band('kneetop'+s,.74,.95,.036,.026,st,bulge=.006,thick=.010); H.band('kneetrim'+s,.72,.76,.041,.041,dk,thick=.006,rim=0); G.band('kneelow'+s,.03,.13,.034,.024,st,thick=.006,a0=-140,a1=140)
    h,t=bp('foot.'+s); f=V((t.x-h.x,t.y-h.y,0)).normalized(); r=V((-f.y,f.x,0)); O=V((h.x,h.y,0)); tab=[(-.085,.030,.075),(-.07,.046,.10),(-.02,.052,.135),(.03,.054,.140),(.07,.056,.118),(.11,.060,.097),(.15,.062,.080),(.19,.060,.066),(.225,.050,.056),(.250,.034,.044),(.266,.012,.022),(.268,.001,.013)]
    vs=[];fs=[];n=20; rows=[]
    for i in range(len(tab)-1): rows+=[(lerp(tab[i][0],tab[i+1][0],u),lerp(tab[i][1],tab[i+1][1],u)+.004*(1-u),lerp(tab[i][2],tab[i+1][2],u)+.007*(1-u)) for u in (0,.5,.94)]
    for l,w,z in rows:
        for i in range(n+1): a=pi*i/n; cx=cos(a); sz=sin(a); vs.append(O+f*l+r*(w*(abs(cx)**.75)*(1 if cx>0 else -1))+V((0,0,.012+(z-.012)*sz**.72)))
    for j in range(len(rows)-1):
        for i in range(n): a=j*(n+1)+i; fs.append((a,a+1,a+n+2,a+n+1))
    hard(mesh('boot'+s,vs,fs,st),.004,.0012); box('sole'+s,O+f*.085+V((0,0,.010)),(.34,.112,.020),dk,M((f,r,V((0,0,1)))).transposed(),.006)
# breastplate of narrow bands, studded, and a broad belt
U=Limb(T,bp('spine')[0],bp('chest')[1],(0,-1,.2),.30)
U.band('breast',.30,.90,.018,.028,X['plate'],-88,88,thick=.006,rim=0)
for r in range(5):
    z=.345+r*.105; rivets(f'breastrv{r}',[U.at(z-.012,a,.022+.013*z) for a in range(-66,67,6)],.0034,st)
    for c in range(6): a=-60+c*20+2; U.band(f'breastp{r}{c}',z+.006,z+.078,.021+.015*z,.022+.015*z,X['plate'],a,a+15,rows=3,rim=.004,thick=.008); U.band(f'breastq{r}{c}',z+.026,z+.058,.028+.015*z,.028+.015*z,st,a+4,a+11,rows=3,rim=0,thick=.004)
U.band('belt',.15,.32,.026,.024,X['leather'],-179,179,thick=.008);
for z in (.165,.215,.265): U.band(f'beltr{z}',z,z+.034,.032,.032,X['leather'],-150,150,bulge=.004,thick=.004,rim=0)
for n,z0,z1,a0,a1 in (('t',.300,.335,-24,24),('b',.130,.165,-24,24),('l',.13,.335,-24,-15),('r',.13,.335,15,24),('m',.13,.335,-2,2)): U.band('buckle'+n,z0,z1,.043,.043,st,a0,a1,rows=4,thick=.010,rim=0)
for s,x in (('L',1),('R',-1)): # two great clasps, a star on each
    q=M.Rotation(rad(x*22),3,'Z')@M.Rotation(rad(-10),3,'X'); o=U.at(.93,x*40,.052); ball('clasp'+s,o,.054,st,1,.22,1,q,48); ball('claspin'+s,o+q@V((0,-.008,0)),.040,dk,1,.16,1,q,40)
    for i in range(8): a=pi*i/4; capsule(f'claspray{s}{i}',o+q@V((cos(a)*.010,-.014,sin(a)*.010)),o+q@V((cos(a)*.036,-.011,sin(a)*.036)),.0042,.0022,st)
# hands: s runs from the little finger to the first, n is where the palm looks
def hand(s,w,a,n,curl):
    a=V(a).normalized(); n=V(n); n=(n-a*n.dot(a)).normalized(); q=a.cross(n)*(1 if s=='R' else -1); at=lambda u,v,z:V(w)+a*u+q*v+n*z
    capsule('palm'+s,at(.012,0,.004),at(.070,0,.006),.036,.043,st,.58,q); capsule('back'+s,at(.004,0,-.010),at(.074,0,-.010),.036,.044,st,.42,q)
    for i in range(4):
        v=(i-1.5)*.0235; r=.004*(1.5-abs(i-1.5)); p=[at(u+(r if j<2 else 0),v*k,z) for j,(u,k,z) in enumerate(curl)]
        for j in range(3): capsule(f'f{s}{i}{j}',p[j],lerp(p[j],p[j+1],.88),.0128-.0007*j,.0118-.0007*j,st,.9)
        ball(f'k{s}{i}',p[0]-n*.003,.0148,st)
    return at
a=hand('R',bp('fore.R')[1],bp('hand.R')[1]-bp('hand.R')[0],(.62,-.70,.05),[(.088,1,-.004),(.096,1,.040),(.058,.96,.052),(.050,.94,.026)]) # a fist
capsule('th1R',a(.022,.040,.012),a(.052,.042,.044),.016,.0145,st); capsule('th2R',a(.052,.042,.044),a(.066,.006,.064),.0145,.012,st)
a=hand('L',bp('fore.L')[1],bp('hand.L')[1]-bp('hand.L')[0],(-.10,-.15,-1),[(.088,1,-.002),(.128,1.12,.008),(.153,1.18,.028),(.163,1.2,.050)]) # at rest
capsule('th1L',a(.020,.040,.008),a(.060,.066,.018),.016,.0145,st); capsule('th2L',a(.060,.066,.018),a(.092,.070,.036),.0145,.012,st)
# mask: the planes of a face, in steel
f=glob.glob(S+'/bodies/**/*.blend',recursive=True)[0]
with bpy.data.libraries.load(f) as (a,b): b.objects=['Head - Planar']
hd=b.objects[0]; link(hd); print('HEAD dims',hd.dimensions[:],'loc',hd.location[:],'mods',[m.type for m in hd.modifiers],'verts',len(hd.data.vertices)); co=[v.co for v in hd.data.vertices]; print('HEAD range',[(round(min(c[i] for c in co),3),round(max(c[i] for c in co),3)) for i in range(3)])
hd.name='mask'
# cloth heaped round his neck, under the chin
from mathutils import noise
nk=bp('neck')[0]; NU,NV=72,30; vs=[]
for j in range(NV):
    v=j/(NV-1)
    for i in range(NU):
        a=2*pi*i/NU; f=max(0,-sin(a)); r=lerp(.088,.215,v**.8); w=sin(v*15+a*1.0+noise.noise(V((cos(a)*1.6,sin(a)*1.6,2)))*3); vs.append(nk+V((cos(a)*(r+.010*w),.015+sin(a)*(r*.80+.010*w)-.035*f*(1-v),.105*(1-v)**1.2-.045*v*v+.014*w-.030*f*v+.006*noise.noise(V((cos(a)*4,sin(a)*4,v*5))))))
o=mesh('cowl',vs,[(j*NU+i,j*NU+(i+1)%NU,(j+1)*NU+(i+1)%NU,(j+1)*NU+i) for j in range(NV-1) for i in range(NU)],X['wool']); o.modifiers.new('s','SUBSURF').render_levels=2
# dark cloth he sits on: over the edge of the seat, down in folds, out over the step
NU,NV=150,46; vs=[]
for j in range(NV):
    v=j/(NV-1); s=v*1.02
    for i in range(NU):
        u=i/(NU-1)*2-1; k=clamp((s-.32)/.5); fo=sin(u*21+sin(u*5)*1.5)*.6+sin(u*47+1)*.25; x=u*lerp(.50,.545,k**1.5)
        if s<.32: p=(x,.05-s,.487+.006*fo)
        elif s<.80: p=(x,-.275-.020*(1-(1-k)**2)-.024*(fo+.6)*k,.487-(s-.32))
        else: p=(x*(1+.02*(s-.8)/.22),-.318-.024*(fo+.6)-(s-.80)*(.55+.45*fo),.016+.010*(fo+1)*.6)
        vs.append(p)
o=mesh('drape',vs,[(j*NU+i,j*NU+i+1,(j+1)*NU+i+1,(j+1)*NU+i) for j in range(NV-1) for i in range(NU-1)],X['dusk']); o.modifiers.new('s','SUBSURF').render_levels=1
bpy.ops.wm.save_as_mainfile(filepath=S+'/blender/armour.blend')
# ---- second part: head, belt, clasps, chest; then colliders for the cloth
bpy.ops.wm.open_mainfile(filepath=S+'/blender/armour.blend'); X=stuff(); st,dk,go=X['steel'],X['dark'],X['gold']; body=bpy.data.objects['body']; rig=bpy.data.objects['rig']
hd=bpy.data.objects['mask']; B=rig.pose.bones['head']; h=rig.matrix_world@B.head; tl=rig.matrix_world@B.tail; up=(tl-h).normalized()
put,R3=carry(rig,'head'); on,RC=carry(rig,'chest')
hd.data=hd.data.copy(); hd.data.materials.clear(); hd.data.materials.append(X['steel']); hd.modifiers.clear(); m=hd.modifiers.new('s','SUBSURF'); m.levels=m.render_levels=0
hd.scale=(1.16,1.10,1.12); R3=R3@M.Rotation(rad(9),3,'X'); hd.rotation_euler=R3.to_euler(); hd.location=put((0,-.4347,1.2252)); hard(hd,0,.0022,2,14); hd.data.polygons.foreach_set('use_smooth',[False]*len(hd.data.polygons))
c=hd.location.copy(); F=lambda x,y,z:c+R3@V((x,y,z))
for s,x in (('L',1),('R',-1)):
    box('socket'+s,F(x*.034,-.094,.028),(.034,.018,.015),X['void'],R3@M.Rotation(x*.12,3,'Y'),.003); ball('eye'+s,F(x*.034,-.1045,.0275),.0068,X['eye'],1.7,.4,.62,R3,20)
# his mask: heavy brow, straight nose, a slot for a mouth. Everything is set on the face itself
from mathutils.bvhtree import BVHTree as BV
bpy.context.view_layer.update(); e=hd.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); bv=BV.FromPolygons([hd.matrix_world@v.co for v in e.vertices],[p.vertices[:] for p in e.polygons])
def face(x,z,off=0): q=c+R3@V((x,-.4,z)); h=bv.ray_cast(q,R3@V((0,1,0))); return (h[0] if h[0] else q+R3@V((0,.3,0)))+R3@V((0,-off,0))
for s,x in (('L',1),('R',-1)):
    for n,off in (('socket',-.004),('eye',.004)): o=bpy.data.objects[n+s]; p=sum((v.co for v in o.data.vertices),V())/len(o.data.vertices); o.data.transform(M.Translation(face(x*.036,.020,off)-p))
    box('brow'+s,face(x*.040,.043,.002),(.062,.020,.013),st,R3@M.Rotation(x*-.30,3,'Y')@M.Rotation(x*.35,3,'Z'),.003); box('cheek'+s,face(x*.050,-.022,.000),(.036,.012,.050),st,R3@M.Rotation(x*.30,3,'Y')@M.Rotation(x*.60,3,'Z'),.003)
    rivets('cheekrv'+s,[face(x*(.030+.010*i),-.004-.012*i,.006) for i in range(4)],.0028,st)
box('nose',face(0,.006,-.002),(.018,.022,.052),st,R3,.004,(.6,.6)); box('mouth',face(0,-.056,-.003),(.056,.014,.016),X['void'],R3,.002)
for z in (-.044,-.068): box(f'lip{z}',face(0,z,.001),(.066,.012,.007),st,R3,.002)
# the hood: low over his brow, straight past his jaw, then wide onto his shoulders. th: from the crown (0) down to a shoulder (1); v: from the rim to the nape
from mathutils import noise
def along(P,t): # a smooth line through points
    n=len(P)-1; i=min(n-1,int(t*n)); f=t*n-i; g=lambda k:P[clamp(k,0,n)]; p0,p1,p2,p3=g(i-1),g(i),g(i+1),g(i+2); return .5*(2*p1+(p2-p0)*f+(2*p0-5*p1+4*p2-p3)*f*f+(3*p1-p0-3*p2+p3)*f**3)
PX=[0,.060,.100,.116,.123,.139,.182,.242]; PZ=[.098,.082,.038,-.020,-.075,-.115,-.138,-.150]; NU,NV=121,56; vs=[]; m0=hd.location
for j in range(NV):
    v=j/(NV-1); top=.098*sin(pi/2*min(1,v/.42)) if v<.42 else .098-.17*((v-.42)/.58)**2; wide=1+.30*sin(pi*min(1,v*1.15))**.8
    for i in range(NU):
        u=i/(NU-1)*2-1; th=abs(u); sg=1 if u>0 else -1; low=clamp((th-.45)/.55); n=noise.noise(V((u*3,v*4,1)))
        fo=sin(v*17+th*5+n*3)*(.003+.010*low)*clamp(v*6); x=along(PX,th)*lerp(wide,1+.10*v,low)+fo*.8; z=along(PZ,th)+top*(1-th)**.55*(1 if th<1 else 0)+fo*.7+.006*n-.03*low*v
        y=lerp(lerp(-.128,-.075,low**.7),.215,v**.95)+.012*(1-v)*sin(th*pi)
        vs.append((m0.x+sg*x+u*u*sg*0,m0.y+y,m0.z+z))
box('hoodin',m0+V((0,.125,-.05)),(.27,.012,.30),X['void'],bev=0) # nothing shines through beside his face
o=mesh('hood',vs,[(j*NU+i,j*NU+i+1,(j+1)*NU+i+1,(j+1)*NU+i) for j in range(NV-1) for i in range(NU-1)],X['wool'])
bpy.ops.wm.save_as_mainfile(filepath=S+'/blender/armour.blend')
