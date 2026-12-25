# The coronation: Doom's hall becomes the emperor's, every part in its own time. args: MODE(film|maps) width samples fps first last step S. Needs hall-final.blend and hall-emperor.blend (hall.py -save)
# Both halls stand in one scene. White breaks out under Doom's throne (bw = 1: floor, walls, windows, throne): the green flares up before it and is gone, the emperor's marble stays behind it. The white climbs Doom himself too and sets as marble around him; golden cracks run through it, it bursts, and the emperor sits inside (shell.py). His throne rises out of the floor
import bpy,sys,os,math,re,time,numpy as np
S=sys.argv[-1]; MODE,WID,SAMP,FPS,F0,F1,STEP=sys.argv[-8],*[int(v) for v in sys.argv[-7:-1]]; PART=os.environ.get('PART'); sys.path.insert(0,S+'/blender')
from kit import *; import cam; from cam import W,H,CAMY,CAMZ,CX,at
bpy.ops.wm.open_mainfile(filepath=S+'/blender/hall-emperor.blend'); sc=cam.gpu(SAMP); D=bpy.data.objects
B=[o for o in D if o.type in ('MESH','CURVE')]; BL=[o for o in D if o.type=='LIGHT']; BM=set(bpy.data.materials)
with bpy.data.libraries.load(S+'/blender/hall-final.blend') as (src,dst): dst.objects=[n for n in src.objects if n!='eye']
AO=[o for o in dst.objects if o and o.type in ('MESH','CURVE')]; AL=[o for o in dst.objects if o and o.type=='LIGHT']; AM=set(bpy.data.materials)-BM
for o in AO+AL: sc.collection.objects.link(o)
name=lambda o:re.sub(r'\.\d{3}$','',o.name) if o in ASET else o.name
ASET=set(AO+AL); bpy.context.view_layer.update(); EYE=V((0,CAMY,CAMZ))
for o in AO: o.matrix_world=M.Translation(EYE)@M.Scale(1-.0004,4)@M.Translation(-EYE)@o.matrix_world # a hair nearer to the camera: the same picture, and always in front of its counterpart
# ---- when: seconds. T = bt + |x|*bk.x + (way from his feet)*bk.y + height*bk.z, then torn along the cells of each stone
G=bpy.data.node_groups.new('burn','ShaderNodeTree'); N=G.nodes; L=G.links.new
for n in ('Age','Edge','T','Heat','White','Flow'): G.interface.new_socket(n,in_out='OUTPUT',socket_type='NodeSocketFloat')
def m_(op,a,b=None,c=None):
    n=N.new('ShaderNodeMath'); n.operation=op
    for i,v in enumerate((a,b,c)):
        if v is None: continue
        if isinstance(v,(int,float)): n.inputs[i].default_value=v
        else: L(v,n.inputs[i])
    return n.outputs[0]
def attr(n): a=N.new('ShaderNodeAttribute'); a.attribute_type='OBJECT'; a.attribute_name=n; return a
pos=N.new('ShaderNodeNewGeometry').outputs['Position']; sep=N.new('ShaderNodeSeparateXYZ'); L(pos,sep.inputs[0]); k=N.new('ShaderNodeSeparateXYZ'); L(attr('bk').outputs['Vector'],k.inputs[0])
ax=m_('ABSOLUTE',sep.outputs[0]); dy=m_('ADD',sep.outputs[1],.9); far=m_('SQRT',m_('ADD',m_('MULTIPLY',ax,ax),m_('MULTIPLY',dy,dy)))
sv=N.new('ShaderNodeVectorMath'); sv.operation='SCALE'; L(pos,sv.inputs[0]); L(attr('bs').outputs['Fac'],sv.inputs['Scale'])
nz=N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=2.2; nz.inputs['Detail'].default_value=5; L(sv.outputs[0],nz.inputs['Vector']) # cells with crooked edges
wv=N.new('ShaderNodeVectorMath'); wv.operation='MULTIPLY_ADD'; L(nz.outputs['Color'],wv.inputs[0]); wv.inputs[1].default_value=(.38,)*3; L(sv.outputs[0],wv.inputs[2])
v1=N.new('ShaderNodeTexVoronoi'); v1.inputs['Scale'].default_value=1; L(wv.outputs[0],v1.inputs['Vector']); v2=N.new('ShaderNodeTexVoronoi'); v2.feature='DISTANCE_TO_EDGE'; v2.inputs['Scale'].default_value=1; L(wv.outputs[0],v2.inputs['Vector']); edge=v2.outputs[0]
cell=N.new('ShaderNodeSeparateColor'); L(v1.outputs['Color'],cell.inputs[0]); bj=attr('bj').outputs['Fac']
T=m_('ADD',attr('bt').outputs['Fac'],m_('ADD',m_('MULTIPLY',ax,k.outputs[0]),m_('ADD',m_('MULTIPLY',far,k.outputs[1]),m_('MULTIPLY',sep.outputs[2],k.outputs[2]))))
T=m_('ADD',T,m_('MULTIPLY',bj,m_('ADD',cell.outputs[0],m_('ADD',m_('MULTIPLY',m_('MINIMUM',edge,.4),1.6),m_('MULTIPLY',nz.outputs['Fac'],.5)))))
# the hall ('bw'): no cells but one wave, which runs out over the floor and shoots up the walls in jets
def noise(k,detail):
    v=N.new('ShaderNodeVectorMath'); v.operation='MULTIPLY'; L(pos,v.inputs[0]); v.inputs[1].default_value=k; n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1; n.inputs['Detail'].default_value=detail; L(v.outputs[0],n.inputs['Vector']); return n.outputs['Fac']
