# Plates that fit a limb: rays from the bone find the skin, the plate sits a little outside it
import bpy,math,random
from math import sin,cos,pi,radians as rad
from mathutils import Vector as V, Matrix as M
lerp=lambda a,b,t:a+(b-a)*t
clamp=lambda v,a=0,b=1:max(a,min(b,v))
def link(o,col=None): (col or bpy.context.scene.collection).objects.link(o); return o
def mesh(name,vs,fs,mat=None,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in vs],[],fs); me.update()
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if mat: me.materials.append(mat)
    return link(bpy.data.objects.new(name,me))
def hard(o,thick=0,bev=.0016,seg=2,ang=32,off=1):
    if thick: m=o.modifiers.new('t','SOLIDIFY'); m.thickness=thick; m.offset=off; m.use_even_offset=True
    if bev: m=o.modifiers.new('b','BEVEL'); m.width=bev; m.segments=seg; m.limit_method='ANGLE'; m.angle_limit=rad(ang)
    o.modifiers.new('w','WEIGHTED_NORMAL'); return o
class Limb:
    def __init__(s,bvh,h,t,ref,rmax=.2,n=64):
        s.b=bvh; s.h=V(h); s.t=V(t); s.L=(s.t-s.h).length; s.w=(s.t-s.h)/s.L; r=V(ref); s.u=(r-s.w*r.dot(s.w)).normalized(); s.v=s.w.cross(s.u); s.n=n; s.rmax=rmax; s.c={}
    def raw(s,k):
        k=round(k,3)
        if k in s.c: return s.c[k]
        c=s.h+s.w*(k*s.L); out=[]
        for i in range(s.n):
            a=2*pi*i/s.n; q=s.b.ray_cast(c,s.u*cos(a)+s.v*sin(a),s.rmax); out.append(q[3] if q[0] else s.rmax)
        for _ in range(5): out=[(out[i-1]+2*out[i]+out[(i+1)%s.n])/4 for i in range(s.n)]
        m=sum(out)/s.n; s.c[k]=[lerp(r,m,.4) for r in out]; return s.c[k]
    def at(s,k,deg,off=0):
        a=rad(deg); q=(a/(2*pi)*s.n)%s.n; r=s.raw(k); i=int(q); d=lerp(r[i%s.n],r[(i+1)%s.n],q-i); return s.h+s.w*(k*s.L)+(s.u*cos(a)+s.v*sin(a))*(d+off)
    def band(s,name,k0,k1,o0,o1,mat,a0=-180,a1=180,rows=9,bulge=0,crest=0,cw=26,rim=.0035,thick=.006,wave=0,cut=None):
        full=a1-a0>=359; cols=72 if full else max(8,int(72*(a1-a0)/360)); vs=[]; fs=[]; f=[j/(rows-1) for j in range(rows)]
        if rim: f=sorted(set(f+[.05,.1,.9,.95]))
        for q in f:
            for i in range(cols if full else cols+1):
                d=a0+(a1-a0)*i/cols; k=lerp(k0,k1,q)
                if cut: k+=cut(q,d)
                o=lerp(o0,o1,q)+bulge*sin(pi*q)+crest*max(0,1-abs((d+180)%360-180)/cw)+wave*sin(rad(d)*12)
                if rim: o+=rim*(max(0,1-q/.08)+max(0,1-(1-q)/.08))
                vs.append(s.at(k,d,o))
        w=cols if full else cols+1
        for j in range(len(f)-1):
            for i in range(cols): a=j*w+i; b=j*w+(i+1)%w; fs.append((a,b,b+w,a+w))
        return hard(mesh(name,vs,fs,mat),thick)
def ball(name,c,r,mat,sx=1,sy=1,sz=1,rot=None,seg=32,cut=None):
    vs=[]; fs=[]; m=seg//2
    for j in range(m+1):
        for i in range(seg):
            a=2*pi*i/seg; b=pi*j/m; p=V((sin(b)*cos(a)*sx,sin(b)*sin(a)*sy,cos(b)*sz))*r
            if cut: p=cut(p,a,b)
            vs.append((rot@p if rot else p)+V(c))
    for j in range(m):
        for i in range(seg): a=j*seg+i; b=j*seg+(i+1)%seg; fs.append((a,a+seg,b+seg,b))
    return mesh(name,vs,fs,mat)
def rivets(name,pts,r,mat):
    vs=[]; fs=[]
    for p in pts:
        n=len(vs)
        for j in range(4):
            for i in range(8): a=2*pi*i/8; b=pi*j/3; vs.append(V(p)+V((sin(b)*cos(a),sin(b)*sin(a),cos(b)))*r)
        for j in range(3):
            for i in range(8): a=n+j*8+i; b=n+j*8+(i+1)%8; fs.append((a,a+8,b+8,b))
    return mesh(name,vs,fs,mat)
def box(name,c,s,mat,rot=None,bev=.004,taper=(1,1)):
    vs=[]
    for z in (-1,1):
        for x,y in ((-1,-1),(1,-1),(1,1),(-1,1)):
            p=V((x*s[0]/2*(taper[0] if z>0 else 1),y*s[1]/2*(taper[1] if z>0 else 1),z*s[2]/2)); vs.append((rot@p if rot else p)+V(c))
    return hard(mesh(name,vs,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat),0,bev,3)
