# encode.py NAME S : the hall's lights, the throne's lights with outline and depth as one sheet of 3 by 2, and a small sheet: hall depth, his outline, his outline blurred
import bpy,sys,numpy as np
S=sys.argv[-1]; NAME=sys.argv[-2]; sys.path.insert(0,S+'/blender'); from air import *; from cam import BOX
d=air(dict(np.load(S+f'/blender/out/{NAME}-all.npz')),S,NAME.startswith('emperor')); OUT=S+'/art/out/'; EMP=NAME.startswith('emperor'); put=lambda a,n:save(a,OUT+('e' if EMP else 'm')+n+'.png')
def pack(a,m): return np.clip(a/m,0,1)**(1/2.4)
for g,m in zip(G,(3,3,2,2)): a=d['b_'+g]; print(g,'99.9%',round(float(np.percentile(a,99.9)),2),'of',m); put(pack(a,m),'-'+g)
def shrink(a,k): h,w=a.shape; h//=k; w//=k; return a[:h*k,:w*k].reshape(h,k,w,k).mean((1,3))
def near(z): return (1/np.clip(z,4.4,30)-1/30)/(1/4.4-1/30)
def around(p): p=np.pad(p,1,mode='edge'); return [p[1+y:p.shape[0]-1+y,1+x:p.shape[1]-1+x] for y in (-1,0,1) for x in (-1,0,1)]
al=np.clip(d['alpha'],0,1); z=near(d['f_z'])*(al>.5); a4=shrink((al>.5).astype(np.float32),4); z4=shrink(z,4)/np.maximum(a4,1e-6); ok=(a4>.6).astype(np.float32); z4*=ok # the throne's depth, spread outward past its edge
for _ in range(120): n=sum(around(ok)); s=sum(around(z4*ok)); f=(ok==0)&(n>0); z4[f]=(s/np.maximum(n,1))[f]; ok[f]=1
h,w=al.shape; print('sheet of',w,h,'his depth',round(float(np.median(z[d['who']>.5])),4))
for g,m in zip(G,(3,3,2,3)): print('front',g,'99.9%',round(float(np.percentile(d['f_'+g],99.9)),2),'of',m)
c=lambda a:np.repeat(a[...,None],3,2)
z4=resize(blur(z4,2),h,w); rim=np.zeros((h,w)); rim[12:-12,12:-12]=1; z4=z4*rim # a black rim, so that no neighbour on the sheet picks it up
put(np.concatenate([np.concatenate([pack(d['f_winL'],3),pack(d['f_winR'],3),pack(d['f_rune'],2)],1),np.concatenate([pack(d['f_lamp'],3),c(al),c(z4)],1)],0),'-him')
D=resize(near(d['b_z']),H//2,W//2); G2=D.copy()
for _ in range(2): G2=np.max(around(G2),0)
P=np.zeros((H//2,W//2)); x,y,bw,bh=[v//2 for v in BOX]; P[y:y+bh,x:x+bw]=resize(blur((d['who']>.5).astype(np.float32),2),bh,bw); soft=blur(P,8); soft/=soft.max(); put(np.concatenate([blur(G2,1),P,soft],0),'-aux')
