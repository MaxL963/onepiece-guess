# ---- the marble around him (geometry: shell.py): climbs him as liquid, sets, cracks, bursts
Z=np.load(S+'/blender/out/shell.npz'); SV,SN,ST=Z['V'],Z['N'],Z['T']; PV,PN,PF,PK,PP,SEED=(Z[k] for k in ('PV','PN','PF','PK','PP','seeds')); RG=np.random.default_rng(11)
def waves(p,f,s): r=np.random.default_rng(s); return np.sin(p@(r.normal(size=(3,7))*np.array(f)[:,None])+r.random(7)*6.28).mean(1)
SM=[bpy.data.materials.new(n) for n in ('shell','shellgold')]; [setattr(m,'use_nodes',True) for m in SM]
def attribute(n): a=N.new('ShaderNodeAttribute'); a.attribute_name=n; return a
def mixed(f,a,b):
    n=N.new('ShaderNodeMix'); n.data_type='RGBA'; L(f,n.inputs[0])
    for i,c in ((6,a),(7,b)): L(c,n.inputs[i]) if not isinstance(c,tuple) else setattr(n.inputs[i],'default_value',(*c,1))
    return n.outputs[2]
def rng(v,a,b,c=0,d=1): n=N.new('ShaderNodeMapRange'); n.interpolation_type='SMOOTHSTEP'; L(v,n.inputs[0]); [setattr(n.inputs[i+1],'default_value',x) for i,x in enumerate((a,b,c,d))]; return n.outputs[0]
N=SM[0].node_tree.nodes; L=SM[0].node_tree.links.new; p=N['Principled BSDF']; out=N['Material Output']; age,hard,rest,edge_=attribute('age').outputs['Fac'],attribute('hard').outputs['Fac'],attribute('rest').outputs['Vector'],attribute('edge').outputs['Fac']
def veins(k,w,seed): t=N.new('ShaderNodeTexNoise'); t.noise_dimensions='4D'; t.inputs['W'].default_value=seed; t.inputs['Scale'].default_value=k; t.inputs['Detail'].default_value=5; t.inputs['Distortion'].default_value=1.1; L(rest,t.inputs['Vector']); return m_('MULTIPLY',hard,rng(m_('ABSOLUTE',m_('SUBTRACT',t.outputs['Fac'],.5)),0,w,1,0))
col=mixed(rng(age,.05,.20),(.015,.36,.07),(.90,.90,.88)); col=mixed(m_('MULTIPLY',veins(2.6,.030,1),.75),col,(.20,.21,.24)); col=mixed(m_('MULTIPLY',veins(4.5,.018,7),.6),col,(.62,.44,.18)); L(col,p.inputs['Base Color']); L(rng(hard,0,1,.07,.34),p.inputs['Roughness']); L(rng(hard,0,1,1,.25),p.inputs['Coat Weight']); p.inputs['Coat Roughness'].default_value=.03
e=N.new('ShaderNodeEmission'); L(col,e.inputs[0]); L(rng(hard,0,1,.12,.05),e.inputs[1]); e2=N.new('ShaderNodeEmission'); e2.inputs[0].default_value=(*GOLD,1); G1=N.new('ShaderNodeValue'); L(m_('MULTIPLY',m_('POWER',edge_,2),G1.outputs[0]),e2.inputs[1]); s1=N.new('ShaderNodeAddShader'); L(e.outputs[0],s1.inputs[0]); L(e2.outputs[0],s1.inputs[1]); s2=N.new('ShaderNodeAddShader'); L(p.outputs[0],s2.inputs[0]); L(s1.outputs[0],s2.inputs[1])
mx=N.new('ShaderNodeMixShader'); L(rng(age,-.002,.010),mx.inputs[0]); L(N.new('ShaderNodeBsdfTransparent').outputs[0],mx.inputs[1]); L(s2.outputs[0],mx.inputs[2]); L(mx.outputs[0],out.inputs[0])
N=SM[1].node_tree.nodes; L=SM[1].node_tree.links.new; p=N['Principled BSDF']; p.inputs['Base Color'].default_value=(.80,.78,.74,1); p.inputs['Roughness'].default_value=.6; p.inputs['Emission Color'].default_value=(1,.58,.17,1); G2=N.new('ShaderNodeValue'); L(G2.outputs[0],p.inputs['Emission Strength']); [setattr(m.cycles,'emission_sampling','NONE') for m in SM]
SHELL=link(D.new('shell',bpy.data.meshes.new('shell'))); SHELL['bt']=-99.0; WET.objects.link(SHELL); SHC.objects.link(SHELL); bpy.data.collections['him'].objects.link(SHELL)
def body(v,f,mat=None,normals=None,**at_):
    old=SHELL.data; me=bpy.data.meshes.new('shell'); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.astype(np.float32).ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index',f.astype(np.int32).ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.arange(0,f.size,3,dtype=np.int32)); me.polygons.foreach_set('use_smooth',np.ones(len(f),bool))
    for m in SM: me.materials.append(m)
    if mat is not None: me.polygons.foreach_set('material_index',mat.astype(np.int32))
    me.update(calc_edges=True)
    for k,a in at_.items(): x=me.attributes.new(k,'FLOAT_VECTOR' if a.ndim==2 else 'FLOAT','POINT'); x.data.foreach_set('vector' if a.ndim==2 else 'value',a.astype(np.float32).ravel())
    if normals is not None: me.normals_split_custom_set_from_vertices(normals.astype(np.float32).tolist())
    SHELL.data=me; bpy.data.meshes.remove(old)
