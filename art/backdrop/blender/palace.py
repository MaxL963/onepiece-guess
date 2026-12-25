# The emperor's hall: Doom's own hall (hall.py) in white marble and gold, so that both lie exactly over each other. room() swaps stone and throne before the lights are set, light() turns the lamps to white and gold
import bpy,math
from kit import *; from cam import at,CX,CAMY
from math import pi
def marble(name,base,vein,scale,rough,gold=0.0):
    m=bpy.data.materials.new(name); m.use_nodes=True; N=m.node_tree; L=N.links.new; b=N.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=rough; g=N.nodes.new('ShaderNodeNewGeometry')
    def noise(sc,det,dis,off):
        p=N.nodes.new('ShaderNodeMapping'); p.inputs['Scale'].default_value=(sc,sc,sc*.62); p.inputs['Location'].default_value=(off,off*.7,off*.3); p.inputs['Rotation'].default_value=(.5,.3,.6); n=N.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1; n.inputs['Detail'].default_value=det; n.inputs['Roughness'].default_value=.62; n.inputs['Distortion'].default_value=dis; L(g.outputs['Position'],p.inputs[0]); L(p.outputs[0],n.inputs['Vector']); return n.outputs['Fac']
    def veins(f,wide): # thin lines where the noise passes its middle
        a=N.nodes.new('ShaderNodeMath'); a.operation='SUBTRACT'; a.inputs[1].default_value=.5; L(f,a.inputs[0]); c=N.nodes.new('ShaderNodeMath'); c.operation='ABSOLUTE'; L(a.outputs[0],c.inputs[0]); r=N.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value=0; r.inputs[2].default_value=wide; r.inputs[3].default_value=1; r.inputs[4].default_value=0; r.interpolation_type='SMOOTHSTEP'; L(c.outputs[0],r.inputs[0]); return r.outputs[0]
    def mix(a,col,f,k):
        x=N.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; q=N.nodes.new('ShaderNodeMath'); q.operation='MULTIPLY'; q.inputs[1].default_value=k; L(f,q.inputs[0]); L(q.outputs[0],x.inputs[0]); x.inputs[7].default_value=(*col,1)
        if isinstance(a,tuple): x.inputs[6].default_value=(*a,1)
        else: L(a,x.inputs[6])
        return x.outputs[2]
    c=mix(base,tuple(v*.62 for v in base),noise(scale*.8,6,.6,3),.75); c=mix(c,vein,veins(noise(scale,9,1.3,0),.035),.85); c=mix(c,vein,veins(noise(scale*2.7,8,1.0,7),.022),.55)
    if gold: c=mix(c,(.55,.33,.10),veins(noise(scale*.7,8,1.6,12),.020),gold)
    L(c,b.inputs['Base Color']); return m
def relief(name,box): # the painted relief on gold; box: what part of the reference it covers
    m=mat(name,(.78,.47,.13),1,.30); N=m.node_tree; L=N.links.new; b=N.nodes['Principled BSDF']; g=N.nodes.new('ShaderNodeUVMap'); t=N.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(ART+'relief.png',check_existing=True); L(g.outputs[0],t.inputs[0]); r=N.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.22; e[1].position=.75; e[0].color=(.24,.125,.032,1); e[1].color=(.92,.62,.24,1); L(t.outputs[0],r.inputs[0]); L(r.outputs[0],b.inputs['Base Color']); u=N.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value=1; u.inputs['Distance'].default_value=.05; L(t.outputs[0],u.inputs['Height']); L(u.outputs[0],b.inputs['Normal']); return m
