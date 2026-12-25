# What hangs in the air of the hall: glow round the windows, gold light beside them, green-blue haze before the walls, and the sparks on the floor. Added to the light groups after rendering
import bpy,numpy as np
from cam import W,H,OFF,CX
G=('winL','winR','rune','lamp')
def picture(p,raw=False):
    i=bpy.data.images.load(p,check_existing=True); a=np.empty(len(i.pixels),np.float32); i.pixels.foreach_get(a); w,h=i.size; a=a.reshape(h,w,4)[::-1,:,:3]
    return a if raw else np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
def blur(a,r): # softened by r points, in both directions
    if a.ndim==3: return np.stack([blur(a[...,k],r) for k in range(a.shape[2])],-1)
    n=int(3*r); k=np.exp(-.5*(np.arange(-n,n+1)/r)**2); k/=k.sum()
    for ax in (0,1):
        q=np.pad(a,[(n,n) if ax==i else (0,0) for i in (0,1)],mode='edge'); m=1<<int(np.ceil(np.log2(q.shape[ax]+len(k)))); f=np.fft.irfft(np.fft.rfft(q,m,axis=ax)*np.fft.rfft(k,m).reshape((-1,1) if ax==0 else (1,-1)),m,axis=ax); a=np.take(f,range(2*n,2*n+a.shape[ax]),axis=ax)
    return a.astype(np.float32)
def resize(a,h,w):
    y=np.clip((np.arange(h)+.5)*a.shape[0]/h-.5,0,a.shape[0]-1); x=np.clip((np.arange(w)+.5)*a.shape[1]/w-.5,0,a.shape[1]-1); y0=y.astype(int); x0=x.astype(int); y1=np.minimum(y0+1,a.shape[0]-1); x1=np.minimum(x0+1,a.shape[1]-1); s=(slice(None),)*0+(None,)*(a.ndim-2); fy=(y-y0).reshape((-1,1)+(1,)*(a.ndim-2)); fx=(x-x0).reshape((1,-1)+(1,)*(a.ndim-2))
    return (a[y0][:,x0]*(1-fx)+a[y0][:,x1]*fx)*(1-fy)+(a[y1][:,x0]*(1-fx)+a[y1][:,x1]*fx)*fy
def smooth(a,b,v): t=np.clip((v-a)/(b-a),0,1); return t*t*(3-2*t)
def field(x,y,seed): # slow noise from a small random grid
    g=np.random.default_rng(seed).random((64,64)); i=np.floor(x).astype(int); j=np.floor(y).astype(int); u=x-i; v=y-j; u=u*u*(3-2*u); v=v*v*(3-2*v); p=lambda a,b:g[b%64,a%64]
    return (p(i,j)*(1-u)+p(i+1,j)*u)*(1-v)+(p(i,j+1)*(1-u)+p(i+1,j+1)*u)*v
def air(d,S,emp=False): # emp: the emperor's hall, where the air is white and gold and the stone is bright
    h,w=d['b_z'].shape; k=w/W; Y,X=np.mgrid[0:h,0:w]; Y=(Y+.5)/k; X=(X+.5)/k-OFF; far=smooth(10.2,12.6,d['b_z']); c=lambda *v:np.array(v,np.float32)
    lit=np.clip(blur(d['lit'],1.1)*3.2,0,1); shade=lit+(1-lit)*np.clip(d['b_ao']*1.12,0,1)**1.4; him=np.clip(d['f_ao']*1.15,0,1)**np.where(d['who']>.5,.8,1.5) # shadow in every crease; glass and gold shine by themselves
    for g in G: d['b_'+g]=d['b_'+g]*shade[...,None]; d['f_'+g]=d['f_'+g]*him[...,None]
    stone=(.55+.9*field(X/23,Y/7,12)*field(X/5,Y/2.2,13))*(1-lit)*(np.where(Y>1024,.13,.20) if emp else np.where(Y>1024,.046,.066)) # the sun on the steps and the floor: leads, throne and Doom drawn in shadow
    if emp:
        for g in G[:2]: d['s_'+g]=d['s_'+g].mean(-1,keepdims=True)*c(1.1,1.02,.92)
    for g,a in zip(G[:2]+('lamp',),(1,1,.62*np.exp(-((X-CX)/330)**4))): d['b_'+g]+=d['s_'+g]*(stone*a*np.clip(d['b_ao']*1.1,0,1))[...,None]*(1 if emp else c(1,.90,.66))
    for g,s in (('winL',-1),('winR',1)):
        x=(X-CX)*s; b=d['b_'+g]; win=np.minimum(b,3)*((d['b_z']>16.9)&(np.abs(x-153)<62))[...,None] # x: to the side, from the middle
        wide=resize(blur(resize(win,h//4,w//4),24*k),h,w); mid=resize(blur(resize(win,h//2,w//2),5.5*k),h,w)
        streak=.62+.76*field(np.arctan2(Y-262,x-120)*9+20,np.hypot(Y-262,x-120)/260,3)
        gold=np.exp(-((x-198)/46)**2-((Y-268)/80)**2)*.25+np.exp(-((x-225)/85)**2-((Y-300)/115)**2)*.055*streak
        ray=np.exp(-(((Y-275)-(x-200)*.16)/62)**2)*smooth(150,205,x)*np.exp(-np.maximum(x-205,0)/85)*.11*streak
        n=field(X/70+9,Y/150,5)*.6+field(X/26,Y/60,6)*.4; teal=np.exp(-((x-262)/92)**2)*smooth(300,640,Y)*(1-smooth(820,905,Y))*(.45+1.0*n)*.052+np.exp(-((x-330)/330)**2)*smooth(250,760,Y)*(1-smooth(820,930,Y))*.010*(.3+1.4*n)+smooth(60,420,Y)*(1-smooth(560,720,Y))*np.exp(-(x/190)**2)*.0045*(.5+n)
        d['b_'+g]=b+mid*.09+wide*c(1,.84,.46)*(.13*smooth(75,150,x)*(.35+.65*far)+.02)[...,None]+(gold+ray)[...,None]*(c(1,.80,.46) if emp else c(1,.71,.19))*(.25+.75*far[...,None])+teal[...,None]*(c(.34,.37,.42) if emp else c(.20,.88,.70))*(.3+.7*far[...,None])
    sp=resize(picture(S+'/art/out/sparks.png'),round(308*k),w); sp=sp.max(-1,keepdims=True)*c(1,.60,.17) if emp else sp; d['b_rune'][h-sp.shape[0]:]+=sp*1.3
    n=field(X/9,Y/16,8)*.5+field(X/3.2,Y/5,9)*.5; col=np.exp(-((X-CX-2)/9.5)**4)*smooth(1085,1150,Y)*(1-.45*smooth(1230,1300,Y))*(.25+1.3*n*n)*(.3 if emp else 1); d['b_lamp']+=(col*.15)[...,None]*c(1,.66,.18); d['b_rune']+=(col*.05)[...,None]*(c(1,.7,.2) if emp else c(.6,1,.12)) # the strip, mirrored in the floor
    return d
def aces(x): return np.clip((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1)
def save(a,p): # a: 0 to 1, as shown
    h,w=a.shape[:2]; i=bpy.data.images.new('o',w,h); b=np.ones((h,w,4),np.float32); b[...,:3]=a[::-1] if a.ndim==3 else np.repeat(a[::-1,:,None],3,2); i.pixels.foreach_set(b.ravel()); i.filepath_raw=p; i.file_format='PNG'; i.save(); print(p.split('/')[-1],w,h)