ZN=(SV[:,2]-1.4)/1.75; FING=waves(SV,(13,13,2.2),3); TC=COVER+.62*np.clip(ZN,0,1.05)**.9+.22*FING; HARD=SET+.22*ZN+.10*waves(SV,(5,5,5),4)
n_=len(SEED); half=len(PV)//2; cnt=np.bincount(PP[:half],minlength=n_); C_=np.stack([np.bincount(PP[:half],PV[:half,i],n_) for i in range(3)],1)/np.maximum(cnt,1)[:,None]; NM=np.stack([np.bincount(PP[:half],PN[:half,i],n_) for i in range(3)],1); NM/=np.linalg.norm(NM,axis=1)[:,None]+1e-9
HEART=np.array((.05,-.55,2.35)); q=np.linalg.norm(C_-HEART,axis=1)+.10*RG.random(n_); q=np.argsort(np.argsort(q))/n_; TICK=np.array(TICKS)[np.minimum((q*len(TICKS)).astype(int),len(TICKS)-1)] # from the heart outwards
EDGE=np.zeros(len(PV)); EDGE[np.unique(PF[PK==2])]=1; RIMV=EDGE.copy(); 
for _ in range(2): # the light of a crack falls on the stone beside it
    s_=np.zeros(len(PV)); c__=np.zeros(len(PV)); F_=PF[PK==0]; [(np.add.at(s_,F_[:,i],EDGE[F_[:,(i+1)%3]]+EDGE[F_[:,(i+2)%3]]),np.add.at(c__,F_[:,i],2)) for i in range(3)]; EDGE=np.maximum(RIMV,.62*s_/np.maximum(c__,1))
