# mix.py NAME winL winR rune lamp S : both layers with the lights added together
import bpy,sys,numpy as np
S=sys.argv[-1]; k=[float(v) for v in sys.argv[-5:-1]]; NAME=sys.argv[-6]; d=np.load(S+f'/blender/out/{NAME}-all.npz'); G=('winL','winR','rune','lamp')
def aces(x): return np.clip((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1)
def put(a,n):
    o=aces(a); o=np.where(o<=.0031308,o*12.92,1.055*np.power(np.maximum(o,1e-6),1/2.4)-.055); h,w,_=a.shape; i=bpy.data.images.new(n,w,h); b=np.ones((h,w,4),np.float32); b[...,:3]=o[::-1]; i.pixels.foreach_set(b.ravel()); i.filepath_raw=S+f'/art/out/{n}.png'; i.file_format='PNG'; i.save(); print(n,w,h)
put(sum(d['b_'+g]*w for g,w in zip(G,k)),NAME+'-b'); put(sum(d['f_'+g]*w for g,w in zip(G,k))+(1-np.clip(d['alpha'],0,1))[...,None]*np.array([.25,.05,.35]),NAME+'-f')