dv=N.new('ShaderNodeVectorMath'); dv.operation='MULTIPLY'; L(pos,dv.inputs[0]); dv.inputs[1].default_value=(1.25,1.25,.30); dn=N.new('ShaderNodeTexVoronoi'); dn.feature='SMOOTH_F1'; dn.inputs['Scale'].default_value=1; dn.inputs['Smoothness'].default_value=.55; L(dv.outputs[0],dn.inputs['Vector']); drops=dn.outputs['Distance'] # round fronts, which grow together
white=attr('bw').outputs['Fac']; TW=m_('ADD',attr('bt').outputs['Fac'],m_('ADD',m_('MULTIPLY',ax,k.outputs[0]),m_('ADD',m_('MULTIPLY',far,k.outputs[1]),m_('MULTIPLY',sep.outputs[2],k.outputs[2]))))
TW=m_('ADD',TW,m_('ADD',m_('MULTIPLY',bj,drops),m_('MULTIPLY',noise((1.6,1.6,.9),1),.14)))
T=m_('ADD',m_('MULTIPLY',T,m_('SUBTRACT',1,white)),m_('MULTIPLY',TW,white))
now=N.new('ShaderNodeValue'); now.name='now'; go=N.new('NodeGroupOutput'); L(m_('SUBTRACT',now.outputs[0],T),go.inputs['Age']); L(edge,go.inputs['Edge']); L(T,go.inputs['T']); L(attr('heat').outputs['Fac'],go.inputs['Heat']); L(white,go.inputs['White'])
fv=N.new('ShaderNodeCombineXYZ'); [L(v,fv.inputs[i]) for i,v in enumerate((m_('MULTIPLY',sep.outputs[0],2.6),m_('MULTIPLY',sep.outputs[1],2.6),m_('MULTIPLY_ADD',sep.outputs[2],.42,m_('MULTIPLY',now.outputs[0],-1.9))))]; fn=N.new('ShaderNodeTexNoise'); fn.inputs['Scale'].default_value=1; fn.inputs['Detail'].default_value=4; fn.inputs['Distortion'].default_value=.9; L(fv.outputs[0],fn.inputs['Vector']); rr=N.new('ShaderNodeMapRange'); L(fn.outputs['Fac'],rr.inputs[0]); rr.inputs[1].default_value=.34; rr.inputs[2].default_value=.68; L(rr.outputs[0],go.inputs['Flow']) # streams inside it, rushing up
# ---- every material: gone or not yet there by its age, and how it glows meanwhile
MAPS=MODE=='maps'
def wrap(m,old):
    global N,L
    if not m.use_nodes or m.name.startswith('gobo') or m.get('done'): return
    m['done']=1; N=m.node_tree.nodes; L=m.node_tree.links.new; out=next((n for n in N if n.type=='OUTPUT_MATERIAL' and n.is_active_output),None)
    if not out or not out.inputs[0].links: return
    was=out.inputs[0].links[0].from_socket; g=N.new('ShaderNodeGroup'); g.node_tree=G; age,edge,T,heat,white,flow=g.outputs
    if MAPS: e=N.new('ShaderNodeEmission'); L(m_('DIVIDE',T,8),e.inputs[0]); L(e.outputs[0],out.inputs[0]); return
    def ramp(v,a,b): n=N.new('ShaderNodeMapRange'); n.interpolation_type='SMOOTHSTEP'; L(v,n.inputs[0]); n.inputs[1].default_value=a; n.inputs[2].default_value=b; return n.outputs[0]
    def glow(col,power): e=N.new('ShaderNodeEmission'); e.inputs[0].default_value=(*col,1); L(power,e.inputs[1]); return e.outputs[0]
    def color(c,i):
        if isinstance(c,tuple): i.default_value=(*c,1)
        else: L(c,i)
    def paint(base,h,emit): # wet and thick: h is how high it stands
        p=N.new('ShaderNodeBsdfPrincipled'); color(base,p.inputs['Base Color']); p.inputs['Roughness'].default_value=.10; p.inputs['Coat Weight'].default_value=1; p.inputs['Coat Roughness'].default_value=.03; u=N.new('ShaderNodeBump'); u.inputs['Distance'].default_value=.16; L(h,u.inputs['Height']); L(u.outputs[0],p.inputs['Normal']); L(u.outputs[0],p.inputs['Coat Normal'])
        p['mine']=1; e=N.new('ShaderNodeEmission'); color(base,e.inputs[0]); L(emit,e.inputs[1]); return add(p.outputs[0],e.outputs[0])
    def between(a,b,f): n=N.new('ShaderNodeMixShader'); L(f,n.inputs[0]); L(a,n.inputs[1]); L(b,n.inputs[2]); return n.outputs[0]
    def marbled(f): n=N.new('ShaderNodeMix'); n.data_type='RGBA'; L(f,n.inputs[0]); n.inputs[6].default_value=(.90,.90,.88,1); n.inputs[7].default_value=(.015,.36,.07,1); return n.outputs[2]
    def add(a,b): n=N.new('ShaderNodeAddShader'); L(a,n.inputs[0]); L(b,n.inputs[1]); return n.outputs[0]
    dark=m_('SUBTRACT',1,white); on=ramp(age,-.004,.004); clear=N.new('ShaderNodeBsdfTransparent').outputs[0]; mx=N.new('ShaderNodeMixShader'); L(on,mx.inputs[0])
    if old: # Doom's
        early=m_('MINIMUM',age,0); g_=m_('MULTIPLY',white,m_('MULTIPLY',m_('EXPONENT',m_('MULTIPLY',early,10)),m_('MULTIPLY_ADD',flow,.62,.06))); _=0 # the green flares up before the white
        torn=m_('MULTIPLY_ADD',flow,.10,m_('SUBTRACT',age,.05)); wet=m_('MULTIPLY',white,ramp(torn,-.115,-.10)); was=between(was,paint((.008,.30,.055),m_('ADD',ramp(torn,-.115,-.07),m_('MULTIPLY',flow,.35)),m_('MULTIPLY',wet,.10)),wet) # green, pushed on by the white
        L(add(was,glow((.02,1,.15),m_('MULTIPLY',g_,.45))),mx.inputs[1]); L(clear,mx.inputs[2])
    else: # the emperor's: he comes out of the shell glowing like gold, and cools
        h=m_('MULTIPLY',heat,dark); up=m_('SUBTRACT',ramp(age,0,.035),m_('MULTIPLY',ramp(age,.035,.16),.45)); wet=m_('MULTIPLY',white,m_('MAXIMUM',m_('SUBTRACT',1,ramp(age,.8,1.7)),ramp(heat,.08,.4))); fade=m_('EXPONENT',m_('MULTIPLY',m_('MAXIMUM',age,0),-2.2))
        was=between(was,paint(marbled(m_('MULTIPLY',ramp(flow,.50,.95),m_('MULTIPLY',fade,.9))),m_('ADD',up,m_('MULTIPLY',flow,m_('MULTIPLY_ADD',fade,.5,.06))),m_('MULTIPLY_ADD',fade,.17,.03)),wet)
        L(clear,mx.inputs[1]); L(add(was,glow((1,.60,.20),h)),mx.inputs[2])
    L(mx.outputs[0],out.inputs[0]); m.cycles.emission_sampling='AUTO' if m.name.startswith(('gL','gR')) else 'NONE'