OUTW=C_-np.array((0,.15,0)); OUTW[:,2]=(C_[:,2]-2.0)*.55; OUTW/=np.linalg.norm(OUTW,axis=1)[:,None]; OUTW[:,1]-=.35; VEL=OUTW*RG.uniform(3.0,7.6,n_)[:,None]; VEL[:,2]+=RG.uniform(.4,3.6,n_); big=np.argsort(-cnt*(NM[:,1]<-.35)*(C_[:,2]>1.9))[:11]; VEL[big]=np.stack([np.linspace(-2.6,2.6,11)[RG.permutation(11)]*RG.uniform(.5,1,11),RG.uniform(-12,-8,11),RG.uniform(2.6,5.2,11)],1); # some right past the camera
BACK=NM[:,1]>.45; AXIS=RG.normal(size=(n_,3)); AXIS/=np.linalg.norm(AXIS,axis=1)[:,None]; OM=RG.uniform(2.5,11,n_)
NC=520; k_=RG.integers(half,size=NC); CR0=PV[k_]; CRV=PN[k_]*RG.uniform(1.5,8.5,NC)[:,None]+np.stack([RG.normal(0,.8,NC),RG.uniform(-2.2,.3,NC),RG.uniform(.2,3.6,NC)],1); CRT=RG.normal(size=(NC,4,3)); CRT=CRT/np.linalg.norm(CRT,axis=2)[...,None]*(RG.random(NC)**3*.030+.006)[:,None,None]; CRF=(np.arange(NC)[:,None,None]*4+np.array(((0,1,2),(0,3,1),(0,2,3),(1,3,2)))[None]).reshape(-1,3)
def slow(u): return 1.9*u if u<.11 else .209+.22*(u-.11) if u<.62 else .3212+.22*(u-.62)+1.0*(u-.62)**2 # flung out, held for a moment, let go
def turn(v,ax,an): c,s=np.cos(an)[:,None],np.sin(an)[:,None]; return v*c+np.cross(ax,v)*s+ax*(ax*v).sum(1)[:,None]*(1-c)
def shell(t):
    SHELL.hide_render=t<COVER-.35 or t>6.2
    if SHELL.hide_render: return
    if t<TICKS[0]:
        a=t-TC; lip=np.exp(-((a-.06)/.05)**2); wet=1-np.clip((t-HARD)/.30,0,1); run=np.sin(SV[:,2]*24+t*13+5*FING)*np.exp(-np.maximum(a,0)*1.6)*wet; off=-.034+.034*np.clip(a/.11,0,1)**.6+.026*lip*(a>-.05)+.007*run*(a>0); f=ST[(a[ST]>-.04).any(1)]
        body(SV+SN*off[:,None],f,age=a,hard=1-wet,rest=SV,edge=np.zeros(len(SV))); return
    g=np.array([smooth(a,a+.045,t) for a in TICK])*(.55+.45*smooth(3.6,4.5,t)); sw=smooth(4.44,BURST_,t); u=max(0,t-BURST_); w=slow(u); P=PP; k=(1-.085*g)[P][:,None]; v=(PV-C_[P])*k; nn=PN
    if u>0: an=(OM*w)[P]; v=turn(v,AXIS[P],an); nn=turn(PN,AXIS[P],an)
    c=C_+NM*(.012*g+.035*sw)[:,None]+VEL*w; c[:,2]-=4.9*w*w; v=v+c[P]; keep=np.ones(n_,bool) if u<=0 else ~BACK&(c[:,2]>-.4); fk=keep[P[PF[:,0]]]; F,K=PF[fk],(PK[fk]>0 if u<=0 else PK[fk]==2).astype(int); A=np.ones(len(v)); R_=PV; E_=EDGE*g[P]
    if u>0: cc=CR0+CRV*w; cc[:,2]-=4.9*w*w; x=(cc[:,None]+CRT).reshape(-1,3); F=np.concatenate([F,CRF+len(v)]); K=np.concatenate([K,np.repeat(np.arange(NC)%5==0,4).astype(int)]); v=np.concatenate([v,x]); nn=np.concatenate([nn,CRT.reshape(-1,3)/np.linalg.norm(CRT.reshape(-1,3),axis=1)[:,None]]); A=np.ones(len(v)); R_=np.concatenate([PV,x]); E_=np.concatenate([E_,np.zeros(len(x))])
    G2.outputs[0].default_value=(2.4+5*glowing(t)+7*sw) if u<=0 else 9*math.exp(-u*4.2); G1.outputs[0].default_value=.25+.45*glowing(t)+1.0*sw if u<=0 else 1.2*math.exp(-u*4)
    body(v,F,K,nn,age=A,hard=A,rest=R_,edge=E_)
