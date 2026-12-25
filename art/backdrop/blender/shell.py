# The marble that grows over Doom and bursts off the emperor (film.py). args: S. Writes out/shell.npz: one smooth skin around both of them, and the same skin broken into thick pieces
import bpy,sys,os,time,numpy as np
S=sys.argv[-1]; t0=time.time(); bpy.ops.wm.open_mainfile(filepath=S+'/blender/hall-emperor.blend'); sc=bpy.context.scene; D=bpy.data
new=[o for o in D.collections['him'].objects if o.type in ('MESH','CURVE') and not o.name.startswith(('cape','fur','lining'))]
with D.libraries.load(S+'/blender/hall-final.blend') as (a,b): b.collections=[c for c in a.collections if c=='him']
old=[o for o in b.collections[0].objects if o.type in ('MESH','CURVE')]
for o in old: sc.collection.objects.link(o)
bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); P=[];F=[];n=0
for o in new+old:
    e=o.evaluated_get(dg); m=e.to_mesh(); k=len(m.vertices)
    if not k: continue
    v=np.empty(k*3,np.float32); m.vertices.foreach_get('co',v); w=np.array(o.matrix_world); v=v.reshape(-1,3)@w[:3,:3].T+w[:3,3]; m.calc_loop_triangles(); f=np.empty(len(m.loop_triangles)*3,np.int32); m.loop_triangles.foreach_get('vertices',f); P.append(v); F.append(f.reshape(-1,3)+n); n+=k; e.to_mesh_clear()
P=np.concatenate(P); F=np.concatenate(F); print('parts',len(new),len(old),'points',n,'from',P.min(0).round(2),'to',P.max(0).round(2))
# a grid of what is inside: every part drawn into it as points, thickened, then smoothed; its surface is the skin
h=.0135; lo=P.min(0)-.14; dim=np.ceil((P.max(0)+.14-lo)/h).astype(int); g=np.zeros(dim,np.float32); R=np.random.default_rng(5)
a,b_,c=P[F[:,0]],P[F[:,1]],P[F[:,2]]; ar=np.linalg.norm(np.cross(b_-a,c-a),axis=1)/2; cnt=np.minimum(np.ceil(ar/(h*h)*3).astype(int)+1,4000); idx=np.repeat(np.arange(len(F)),cnt); u=np.sqrt(R.random(len(idx)))[:,None]; v=R.random(len(idx))[:,None]; q=a[idx]*(1-u)+b_[idx]*(u*(1-v))+c[idx]*(u*v); i=((q-lo)/h).astype(int); g[i[:,0],i[:,1],i[:,2]]=1
def blur(g,s):
    r=int(s*3+1); k=np.exp(-np.arange(-r,r+1)**2/(2*s*s)); k/=k.sum()
    for ax in range(3): p=[(0,0)]*3; p[ax]=(r,r); b=np.pad(g,p); g=sum(k[j]*np.take(b,range(j,j+g.shape[ax]),ax) for j in range(2*r+1)).astype(np.float32)
    return g
def grow(m,n):
    for _ in range(n):
        o=m.copy()
        for ax in range(3): o|=np.roll(m,1,ax)|np.roll(m,-1,ax)
        m=o
    return m
full=grow(g>0,2); out=np.zeros_like(full); out[0]=out[-1]=out[:,0]=out[:,-1]=out[:,:,0]=out[:,:,-1]=True
while 1: # everything the outside cannot reach is inside
    n0=out.sum(); out=grow(out,8)&~full if False else out
    for _ in range(12): out=grow(out,1)&~full
    if out.sum()==n0: break
field=blur((~out).astype(np.float32),1.15)
# its surface by nets: one point in each cell the surface passes, one square for each edge it crosses
s=field>.5; c8=np.stack([field[(slice(x,-1 if x==0 else None),slice(y,-1 if y==0 else None),slice(z,-1 if z==0 else None))] for x in(0,1) for y in(0,1) for z in(0,1)]); b8=c8>.5; act=b8.any(0)&~b8.all(0); ids=-np.ones(act.shape,np.int32); ids[act]=np.arange(act.sum()); cn=np.array([(x,y,z) for x in(0,1) for y in(0,1) for z in(0,1)],float); acc=np.zeros((act.sum(),3)); num=np.zeros(act.sum()); C=c8[:,act]
for p in range(8):
    for r in range(p+1,8):
        if np.abs(cn[p]-cn[r]).sum()!=1: continue
        x=(C[p]>.5)!=(C[r]>.5); t=np.where(x,(.5-C[p])/np.where(x,C[r]-C[p],1),0); acc+=np.where(x[:,None],cn[p]+(cn[r]-cn[p])*t[:,None],0); num+=x
