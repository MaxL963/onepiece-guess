import bpy,sys,math
S=sys.argv[-1]; sys.path.insert(0,S+'/blender')
from kit import *; from mathutils.bvhtree import BVHTree
import glob
bpy.ops.wm.open_mainfile(filepath=S+'/blender/pose.blend'); X=stuff(); body=bpy.data.objects['body']; rig=bpy.data.objects['rig']; dg=bpy.context.evaluated_depsgraph_get(); T=BVHTree.FromObject(body,dg)
bp=lambda n:(rig.matrix_world@rig.pose.bones[n].head,rig.matrix_world@rig.pose.bones[n].tail)
st,dk,go=X['steel'],X['dark'],X['gold']
for s,x in (('L',1),('R',-1)):
    h,t=bp('arm.'+s); A=Limb(T,h,t,(x,-.35,.1),.12)
    for k in range(5): A.band(f'upper{k}{s}',.18+k*.135,.18+k*.135+.17,.013,.007,st,thick=.005)
    d=V((x*.86,-.10,.50)).normalized(); q=d.to_track_quat('Z','Y').to_matrix(); c=h+V((x*.012,-.012,-.008))
    for k in range(4): ball(f'pauld{k}{s}',c+d*(.004-.022*k)-V((0,0,.010*k)),.118+.004*k,st,1,1.06,.80,q,56,lambda p,a,b:p*(1+.018*(b>1.18)) if b<1.32 else p*0+V((0,0,.02)))
    F=Limb(T,*bp('fore.'+s),(x*.2,-.6,.8),.10); F.band('cuff'+s,.10,.40,.030,.013,st,bulge=.003,thick=.006); F.band('cuff2'+s,.05,.13,.036,.031,go,thick=.004,rim=0)
    F.band('brace'+s,.36,.98,.012,.010,st,bulge=.004,crest=.006,thick=.005)
    for k in range(3): F.band(f'wrist{k}{s}',.90+k*.06,.985+k*.06,.014-.001*k,.010,st,thick=.004)
    rivets('rv1'+s,[F.at(.15,a,.034) for a in range(-170,180,24)]+[F.at(.42,a,.018) for a in range(-170,180,30)],.0045,go)
    e=(t+(t-h).normalized()*.004); d=((t-h).normalized()-(bp('fore.'+s)[1]-t).normalized()).normalized(); q=d.to_track_quat('Z','Y').to_matrix()
    ball('elbow'+s,e+d*.018,.062,st,1,1,.86,q,48,lambda p,a,b:p*(1+.05*max(0,cos(b))*abs(cos(a*4)))); ball('elbowtip'+s,e+d*.064,.012,go,1,1,1.2,q)
    h,t=bp('thigh.'+s); H=Limb(T,h,t,(x*.25,-.2,1),.16)
    for k in range(5): H.band(f'thigh{k}{s}',.29+k*.127,.29+k*.127+.16,.020,.012,st,thick=.006)
    G=Limb(T,*bp('shin.'+s),(x*.12,-1,0),.12); G.band('greave'+s,.13,.90,.016,.012,st,bulge=.006,crest=.012,cw=34,thick=.006,cut=lambda q,d:-.05*(1-q)*max(0,1-abs(d)/50)); G.band('greaveT'+s,.10,.17,.026,.021,go,thick=.004,rim=0,cut=lambda q,d:-.05*max(0,1-abs(d)/50)); G.band('ankle'+s,.86,.99,.020,.024,st,thick=.005)
    for a in (-62,62): rivets('rv2'+s+str(a),[G.at(.2+.09*i,a,.024) for i in range(8)],.0045,go)
    kn=t; d=V((x*.18,-.92,.36)).normalized(); q=d.to_track_quat('Z','Y').to_matrix()
    ball('knee'+s,kn+d*.030,.078,st,.95,1.06,.80,q,64,lambda p,a,b:p*(1+.07*max(0,1-abs(sin(a))*5)*sin(b)**.6+.03*abs(cos(a*5))*sin(b)))
    ball('kneetip'+s,kn+d*.092,.017,go,1,1,.9,q); H.band('kneetop'+s,.88,1.0,.026,.034,st,thick=.006); G.band('kneelow'+s,.03,.13,.034,.024,st,thick=.006,a0=-140,a1=140)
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
for k in range(5): z=.34+k*.115; U.band(f'breast{k}',z,z+.135,.040,.034,st,-82,82,thick=.006,crest=.004,cw=40); rivets(f'breastrv{k}',[U.at(z+.07,a,.047) for a in range(-66,67,12)],.0062,go)
U.band('belt',.15,.32,.046,.044,X['leather'],-179,179,thick=.008); U.band('beltT',.30,.335,.052,.050,go,-120,120,thick=.004,rim=0); U.band('beltB',.135,.17,.052,.050,go,-120,120,thick=.004,rim=0); U.band('buckle',.17,.30,.056,.056,go,-17,17,thick=.006)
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
    ball('clasp'+s,on((x*.128,-.392,1.035)),.034,go,1,.42,1,RC@M.Rotation(rad(35),3,'X'),40,lambda p,a,b:p*(1+.10*(abs(sin(b))>.86)+.05*cos(a*8)*(abs(sin(b))<.7)))
for i in range(5): box(f'grille{i}',F((i-2)*.0105,-.109+abs(i-2)*.003,-.052),(.0036,.012,.022),X['void'],R3,.001)
bpy.ops.wm.save_as_mainfile(filepath=S+'/blender/armour.blend')
