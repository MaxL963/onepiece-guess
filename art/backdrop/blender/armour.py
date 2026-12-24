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
    for k in range(4): H.band(f'thigh{k}{s}',.42+k*.125,.42+k*.125+.16,.020,.012,st,thick=.006)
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
# hands folded together, finger between finger
for s,x in (('L',1),('R',-1)):
    w=bp('fore.'+s)[1]; z0=.012 if s=='L' else 0
    capsule('palm'+s,(w.x-x*.004,w.y-.002,w.z-.002),(x*.052,-.622,.676),.036,.040,st,.62,(0,0,1)); capsule('back'+s,(x*.078,-.582,.694),(x*.050,-.628,.680),.040,.043,st,.45,(0,0,1))
    for i in range(4):
        z=.708-i*.0235+z0*.9-.006; p=[V((x*.052,-.640,z)),V((x*.016,-.668+i*.002,z-.002)),V((-x*.026,-.660+i*.002,z-.005)),V((-x*.056,-.634,z-.008))]
        for j in range(3): capsule(f'f{s}{i}{j}',p[j],lerp(p[j],p[j+1],.86),.0125-.0008*j,.0115-.0008*j,st,.9)
        ball(f'k{s}{i}',p[0]+V((0,-.004,0)),.0145,st)
    capsule('th1'+s,(x*.050,-.612,.712),(x*.020,-.640,.738),.015,.013,st); capsule('th2'+s,(x*.020,-.640,.738),(-x*.010,-.646,.742),.013,.011,st)
# mask: the planes of a face, in steel
f=glob.glob(S+'/bodies/**/*.blend',recursive=True)[0]
with bpy.data.libraries.load(f) as (a,b): b.objects=['Head - Planar']
hd=b.objects[0]; link(hd); print('HEAD dims',hd.dimensions[:],'loc',hd.location[:],'mods',[m.type for m in hd.modifiers],'verts',len(hd.data.vertices)); co=[v.co for v in hd.data.vertices]; print('HEAD range',[(round(min(c[i] for c in co),3),round(max(c[i] for c in co),3)) for i in range(3)])
hd.name='mask'
bpy.ops.wm.save_as_mainfile(filepath=S+'/blender/armour.blend')
# ---- second part: head, belt, clasps, chest; then colliders for the cloth
bpy.ops.wm.open_mainfile(filepath=S+'/blender/armour.blend'); X=stuff(); st,dk,go=X['steel'],X['dark'],X['gold']; body=bpy.data.objects['body']; rig=bpy.data.objects['rig']
hd=bpy.data.objects['mask']; B=rig.pose.bones['head']; h=rig.matrix_world@B.head; tl=rig.matrix_world@B.tail; up=(tl-h).normalized()
bow=math.radians(9) # looks up from under the hood
hd.data=hd.data.copy(); hd.data.materials.clear(); hd.data.materials.append(X['steel']); hd.modifiers.clear(); m=hd.modifiers.new('s','SUBSURF'); m.levels=m.render_levels=0
hd.scale=(1.16,1.10,1.12); hd.rotation_euler=(bow,0,0); hd.location=h+V((0,-.052,.062)); hard(hd,0,.0022,2,14); hd.data.polygons.foreach_set('use_smooth',[False]*len(hd.data.polygons))
c=hd.location; R3=M.Rotation(bow,3,'X'); F=lambda x,y,z:c+R3@V((x,y,z))
for s,x in (('L',1),('R',-1)):
    box('socket'+s,F(x*.034,-.094,.028),(.034,.018,.015),X['void'],R3@M.Rotation(x*.12,3,'Y'),.003); ball('eye'+s,F(x*.034,-.1045,.0275),.0068,X['eye'],1.7,.4,.62,R3,20)
    ball('clasp'+s,V((x*.128,-.392,1.035)),.034,go,1,.42,1,None,40,lambda p,a,b:p*(1+.10*(abs(sin(b))>.86)+.05*cos(a*8)*(abs(sin(b))<.7)))
for i in range(5): box(f'grille{i}',F((i-2)*.0105,-.109+abs(i-2)*.003,-.052),(.0036,.012,.022),X['void'],R3,.001)
bpy.ops.wm.save_as_mainfile(filepath=S+'/blender/armour.blend')