V=lo+h*(np.argwhere(act)+.5+acc/num[:,None]); Q=[]
for ax in range(3):
    a1,a2=[(1,2),(2,0),(0,1)][ax]; A=np.take(s,range(0,s.shape[ax]-1),ax); B=np.take(s,range(1,s.shape[ax]),ax); w=np.argwhere(A!=B); w=w[(w[:,a1]>0)&(w[:,a2]>0)&(w[:,a1]<act.shape[a1])&(w[:,a2]<act.shape[a2])]; ins=A[tuple(w.T)]; e1=np.eye(3,dtype=int)[a1]; e2=np.eye(3,dtype=int)[a2]; q=np.stack([ids[tuple((w-d).T)] for d in (e1+e2,e2,0*e1,e1)],1); q[~ins]=q[~ins][:,::-1]; Q.append(q)
Q=np.concatenate(Q); Q=Q[(Q>=0).all(1)]; T=np.concatenate([Q[:,[0,1,2]],Q[:,[0,2,3]]])
def normals(V,T):
    n=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); N=np.zeros_like(V); [np.add.at(N,T[:,i],n) for i in range(3)]; return N/(np.linalg.norm(N,axis=1)[:,None]+1e-9)
for _ in range(2): # round off
    M=np.zeros_like(V); k=np.zeros(len(V)); [(np.add.at(M,Q[:,i],V[Q[:,(i+1)%4]]),np.add.at(M,Q[:,(i+1)%4],V[Q[:,i]]),np.add.at(k,Q[:,i],1),np.add.at(k,Q[:,(i+1)%4],1)) for i in range(4)]; V=V*.5+.5*M/k[:,None]
N=normals(V,T); print('skin',len(V),'points, outward',float((N*(V-V.mean(0))).sum(1).mean()))
# pieces: around seeds, larger below, with crooked edges
rn=lambda p,f,s:np.sin(p@(np.random.default_rng(s).normal(size=(3,6))*f)+np.random.default_rng(s+50).random(6)*6.28).mean(1)
seeds=[V[R.integers(len(V))]]; d=np.full(len(V),9.)
for _ in range(104): d=np.minimum(d,np.linalg.norm(V-seeds[-1],axis=1)); w=np.where(d>.055,d**1.3,0); seeds.append(V[R.choice(len(V),p=w/w.sum())])
seeds=np.array(seeds); tc=V[T].mean(1); warp=tc+.075*np.stack([rn(tc,11,1),rn(tc,11,2),rn(tc,11,3)],1)+.016*np.stack([rn(tc,42,4),rn(tc,42,5),rn(tc,42,6)],1); near=np.full(len(T),9.); pc=np.zeros(len(T),np.int32)
for i,sd in enumerate(seeds): dd=np.linalg.norm(warp-sd,axis=1); x=dd<near; near[x]=dd[x]; pc[x]=i
TH=.052; key=T*1; k2=pc[:,None]*len(V)+key; un,inv=np.unique(k2,return_inverse=True); inv=inv.reshape(-1,3); vi=un%len(V); vp=un//len(V); m=len(un); Vo=V[vi]; No=N[vi]; Vi=Vo-No*TH
E=np.concatenate([inv[:,[0,1]],inv[:,[1,2]],inv[:,[2,0]]]); es=np.sort(E,1); _,first,ct=np.unique(es[:,0].astype(np.int64)*m+es[:,1],return_index=True,return_counts=True); rim=E[first[ct==1]]
f3=np.concatenate([inv,inv[:,::-1]+m,np.concatenate([np.stack([rim[:,1],rim[:,0],rim[:,0]+m],1),np.stack([rim[:,1],rim[:,0]+m,rim[:,1]+m],1)])]); kind=np.concatenate([np.zeros(len(inv)),np.ones(len(inv)),np.full(2*len(rim),2)]).astype(np.int32)
np.savez(S+'/blender/out/shell.npz',V=V.astype(np.float32),N=N.astype(np.float32),T=T.astype(np.int32),Q=Q.astype(np.int32),PV=np.concatenate([Vo,Vi]).astype(np.float32),PN=np.concatenate([No,-No]).astype(np.float32),PF=f3.astype(np.int32),PK=kind,PP=np.concatenate([vp,vp]).astype(np.int32),seeds=seeds.astype(np.float32)); print('pieces',len(np.unique(pc)),'triangles',len(f3),'in',round(time.time()-t0),'s')