def capsule(name,a,b,ra,rb,mat,flat=1,ref=(0,0,1),seg=16):
    a=V(a); b=V(b); w=(b-a).normalized(); u=V(ref); u=(u-w*u.dot(w)).normalized(); v=w.cross(u); vs=[]; fs=[]; rows=[(-.9,.35),(-.5,.8),(0,1),(1,1),(1.5,.8),(1.9,.35)]; L=(b-a).length
    for q,k in rows:
        r=lerp(ra,rb,clamp(q)); z=clamp(q)*L+(min(0,q)*ra*.8 if q<0 else max(0,q-1)*rb*.8)
        for i in range(seg): t=2*pi*i/seg; vs.append(a+w*z+u*cos(t)*r*k+v*sin(t)*r*k*flat)
    for j in range(len(rows)-1):
        for i in range(seg): p=j*seg+i; q=j*seg+(i+1)%seg; fs.append((p,q,q+seg,p+seg))
    fs+= [tuple(reversed(range(seg))),tuple(range((len(rows)-1)*seg,len(rows)*seg))]
    return mesh(name,vs,fs,mat)
# What hangs on him was shaped on an upright-measured pose (chest bent 40 degrees, head 9); this carries a point from there to where that bone is now
WAS={'chest':((0,-.105,.8362),40),'head':((0,-.3827,1.1632),9)}
def carry(rig,n):
    b=rig.pose.bones[n]; o,d=WAS[n]; R=(rig.matrix_world@b.matrix).to_3x3()@b.bone.matrix_local.to_3x3().inverted(); R.normalize(); Q=R@M.Rotation(rad(-d),3,'X'); h=rig.matrix_world@b.head; return (lambda p:h+Q@(V(p)-V(o))),Q
# ---- materials
def mat(name,col,metal=0,rough=.5,**o):
    m=bpy.data.materials.get(name)
    if m: return m
    m=bpy.data.materials.new(name); m.use_nodes=True; N=m.node_tree; b=N.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Metallic'].default_value=metal; b.inputs['Roughness'].default_value=rough
    if o.get('emit'): b.inputs['Emission Color'].default_value=(*o['emit'],1); b.inputs['Emission Strength'].default_value=o.get('power',1)
    if o.get('sheen'): b.inputs['Sheen Weight'].default_value=o['sheen']; b.inputs['Sheen Roughness'].default_value=.4; b.inputs['Sheen Tint'].default_value=(*o.get('tint',(1,1,1)),1)
    def add(t,**k):
        n=N.nodes.new(t)
        for a,v in k.items(): setattr(n,a,v)
        return n
    if o.get('worn'): # brighter, smoother edges; stains and fine scratches
        g=add('ShaderNodeNewGeometry'); r=add('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.50; r.color_ramp.elements[1].position=.56; N.links.new(g.outputs['Pointiness'],r.inputs[0])
        tc=add('ShaderNodeTexCoord'); n1=add('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value=o.get('scale',9); n1.inputs['Detail'].default_value=8; n1.inputs['Roughness'].default_value=.68; N.links.new(tc.outputs['Object'],n1.inputs['Vector'])
        mx=add('ShaderNodeMix',data_type='RGBA'); mx.inputs[6].default_value=(*[c*.42 for c in col],1); mx.inputs[7].default_value=(*col,1); N.links.new(n1.outputs['Fac'],mx.inputs[0])
        m2=add('ShaderNodeMix',data_type='RGBA'); m2.inputs[7].default_value=(*[min(1,c*1.9+.08) for c in col],1); N.links.new(mx.outputs[2],m2.inputs[6]); k=add('ShaderNodeMath',operation='MULTIPLY'); k.inputs[1].default_value=o['worn']; N.links.new(r.outputs[0],k.inputs[0]); N.links.new(k.outputs[0],m2.inputs[0]); N.links.new(m2.outputs[2],b.inputs['Base Color'])
        mr=add('ShaderNodeMapRange'); mr.inputs[1].default_value=.3; mr.inputs[2].default_value=.75; mr.inputs[3].default_value=rough*1.45; mr.inputs[4].default_value=rough*.7; N.links.new(n1.outputs['Fac'],mr.inputs[0]); N.links.new(mr.outputs[0],b.inputs['Roughness'])
    if o.get('bump'):
        tc=add('ShaderNodeTexCoord'); n=add('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=o.get('bscale',60); n.inputs['Detail'].default_value=6; N.links.new(tc.outputs['Object'],n.inputs['Vector']); bp=add('ShaderNodeBump'); bp.inputs['Strength'].default_value=o['bump']; bp.inputs['Distance'].default_value=o.get('dist',.004); N.links.new(n.outputs['Fac'],bp.inputs['Height']); N.links.new(bp.outputs[0],b.inputs['Normal'])
    return m
def stuff():
    return dict(mail=mat('mail',(.17,.18,.19),1,.45,bump=1,bscale=95,dist=.006),plate=mat('plate',(.045,.12,.060),.6,.42,worn=.6,bump=.2,bscale=60),dusk=mat('dusk',(.008,.030,.017),0,.86,sheen=.25,tint=(.3,.7,.45),bump=.3,bscale=200,dist=.0015),steel=mat('steel',(.30,.315,.34),1,.30,worn=.75,bump=.12,bscale=26,dist=.002),dark=mat('dark',(.10,.105,.12),1,.42,worn=.5),gold=mat('gold',(.72,.44,.13),1,.30,worn=.5),
      wool=mat('wool',(.022,.105,.046),0,.85,sheen=.35,tint=(.25,.7,.42),bump=.25,bscale=220,dist=.0015),tunic=mat('tunic',(.018,.085,.040),0,.82,sheen=.3,tint=(.3,.8,.5),bump=.25,bscale=260,dist=.0012),leather=mat('leather',(.045,.022,.012),0,.5,worn=.4,bump=.3,bscale=50),void=mat('void',(.002,.003,.002),0,1),eye=mat('eye',(0,0,0),0,1,emit=(.35,1,.5),power=6))
