# encode.py NAME S : the hall's lights, the throne's lights with outline and depth as one sheet of 3 by 2, and a small sheet: hall depth, his outline, his outline blurred
import bpy,sys,numpy as np
S=sys.argv[-1]; NAME=sys.argv[-2]; d=np.load(S+f'/blender/out/{NAME}-all.npz'); OUT=S+'/art/out/'; G=('winL','winR','rune','lamp'); BOX=(804,4,512,480)
def put(a,n):
    h,w=a.shape[:2]; i=bpy.data.images.new(n,w,h); b=np.ones((h,w,4),np.float32); b[...,:3]=a[::-1] if a.ndim==3 else np.repeat(a[::-1,:,None],3,2); i.pixels.foreach_set(b.ravel()); i.filepath_raw=OUT+n+'.png'; i.file_format='PNG'; i.save(); print(n,w,h)
def pack(a,m): return np.clip(a/m,0,1)**(1/2.4)
for g,m in zip(G,(4,4,2,2)): a=d['b_'+g]; print(g,'99.9%',round(float(np.percentile(a,99.9)),2),'of',m); put(pack(a,m),'m-'+g)
def shrink(a,k): h,w=a.shape; h//=k; w//=k; return a[:h*k,:w*k].reshape(h,k,w,k).mean((1,3))
def grow(a,h,w): y=np.clip((np.arange(h)+.5)*a.shape[0]/h-.5,0,a.shape[0]-1); x=np.clip((np.arange(w)+.5)*a.shape[1]/w-.5,0,a.shape[1]-1); y0=y.astype(int); x0=x.astype(int); y1=np.minimum(y0+1,a.shape[0]-1); x1=np.minimum(x0+1,a.shape[1]-1); fy=(y-y0)[:,None]; fx=(x-x0)[None]; return (a[y0][:,x0]*(1-fx)+a[y0][:,x1]*fx)*(1-fy)+(a[y1][:,x0]*(1-fx)+a[y1][:,x1]*fx)*fy
def blur(a,r):
    k=np.exp(-.5*(np.arange(-3*r,3*r+1)/r)**2); k/=k.sum(); f=lambda v:np.convolve(np.pad(v,3*r,mode='edge'),k,'valid'); return np.apply_along_axis(f,0,np.apply_along_axis(f,1,a))
def near(z): return (1/np.clip(z,6.4,30)-1/30)/(1/6.4-1/30)
def around(p): p=np.pad(p,1,mode='edge'); return [p[1+y:p.shape[0]-1+y,1+x:p.shape[1]-1+x] for y in (-1,0,1) for x in (-1,0,1)]
al=np.clip(d['alpha'],0,1); z=near(d['f_z'])*(al>.5); a4=shrink((al>.5).astype(np.float32),4); z4=shrink(z,4)/np.maximum(a4,1e-6); ok=(a4>.6).astype(np.float32); z4*=ok # the throne's depth, spread outward past its edge
for _ in range(120): n=sum(around(ok)); s=sum(around(z4*ok)); f=(ok==0)&(n>0); z4[f]=(s/np.maximum(n,1))[f]; ok[f]=1
h,w=al.shape; print('sheet of',w,h,'his depth',round(float(np.median(z[d['who']>.5])),4))
for g,m in zip(G,(3,3,2,3)): print('front',g,'99.9%',round(float(np.percentile(d['f_'+g],99.9)),2),'of',m)
c=lambda a:np.repeat(a[...,None],3,2)
z4=grow(blur(z4,2),h,w); rim=np.zeros((h,w)); rim[12:-12,12:-12]=1; z4=z4*rim # a black rim, so that no neighbour on the sheet picks it up
put(np.concatenate([np.concatenate([pack(d['f_winL'],3),pack(d['f_winR'],3),pack(d['f_rune'],2)],1),np.concatenate([pack(d['f_lamp'],3),c(al),c(z4)],1)],0),'m-him')
D=grow(near(d['b_z']),380,720); G2=D.copy()
for _ in range(2): G2=np.max(around(G2),0)
W=np.zeros((380,720)); x,y,bw,bh=[v//2 for v in BOX]; W[y:y+bh,x:x+bw]=grow(blur((d['who']>.5).astype(np.float32),2),bh,bw); soft=blur(W,13); soft/=soft.max(); put(np.concatenate([blur(G2,1),W,soft],0),'m-aux')