for m in AM: wrap(m,True)
for m in BM: wrap(m,False)
bpy.data.materials['relief'].node_tree # ---- the wheel in the crown and in the back turns until it locks
RN=bpy.data.materials['relief'].node_tree; N=RN.nodes; L=RN.links.new; tex=next(n for n in N if n.type=='TEX_IMAGE'); uv=tex.inputs[0].links[0].from_socket; q=N.new('ShaderNodeSeparateXYZ'); L(uv,q.inputs[0]); VC=1-430/1536
x=m_('MULTIPLY',m_('SUBTRACT',q.outputs[0],.5),512); y=m_('MULTIPLY',m_('SUBTRACT',q.outputs[1],VC),1536); r=m_('SQRT',m_('ADD',m_('MULTIPLY',x,x),m_('MULTIPLY',y,y))); spin=N.new('ShaderNodeValue'); an=m_('MULTIPLY',spin.outputs[0],m_('LESS_THAN',r,204)); c_,s_=m_('COSINE',an),m_('SINE',an)
cb=N.new('ShaderNodeCombineXYZ'); L(m_('ADD',m_('DIVIDE',m_('SUBTRACT',m_('MULTIPLY',x,c_),m_('MULTIPLY',y,s_)),512),.5),cb.inputs[0]); L(m_('ADD',m_('DIVIDE',m_('ADD',m_('MULTIPLY',x,s_),m_('MULTIPLY',y,c_)),1536),VC),cb.inputs[1]); L(cb.outputs[0],tex.inputs[0])
# ---- whose clock is whose
HD=1.4; HIM=set(bpy.data.collections['him'].objects); HIMA=set(next(c for c in bpy.data.collections if c.name.startswith('him.')).objects); R=random.Random(4)
def clock(o,t,k,cells,torn,white=0): o['bt']=float(t); o['bk']=[float(v) for v in k]; o['bs']=float(cells); o['bj']=float(torn); o['heat']=0.0; o['bw']=float(white)
COVER,SET,CRACK,BURST_=1.64,2.85,3.55,4.55 # Doom: when the white begins to climb him, sets as marble, cracks, bursts
BANG,RUN,CLIMB=.92,.105,.062 # the white: when it breaks out, seconds a metre over the floor, and up; highest behind his throne
WALL=(.062,RUN*.8,CLIMB)
middle=lambda o:sum((o.matrix_world@V(c) for c in o.bound_box),V())/8
RISE=[]; LEAP=[]; CAPE=[]; GLOW=[]
def ease(u,back=0): u=clamp(u); return 1+(back+1)*(u-1)**3+back*(u-1)**2
for o in AO+B:
    n=name(o); b=o not in ASET; him=o in HIM or o in HIMA
    if n.startswith('gobo'): continue
    if b and (g:=next((g for p,g in ((r'(beam|beamg|bl|br)0$','b0'),(r'(beam|beamg|bl|br)1$','b1'),(r'(spire|sp)0$','s0'),(r'(spire|sp)1$','s1'),(r'(crown|crownedge|crownin|crownrim|ray\d+)$','crown'),(r'(back|backgold|bt|bk\d|bo\d)$','back')) if re.match(p,n)),None)): # beams thrust up like swords, then the crown
        a,e={'b0':(at(CX-64,735,14),at(CX-152,428,14)),'b1':(at(CX+64,735,14),at(CX+152,428,14)),'s0':(at(CX-104,760,14.9),at(CX-196,500,14.9)),'s1':(at(CX+104,760,14.9),at(CX+196,500,14.9)),'crown':(V((0,0,0)),V((0,0,5.6))),'back':(V((0,0,0)),V((0,0,2.5)))}[g]; t,d={'b0':(1.62,.42),'b1':(1.76,.42),'s0':(1.92,.40),'s1':(2.04,.40),'back':(1.72,.45),'crown':(2.25,.62)}[g]
        clock(o,-99,(0,0,0),4,0,1); RISE.append((o,o.matrix_world.copy(),(a-e)*1.12,t,d))
    elif n.startswith(('cape','fur','lining')): clock(o,-99,(0,0,0),5,0); CAPE.append(o)
    elif him and b: clock(o,BURST_-.03,(0,0,0),7,0); GLOW.append(o)
    elif him: clock(o,*((COVER-.50,(0,0,.36)) if MAPS else (3.05,(0,0,0))),7,0)
    elif re.match(r'(floor|gold\d|rim[\d]|cross|slab\d|step|led|edge\d)',n): clock(o,BANG,(0,RUN,CLIMB),1,.16,1)
    elif re.match(r'(hanging|thread|plate|strip|pl\d|pm|pn|wing|side\d)',n): clock(o,BANG,WALL,1,.45,1)
    elif re.match(r'(glass|arch)',n): clock(o,BANG,WALL,1,.45,1)
    elif re.match(r'(seat|base|low|ledge|arm|brace|head|h\d|hs|curl|hf|spike|boss|drape|lg)',n): clock(o,BANG+.2,(0,RUN,CLIMB),1,.10,1)
    else: clock(o,BANG,WALL,1,.55,1) # walls, shafts, frames
    if re.match(r'slab\d',n): LEAP.append((o,o.matrix_world.copy(),middle(o),BANG+RUN*math.hypot(middle(o).x,middle(o).y+.9)))
