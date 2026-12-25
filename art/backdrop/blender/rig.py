# The body, a skeleton measured from it, and a seated pose: square and heavy on his throne, his right forearm folded up with the fist beside his shoulder, his left hand on his thigh, his knees wide. Saves pose.blend
import bpy,sys,math,glob
from mathutils import Vector as V, Matrix as M
S=sys.argv[-1]; bpy.ops.wm.read_factory_settings(use_empty=True); C=bpy.context
f=glob.glob(S+'/bodies/**/*.blend',recursive=True)[0]
with bpy.data.libraries.load(f) as (a,b): b.objects=['GEO-body_male_realistic']
o=b.objects[0]; C.collection.objects.link(o); o.name='body'; o.location=(0,0,0); o.modifiers.clear()
K=1.12 # taller than life
for v in o.data.vertices: # a leaner trunk: most at the waist, less at the chest; the arms, further out, stay
    if abs(v.co.x)<.19 and .90<v.co.z<1.32: k=1-.27*math.exp(-((v.co.z-1.04)/.10)**2)-.12*math.exp(-((v.co.z-1.22)/.08)**2); v.co.x*=k; v.co.y*=k
    v.co*=K
B={ # name: head, tail, parent, connected
 'hips':((0,-.01,.88),(0,-.012,.97),None),'spine':((0,-.012,.97),(0,-.02,1.12),'hips'),'chest':((0,-.02,1.12),(0,.0,1.38),'spine'),'neck':((0,.0,1.38),(0,-.035,1.50),'chest'),'head':((0,-.035,1.50),(0,-.05,1.69),'neck')}
for s,x in (('L',1),('R',-1)):
    B['clav.'+s]=((x*.03,-.02,1.37),(x*.185,.012,1.365),'chest'); B['arm.'+s]=((x*.185,.012,1.355),(x*.287,.004,1.10),'clav.'+s); B['fore.'+s]=((x*.287,.004,1.10),(x*.374,-.06,.885),'arm.'+s); B['hand.'+s]=((x*.374,-.06,.885),(x*.42,-.10,.76),'fore.'+s)
    B['thigh.'+s]=((x*.092,-.012,.865),(x*.137,.004,.465),'hips'); B['shin.'+s]=((x*.137,.004,.465),(x*.171,.052,.09),'thigh.'+s); B['foot.'+s]=((x*.171,.052,.09),(x*.225,-.09,.02),'shin.'+s)
ar=bpy.data.armatures.new('rig'); R=bpy.data.objects.new('rig',ar); C.collection.objects.link(R); C.view_layer.objects.active=R; bpy.ops.object.mode_set(mode='EDIT')
for n,(h,t,p) in B.items():
    e=ar.edit_bones.new(n); e.head=V(h)*K; e.tail=V(t)*K
    if p: e.parent=ar.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); R.select_set(True); C.view_layer.objects.active=R
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
print('WEIGHTS',len(o.vertex_groups),'unweighted',sum(1 for v in o.data.vertices if not v.groups))
# pose by aiming bones at points in the world
bpy.ops.object.mode_set(mode='POSE'); P=R.pose.bones
def aim(n,to,roll=0):
    b=P[n]; C.view_layer.update(); h=b.matrix.translation.copy(); d=(V(to)-h).normalized(); cur=(b.matrix.to_3x3()@V((0,1,0))).normalized(); q=cur.rotation_difference(d).to_matrix().to_4x4()
    m=M.Translation(h)@M.Rotation(roll,4,d)@q@M.Translation(-h)@b.matrix; b.matrix=m; C.view_layer.update()
def two(up,lo,end,pole): # two bones reach a point, bending towards the pole
    C.view_layer.update(); a=P[up].matrix.translation.copy(); l1=P[up].length; l2=P[lo].length; e=V(end); d=e-a; L=min(d.length,(l1+l2)*.999); u=d.normalized(); k=(l1*l1-l2*l2+L*L)/(2*L); h=math.sqrt(max(0,l1*l1-k*k)); p=(V(pole)-a); p-=u*p.dot(u); p.normalize()
    aim(up,a+u*k+p*h); aim(lo,a+u*L)
SEAT=.60
def turn(n,deg,axis):
    b=P[n]; C.view_layer.update(); h=b.matrix.translation.copy(); b.matrix=M.Translation(h)@M.Rotation(math.radians(deg),4,axis)@M.Translation(-h)@b.matrix; C.view_layer.update()
P['hips'].matrix=M.Translation((.0,-.03,SEAT))@M.Translation(-P['hips'].matrix.translation)@P['hips'].matrix
for n,x,y in (('hips',-13,-1.5),('spine',-1,-1.5),('chest',5,-1),('neck',9,1),('head',10,1)): turn(n,x,'X'); turn(n,y,'Y')
turn('head',-6,'Z')
FOOT={'L':(.37,-.50),'R':(-.42,-.54)}; TOE={'L':(.05,-.18),'R':(-.09,-.17)}
for s,x in (('L',1),('R',-1)):
    two('thigh.'+s,'shin.'+s,(*FOOT[s],.105),(x*.75,-1.3,1.6)); C.view_layer.update(); h=P['foot.'+s].matrix.translation; aim('foot.'+s,(h.x+TOE[s][0],h.y+TOE[s][1],.03))
two('arm.R','fore.R',(-.405,-.15,1.075),(-.75,-.25,-1)); C.view_layer.update(); h=P['hand.R'].matrix.translation; aim('hand.R',(h.x+.015,h.y-.02,h.z+.12))
two('arm.L','fore.L',(.285,-.17,.735),(1.6,.35,.55)); C.view_layer.update(); h=P['hand.L'].matrix.translation; aim('hand.L',(h.x-.035,h.y-.12,h.z-.045))
bpy.ops.object.mode_set(mode='OBJECT'); C.view_layer.update()
for n in P.keys(): print('BONE',n,[round(c,3) for c in P[n].head],[round(c,3) for c in P[n].tail])
bpy.ops.wm.save_as_mainfile(filepath=S+'/blender/pose.blend')
