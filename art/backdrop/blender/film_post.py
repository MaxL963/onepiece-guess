# film_post.py WID first last step S : the frames of film.py, brought to the exact look of the page's own pictures at both ends (mix.py), as pictures for the video. Also the map of when each spot burns
import bpy,sys,os,numpy as np
S=sys.argv[-1]; WID,F0,F1,STEP=[int(v) for v in sys.argv[-5:-1]]; sys.path.insert(0,S+'/blender'); from air import *; from cam import BOX
HGT=round(WID*H/W); IN=S+'/blender/out/film/'; OUT=S+'/blender/out/png/'; os.makedirs(OUT,exist_ok=True); k=(.80,.80,.70,.62); CACHE=S+f'/blender/out/ends-{WID}.npz'
def grab(p):
    i=bpy.data.images.load(p); i.colorspace_settings.name='Non-Color'; w,h=i.size; b=np.empty(w*h*i.channels,np.float32); i.pixels.foreach_get(b); b=b.reshape(h,w,i.channels)[::-1,:,:3]; bpy.data.images.remove(i); return b
def neutral(n):
    d=air(dict(np.load(S+f'/blender/out/{n}-all.npz')),S,n.startswith('emperor')); b=sum(d['b_'+g]*w for g,w in zip(G,k)); h,w=b.shape[:2]; q=w/W; f=sum(d['f_'+g]*w for g,w in zip(G,k)); a=np.clip(d['alpha'],0,1)[...,None]
    x,y,bw,bh=[round(v*q) for v in BOX]; b[y:y+bh,x:x+bw]=b[y:y+bh,x:x+bw]*(1-resize(a,bh,bw))+resize(f,bh,bw); return resize(b,HGT,WID).astype(np.float32)
if not os.path.exists(CACHE):
    a,b=neutral('final'),neutral('emperor'); ta,tb=grab(IN+'when-a.exr')[...,0]*8,grab(IN+'when-b.exr')[...,0]*8; np.savez(CACHE,a=a,b=b,ta=ta,tb=tb)
    save(np.clip((resize(ta,654,870)-.8)/5.2,0,1),S+'/art/out/when.png'); print('burns from',ta[ta>.1].min(),'to',ta.max(),tb.max())
z=np.load(CACHE); A,B,TA,TB=z['a'],z['b'],z['ta'][...,None],z['tb'][...,None]; r0,r1=grab(IN+f'{WID}-0000.exr'),grab(IN+f'{WID}-{int(os.environ.get("END",300)):04d}.exr'); X=WID-r0.shape[1]; seam=smooth(0,round(110*WID/W),np.arange(r0.shape[1]))[None,:,None]
DA,DB=A[:,X:]-r0,B[:,X:]-r1
for f in range(F0,F1+1,STEP):
    p=OUT+f'{f:04d}.png'
    if not os.path.exists(IN+f'{WID}-{f:04d}.exr') or os.path.exists(p): continue
    t=f/48; hush=1-.40*float(smooth(.05,.80,np.float32(t))); wa=1-smooth(TA-.35,TA+.05,t); wb=smooth(TB,TB+.7,t); ends=A*hush*wa+B*wb*(1-wa)
    c=ends.copy(); c[:,X:]=ends[:,X:]*(1-seam)+(grab(IN+f'{WID}-{f:04d}.exr')+DA*hush*wa[:,X:]+DB*wb[:,X:])*seam
    a=np.clip(c/4,0,1)**(1/2.4); i=bpy.data.images.new('o',WID,HGT); b=np.ones((HGT,WID,4),np.float32); b[...,:3]=a[::-1]; i.pixels.foreach_set(b.ravel()); i.filepath_raw=p; i.file_format='PNG'; i.save(); bpy.data.images.remove(i)
print('done',F0,F1)