def room(g):
    global ART
    D=bpy.data.objects; ART=g['ART']; slab,line,other,shape,box=g['slab'],g['line'],g['other'],g['shape'],g['box']; front=set(D)-g['BEFORE']
    for o in list(D):
        if o.name.startswith(('hanging','thread','strip','plate','pl0','pl1','pm','pn','wing','side','head','h1','h2','h3','hs','curl','hf','spike','boss','arch')) and o.name not in ('hood','hoodin') and o not in g['DOOM']: front.discard(o); D.remove(o)
    WHITE=marble('white',(.62,.61,.60),(.13,.13,.15),1.5,.30,.5); STEP=marble('steps',(.56,.53,.50),(.12,.10,.10),1.2,.24,.6); GREY=marble('grey',(.46,.46,.48),(.07,.07,.09),2.2,.28,.25); GOLD=mat('richgold',(.74,.43,.14),1,.27,worn=.4,scale=5,bump=.12,bscale=18,dist=.004); FLOOR=marble('whitefloor',(.30,.29,.29),(.05,.05,.06),.8,.10,.7)
    for a,b in (('DAIS',STEP),('WALL',WHITE),('COL',WHITE),('THR',GREY),('BR',GOLD),('GOLD',GOLD),('SLB',STEP),('FL',FLOOR)): g[a].user_remap(b)
    bpy.data.materials['inlay'].user_remap(GOLD)
    for n in ('gL','gR'): # the glass: warm white, its leads gilded
        N=bpy.data.materials[n].node_tree; t=next(x for x in N.nodes if x.type=='TEX_IMAGE'); to=[l.to_socket for l in t.outputs[0].links]; r=N.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.03; e[0].color=(.20,.105,.022,1); e[1].position=.60; e[1].color=(1,.93,.78,1); k=e.new(.16); k.color=(.50,.40,.26,1); N.links.new(t.outputs[0],r.inputs[0])
        for s in to: N.links.new(r.outputs[0],s)
    base=set(D); T0=lambda P:[(CX+x,y) for x,y in P]
    # behind the throne: a pillar of marble with gold up its middle, a crown of gold, beams of marble that open like a V
    slab('shaft',T0([(-60,-60),(60,-60),(60,850),(-60,850)]),15.2,.4,WHITE,.02); slab('band',T0([(-17,-60),(17,-60),(17,500),(-17,500)]),15.0,.2,GOLD,.02)
    CROWN=[(-40,850),(-40,640),(-98,474),(-66,418),(0,396),(66,418),(98,474),(40,640),(40,850)]; OLD=mat('oldgold',(.36,.20,.06),1,.36,worn=.6,scale=4,bump=.3,bscale=14,dist=.006); slab('crown',T0(CROWN),14.5,.3,OLD,.03); line('crownedge',T0(CROWN),14.48,.030,GOLD,True); [line(f'ray{s}{i}',T0([(s*a,b),(s*c,560)]),14.48,.016,GOLD) for s in (-1,1) for i,(a,b,c) in enumerate(((14,526,14),(34,526,30),(54,526,42)))]; shape('crownin',T0([(-58,524),(-78,474),(-55,435),(0,416),(55,435),(78,474),(58,524)]),14.46,relief('relief',None),'',(CX-60,369,CX+60,729)); line('crownrim',T0([(-58,524),(-78,474),(-55,435),(0,416),(55,435),(78,474),(58,524)]),14.44,.035,GOLD,True)
    p=[(CX-31,557),(CX+31,557),(CX+35,770),(CX-35,770)]; slab('back',[(CX-43,551),(CX+43,551),(CX+48,790),(CX-48,790)],13.0,.24,WHITE,.02); shape('backgold',p,12.97,relief('relief',None),'',(CX-35,557,CX+35,557+210)); 
    for s in (0,1):
        M_=other if s else (lambda q:q); X=lambda P:M_(T0(P))
        slab(f'beam{s}',X([(-64,735),(-152,428),(-120,414),(-46,690),(-46,735)]),14.0,.42,GREY,.03); slab(f'beamg{s}',X([(-152,428),(-120,414),(-116,430),(-148,445)]),13.97,.46,GOLD,.02); line(f'bl{s}',X([(-66,735),(-154,428)]),13.98,.030,GOLD); line(f'br{s}',X([(-46,690),(-119,416)]),13.98,.022,GOLD)
        slab(f'spire{s}',X([(-104,760),(-196,500),(-176,488),(-84,730),(-84,760)]),14.9,.35,WHITE,.03); line(f'sp{s}',X([(-105,760),(-197,500)]),14.88,.020,GOLD)
        line(f'bk{s}',X([(-32,554),(-36,772)]),12.95,.022,GOLD); line(f'bo{s}',X([(-43,551),(-48,790)]),12.98,.018,GOLD); line(f'sh{s}',X([(-50,-60),(-50,560)]),15.18,.030,GOLD)
        # wide panels of marble in gold frames beside the windows
        for i,(a,b) in enumerate(((-206,-226),(-262,-272))): line(f'frame{s}{i}',X([(a,-60),(b,860)]),15.2-.9*i,.045,GOLD)
    line('bt',T0([(-43,551),(43,551)]),12.98,.024,GOLD)
    for n,P,s in (('L',g['LW'],1),('R',g['RW'],-1)): # plain gold round the windows
        A=[(P[1][0],-14)]+g['smoothed'](P[1:])[4:]
        for k,(d,z,r,m) in enumerate(((1,16.9,.060,GOLD),(8,16.6,.085,WHITE),(17,16.2,.050,GOLD),(27,15.8,.10,WHITE))): line(f'arch{n}{k}',g['outward'](A,d,s),z,r,m)
    for i in range(g['NS']): top=g['HD']-g['STEP']*i; f=CAMY+g['EDGE']-g['TREAD']*i; w=2.0 if i==0 else .86+.224*i; box(f'edge{i}',(0,f-.004,top-.028),(2*w,.020,.050),GOLD,bev=.004)
    for s in (0,1): # gold along the slabs of the throne and its arms
        M_=other if s else (lambda q:q); base|={line(f'lg{s}',M_([(271,823),(297,672),(338,672)]),12.58,.026,GOLD)}
    g['BEFORE'].clear(); g['BEFORE'].update(set(D)-front-{o for o in D if o.name.startswith('lg')})
    for o in front:
        if o.name.startswith(('arm','seat','base','ledge')): o.data.materials.clear(); o.data.materials.append(GOLD if not o.name.startswith(('armt',)) else WHITE)
WARM=(1,.93,.82); COOL=(.86,.92,1)
def light(area):
    for o in bpy.data.objects:
        if o.type!='LIGHT': continue
        l=o.data; n=o.name; l.energy*=.48; l.color=WARM
        if n.startswith('wash'): l.energy*=.8; l.color=COOL if n[-1] in '23' else WARM
        if n.startswith(('under','green')): l.energy*=.5; l.color=(1,.66,.26)
        if n.startswith(('sideL','sideR','fill','warm')): l.energy*=3.4; l.color=(.95,.97,1) # he himself, lighter and cooler than his hall
        if n.startswith('top'): l.energy*=.28
        if n.startswith('rim'): l.energy*=.55
        if n=='front': l.energy*=1.5
        if n=='seatlight': l.energy*=.5
        if n.startswith('sky'): l.color=(1,.92,.76)
    for x in (-1,1): k=area('crownlight',(x*2.6,-4.5,5.6),(0,1.6,4.2),1.2,30,(1,.90,.74),'lamp',46); k.visible_glossy=True # on the gold behind him