# stones that jump out of the floor as the wave passes
SH=[]
for i in range(0):
    a=R.uniform(-1.45,1.45); d=R.uniform(2.0,8.0); c=V((d*sin(a),-.9-d*cos(a),0)); r=R.uniform(.025,.11); vs=[V((R.uniform(-1,1),R.uniform(-1,1),R.uniform(-.55,.55)))*r for _ in range(7)]
    import bmesh; bm=bmesh.new(); [bm.verts.new(v) for v in vs]; bmesh.ops.convex_hull(bm,input=bm.verts); me=bpy.data.meshes.new('sh'); bm.to_mesh(me); bm.free(); me.materials.append(bpy.data.materials['steps']); o=link(D.new(f'shard{i}',me)); clock(o,-99,(0,0,0),4,0,1); SH.append((o,c,BANG+RUN*d,R.uniform(.7,2.9),V((sin(a),-cos(a),0))*R.uniform(.1,1.1),V((R.uniform(-1,1),R.uniform(-1,1),R.uniform(-1,1))).normalized(),R.uniform(4,14)))
# ---- the cape pours along the way it will lie
NU,NV=120,110; CD={}
for o in CAPE: a=np.empty(len(o.data.vertices)*3,np.float32); o.data.vertices.foreach_get('co',a); CD[o.name]=a.reshape(-1,3)
def cape(t):
    g=ease((t-BURST_-.03)/.95)**1.1; show=g>.03; calm=clamp((t-5.3)/.55)
    for o in CAPE:
        o.hide_render=not show or (o.name.startswith('lining') and g<.5)
        if not show: continue
        sd=o.name.rstrip('h')[-1]; Q=CD['cape'+sd].reshape(NV,NU,3); j=np.arange(NV)/(NV-1); w=j*g*(NV-1); i0=np.minimum(w.astype(int),NV-2); f=(w-i0)[:,None,None]; P=Q[i0]*(1-f)+Q[i0+1]*f # each thread is still on its way
        u=np.sin(np.pi*np.arange(NU)/(NU-1))[None,:]; amp=(1-calm)*np.sin(np.pi*np.clip(j,0,1)**.8)[:,None]*(.25+.75*u); wave=np.sin(j[:,None]*9-t*15+np.arange(NU)[None,:]*.05)*.045+.16*(1-g); s=1 if sd=='L' else -1
        P=P+np.stack([s*amp*wave*.6,-amp*wave*.9,amp*wave*.7],-1); d=P-Q; a=CD[o.name]; n=len(a); ix=np.arange(n)
        if o.name.startswith('cape'): a=P.reshape(-1,3)
        elif o.name.startswith('lining'): a=a+d[24+ix//40,0]
        else: i=ix//(78 if o.name.endswith('h') else 14); a=a+(d[i,0] if o.name.startswith('furI') else d[-1,i] if o.name.startswith('furH') else d[38+i,-1])
        o.data.vertices.foreach_set('co',a.astype(np.float32).ravel()); o.data.update()
# ---- light
def smooth(a,b,t): t=clamp((t-a)/(b-a)); return t*t*(3-2*t)
WEIGHT={'winL':.80,'winR':.80,'rune':.70,'lamp':.62}
for o in AL+BL: o['e']=o.data.energy*WEIGHT.get(o.lightgroup,.62)
SHINE=[] # what shines by itself, by its share
for o in AO+B:
    if MAPS or not o.lightgroup or name(o).startswith('gobo'): continue
    for m in o.data.materials:
        for n in m.node_tree.nodes:
            if n.type in ('EMISSION','BSDF_PRINCIPLED') and not n.get('mine'):
                i=n.inputs['Strength' if n.type=='EMISSION' else 'Emission Strength']
                if i.links or not i.default_value: continue
                n['mine']=1; SHINE.append((i,i.default_value*WEIGHT[o.lightgroup],m in AM,'eye' if m.name.startswith('eye') else 'win' if m.name[:2] in ('gL','gR','gs') else 'led'))
        m.node_tree.update_tag()
GOLD=(1,.66,.26); PURE=(1,.95,.86); LAMPS=[]
def lamp(n,r=.35,col=(1,1,1)): l=bpy.data.lights.new(n,'POINT'); l.shadow_soft_size=r; l.color=col; o=link(D.new(n,l)); o.visible_glossy=False; o.visible_camera=False; LAMPS.append(o); return o
RING=[(lamp(f'ring{i}',.35,PURE),a) for i,a in enumerate((-1.35,-.8,-.27,.27,.8,1.35))]; WALLS=[(lamp(f'climb{i}',.6,PURE),x,y,e) for i,(x,y,e) in enumerate(((-3.0,1.0,46),(3.0,1.0,46),(-4.6,-1.6,36),(4.6,-1.6,36)))]; VEIL=lamp('veil',.5,PURE); BODY=[lamp('bodyL',.25,GOLD),lamp('bodyR',.25,GOLD)]; CORE=lamp('core',.12,GOLD); BURST=lamp('burst',.3,PURE); CROWN=lamp('crownfire',.4,PURE)
KEYS=[]; SKEYS=[]; SHC=bpy.data.collections.new('shell'); WET=bpy.data.collections.new('wet'); [WET.objects.link(o) for o in B if o not in HIM] # shine on what is wet, not on Doom's hall
for n,p,q,size,e in (('keyL',(-5.5,-8.5,8.5),(0,0,2.5),2.2,420),('keyR',(4.8,-6.5,10),(0,1,4),1.4,260),('shellL',(-3.6,-5.5,6.2),(0,0,2.3),.9,95),('shellR',(3.4,-3.2,4.4),(0,0,2.3),.5,40)):
    l=bpy.data.lights.new(n,'AREA'); l.size=size; l.color=(1,.98,.94); o=link(D.new(n,l)); o.location=p; o.rotation_euler=(V(q)-V(p)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; (SKEYS if n[0]=='s' else KEYS).append((o,e)); LAMPS.append(o); o.light_linking.receiver_collection=SHC if n[0]=='s' else WET
TICKS=[3.55,3.76,3.94,4.09,4.21,4.31,4.39,4.46] # the cracks jump, faster and faster (HITS in backdrop.js)
def glowing(t): return sum(smooth(a,a+.05,t) for a in TICKS)/len(TICKS)*(1+.12*sin(t*60)) if t<BURST_ else 0
def put(o,p,e): o.location=p; o.data.energy=max(0,e); o.hide_render=e<=.01
def light(t):
    hush=1-.40*smooth(.05,.80,t); a=hush+(.0)*smooth(1,2,t); fin=math.exp(-max(0,t-BURST_)*2.4)*smooth(BURST_-.04,BURST_+.02,t)
    room=smooth(1.45,2.9,t); low=smooth(1.1,2.3,t)
    for o in AL:
        n=name(o); k=a*(1-(low if n.startswith(('front','green','seat','strip')) else room)); 
        if o.light_linking.receiver_collection in HISA: k=.35+.65*hush if t<3 else .35+.65*hush
        put_e(o,k)
    for o in BL:
        n=o.name; his=o.light_linking.receiver_collection==HISB
        k=(1 if his else low if n.startswith(('front','green','seat')) else room)*(1+2.2*fin*(1 if n.startswith(('sun','sky','top','rim','crown','wash')) else .35)); put_e(o,k)
    for i,e,old,kind in SHINE:
        if kind=='eye': i.default_value=e*(1+7*smooth(.35,.75,t)*(1-smooth(1.1,1.8,t))+14*smooth(1.75,2.0,t) if old else 1+9*math.exp(-abs(t-BURST_-.15)*3)) # they flare before the first spark, once more before they drown, and at the end
        else: i.default_value=e*(a if old else 1+2.4*fin)
    env=lambda a,b,c,d:smooth(a,b,t)*(1-smooth(c,d,t))
    r=max(.6,(t-BANG-.05)/RUN)
    for o,q in RING: put(o,(r*sin(q),-.9-r*cos(q),.30 if r>2.2 else 1.6-.5*r),13*env(.92,1.05,1.6,2.3))
    for o,x,y,e in WALLS: put(o,(x,y,.4+max(0,(t-1.45)/CLIMB)),e*.6*env(1.4,1.65,2.4,3.1))
    put(VEIL,(0,1.0,1.8+max(0,(t-1.2)/CLIMB)),22*env(1.1,1.3,2.0,2.7))
    for o,s in zip(BODY,(-1,1)): put(o,(s*.95,-1.35,2.3),7*glowing(t))
    put(CORE,(0,.02,2.25) if t<BURST_ else (0,-1.5,2.35),30*glowing(t) if t<BURST_ else 75*math.exp(-(t-BURST_)*3.4))
    for o,e in KEYS: put(o,o.location,e*env(.95,1.25,2.3,3.2))
    for o,e in SKEYS: put(o,o.location,e*env(1.7,2.1,BURST_+.7,BURST_+1.4))
    put(BURST,(0,-1.9,1.75),90*env(.88,.93,.97,1.6)); put(CROWN,(0,.6,3.4),45*env(2.2,2.5,2.7,3.5))
# ---- the liquid itself (liquid.py)
PAINT=bpy.data.materials.new('paint'); PAINT.use_nodes=True; N=PAINT.node_tree.nodes; L=PAINT.node_tree.links.new; p=N['Principled BSDF']; p.inputs['Roughness'].default_value=.08; p.inputs['Coat Weight'].default_value=1; p.inputs['Coat Roughness'].default_value=.02; g=N.new('ShaderNodeGroup'); g.node_tree=G; n=N.new('ShaderNodeMix'); n.data_type='RGBA'; n.inputs[6].default_value=(.90,.90,.88,1); n.inputs[7].default_value=(.015,.36,.07,1); q=N.new('ShaderNodeMapRange'); L(g.outputs['Flow'],q.inputs[0]); q.inputs[1].default_value=.55; q.inputs[2].default_value=.95; GREEN=q.inputs[4]; L(q.outputs[0],n.inputs[0]); L(n.outputs[2],p.inputs['Base Color']); L(n.outputs[2],p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value=.12
LIQ=link(D.new('liquid',bpy.data.meshes.new('liquid'))); WET.objects.link(LIQ)
def liquid(t):
    i=1+round((t-BANG)*48); f=S+'/blender/out/'+os.environ.get('LIQ','liquid')+f'/{i:04d}.npz'; old=LIQ.data; LIQ.hide_render=i<1 or not os.path.exists(f)
    if LIQ.hide_render: return
    z=np.load(f); v,k=z['v'],z['t']; me=bpy.data.meshes.new('liquid'); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.ravel()); me.loops.add(k.size); me.loops.foreach_set('vertex_index',k.ravel()); me.polygons.add(len(k)); me.polygons.foreach_set('loop_start',np.arange(0,k.size,3,dtype=np.int32)); me.polygons.foreach_set('use_smooth',np.ones(len(k),bool)); me.update(calc_edges=True); me.materials.append(PAINT); LIQ.data=me; bpy.data.meshes.remove(old)
    LIQ.location.z=-1.4*smooth(2.45,3.25,t)**2; GREEN.default_value=.9*(1-smooth(BANG+.5,BANG+1.5,t)) # in the end it sinks into the floor: marble
exec(open(S+'/blender/shellplay.py').read())
HISA=[c for c in bpy.data.collections if c.name.startswith('him.')]; HISB=bpy.data.collections['him']
def put_e(o,k): o.data.energy=o['e']*max(0,k); o.hide_render=k<=.002 or name(o)=='skyC'
def gone(o,t): # nothing of it to see: leave it out
    if o['bt']<-50: return False
    k=o['bk']; ps=[o.matrix_world@V(c) for c in o.bound_box]; f=[math.hypot(p.x,p.y+.9) for p in ps]; xs=[abs(p.x) for p in ps]; zs=[p.z for p in ps]; near=0 if min(p.x for p in ps)<0<max(p.x for p in ps) else min(xs)
    lo=o['bt']+near*k[0]+(0 if k[1] and len(o.data.vertices if o.type=='MESH' else [0]*9)<5 else min(f)*k[1]*.7)+min(zs)*k[2]; hi=o['bt']+max(xs)*k[0]+max(f)*k[1]+max(zs)*k[2]+o['bj']*2.2; return t>hi+.05 if o in ASET else t<lo-.05
def heat(o,h):
    h=round(h,3)
    if abs(o['heat']-h)>.0005: o['heat']=h; o.update_tag()
def pose(t):
    now.outputs[0].default_value=t; spin.outputs[0].default_value=9*(1-ease((t-3.2)/1.5))
    for o in AO+B:
        if 'bt' in o and o['bt']>-50: o.hide_render=gone(o,t)
    for o in GLOW: heat(o,1.5*math.exp(-max(0,t-BURST_)*3.0))
    for o,m,off,t0,d in RISE: u=(t-t0)/d; o.hide_render=u<=0; o.matrix_world=M.Translation(off*(1-ease(u,1.3)))@m; heat(o,.9*math.exp(-max(0,t-t0)*2.6)*(u>0))
    for o,m,c,t0 in LEAP:
        u=clamp((t-t0)/.85); d=V((c.x,c.y+.9,0)).normalized(); o.matrix_world=M.Translation(c+V((0,0,.34*4*u*(1-u))))@M.Rotation(.55*sin(2*pi*u)*(1-u),4,V((-d.y,d.x,0)))@M.Translation(-c)@m
    for o,c,t0,v,go_,ax,an in SH: # thrown up, fall back, sink away
        u=t-t0; z=v*u*2.0-4.9*u*u; o.hide_render=not(0<u and z>-.12); o.matrix_world=M.Translation(c+go_*u+V((0,0,z)))@M.Rotation(an*u,4,ax); heat(o,1.4*math.exp(-u*3))
    cape(t); light(t); liquid(t); shell(t)
c=sc.camera; sc.render.film_transparent=False; sc.render.resolution_x=WID; sc.render.resolution_y=round(WID*H/W); y=sc.cycles; y.max_bounces=5; y.diffuse_bounces=2; y.glossy_bounces=3; y.transparent_max_bounces=14; y.sample_clamp_indirect=3; y.sample_clamp_direct=12; y.use_adaptive_sampling=True; y.adaptive_threshold=.03; sc.render.use_persistent_data=False
y.use_denoising=True; y.denoiser='OPENIMAGEDENOISE'; y.denoising_use_gpu=True; y.denoising_input_passes='RGB_ALBEDO_NORMAL'; y.denoising_prefilter='FAST'; sc.use_nodes=False; sc.view_settings.view_transform='Raw'; sc.view_settings.look='None'
sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_mode='RGB'; sc.render.image_settings.color_depth='16'; sc.render.image_settings.exr_codec='DWAA'
X0=430 # left of this the hall lies in the dark, under the menu: not rendered
sc.render.use_border=sc.render.use_crop_to_border=not MAPS; sc.render.border_min_x=X0/W; sc.render.border_max_x=1; sc.render.border_min_y=0; sc.render.border_max_y=1
if PART: x,y_,w,h=[float(v) for v in PART.split(',')]; sc.render.border_min_x=x/W; sc.render.border_max_x=(x+w)/W; sc.render.border_min_y=1-(y_+h)/H; sc.render.border_max_y=1-y_/H # a closer look
OUT=S+'/blender/out/'+('look/' if PART else 'film/'); os.makedirs(OUT,exist_ok=True)
for o in D: 
    if name(o).startswith('gobo'): o.visible_camera=False
if MAPS: SHELL.hide_render=True
if MAPS: # when each spot burns: Doom's things as they stand, then the emperor's
    y.use_denoising=False; y.max_bounces=0; pose(6.4)
    for o,m,off,t0,d in RISE: o['bt']=t0+d
    for o in CAPE: o['bt']=BURST_+.5
    for part in 'ab':
        for o in AO+B: o.hide_render=(o in ASET)!=(part=='a') or name(o).startswith('gobo')
        for o,*_ in SH: o.hide_render=True
        for o in AL+BL+LAMPS: o.hide_render=True
        sc.render.filepath=OUT+f'when-{part}.exr'; bpy.ops.render.render(write_still=True); print('map',part)
else:
    order=[int(v) for v in os.environ['FR'].split()] if 'FR' in os.environ else list(range(F0,F1+1,STEP)) if STEP else [f for a,b in ((0,8),(4,8),(2,4),(1,2)) for f in range(F0+a,F1+1,b)] # step 0: a rough film first, then the frames between
    for f in order:
        if not STEP and os.path.exists(OUT+f'{WID}-{f:04d}.exr'): continue
        t0=time.time(); pose(f/FPS); t1=time.time(); sc.render.filepath=OUT+f'{WID}-{f:04d}.exr'; bpy.ops.render.render(write_still=True); print('frame',f,round(f/FPS,2),'pose',round(t1-t0,1),'render',round(time.time()-t1,1),flush=True)
