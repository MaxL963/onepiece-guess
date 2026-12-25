# mix.py NAME winL winR rune lamp S : the hall with him in it, as the page puts it together
import bpy,sys,numpy as np
S=sys.argv[-1]; k=[float(v) for v in sys.argv[-5:-1]]; NAME=sys.argv[-6]; sys.path.insert(0,S+'/blender'); from air import *; from cam import BOX
d=air(dict(np.load(S+f'/blender/out/{NAME}-all.npz')),S,NAME.startswith('emperor')); b=sum(d['b_'+g]*w for g,w in zip(G,k)); h,w=b.shape[:2]; q=w/W; f=sum(d['f_'+g]*w for g,w in zip(G,k)); a=np.clip(d['alpha'],0,1)[...,None]
x,y,bw,bh=[round(v*q) for v in BOX]; b[y:y+bh,x:x+bw]=b[y:y+bh,x:x+bw]*(1-resize(a,bh,bw))+resize(f,bh,bw); save(aces(b)**(1/2.2),S+f'/art/out/{NAME}.png')
