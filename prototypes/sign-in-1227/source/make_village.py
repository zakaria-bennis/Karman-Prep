from village import *
t=time.time(); fast=len(sys.argv)>1; d=sys.path[0]+"/out/"
H.astype(np.float32).tofile(d+"v-height.bin"); MK.astype(np.float32).tofile(d+"v-mask.bin")
vm=[house(*h) for h in HOUSES]; V=Mesh(); 
for h in vm:
    p,n_,f,ma,u_=h.done(); V.P.append(p);V.N.append(n_);V.F.append(f+V.n);V.M.append(ma);V.U.append(u_);V.n+=len(p)
fences(V); vP,vN,vF,vM,vU=V.done(); print("houses",len(HOUSES),len(vP),time.time()-t)
near,far=woods(); nP,nN,nF,nM,nU=near.done(); fP,fN,fF,fM,fU=far.done(); print("near",len(nP),"far",len(fP),time.time()-t)
r=150.; n=620; u=np.linspace(-1,1,n); s=r*(.16*u+.84*u**3); X,Z=np.meshgrid(s,s,indexing="ij"); Z=Z-20*(1-np.exp(-(Z/60)**2)); ed=1-sm((np.maximum(np.abs(X),np.abs(Z+20))-112)/26)
Y=ht(X,Z)-BASE+blend_ground(X,Z)*ed-.25*(1-ed); G=np.stack([X,Y,Z],-1).reshape(-1,3); GF=grid(n,n); GN=normals(G,GF); GN*=np.sign(GN[:,1:2])
a=(8,4) if fast else (40,16)
from inside import panes, LIGHTS
for which in (("shut",) if fast else ("shut","open")):
    C.BULBS.clear(); m=C.cabin(1.25 if which=="open" else 0.); P,N,F,M,U=m.done(); fs=lambda f,ma:f[~np.isin(ma,[MAT[k] for k in ("glass","lamp","bulb","shade")])[f].all(1)]; print("cabin",len(P),time.time()-t)
    occ=trimesh.util.concatenate([trimesh.Trimesh(p,f,process=False) for p,f in ((P,fs(F,M)),(vP,fs(vF,vM)),(G,GF),(nP,nF))])
    pt=[((.90,1.80,.42),.30),((-.90,1.80,.42),.30)]+[((b[0],b[1],b[2]+.05),.045) for b in C.BULBS[1::3]]+LIGHTS; em=list(EMIT)
    if which=="open": em.append(((0,1.05,-.05),(.5,0,0),(0,1.0,0),(0,0,1),1.5))
    B=bake(P,N,occ,em,SUN,*a,point=pt); room=(np.abs(P[:,0])<W-.02)&(P[:,2]<-.02)&(P[:,2]>-D+.02)&(P[:,1]<2.95); B[room,2]+=.022+.04*B[room,0] # light that has gone round the room
    save(d+f"v-{which}.bin",P,N,F,M,U,B); g=panes(C.PANES); p,n_,f,ma,u_=g.done(); save(d+f"v-{which}-glass.bin",p,n_,f,ma,u_,np.zeros((len(p),3)))
    BG=bake(G,GN,occ,em+EM,SUN,a[0],max(6,a[1]//3),point=pt[:-len(LIGHTS)])
    save(d+f"v-{which}-ground.bin",G,GN,GF,np.full(len(G),3),np.stack([G[:,0],ed.ravel(),G[:,2]],1),BG); print(which,time.time()-t)
    if which=="shut":
        save(d+"v-houses.bin",vP,vN,vF,vM,vU,bake(vP,vN,occ,EM,SUN,a[0],4)); q=bake(nP,nN,occ,em,SUN,a[0]//2,6,point=pt[:-len(LIGHTS)]); q[:,0]=q[:,0]*.9+.12; save(d+"v-near.bin",nP,nN,nF,nM,nU,q)
        b=np.zeros((len(fP),3)); b[:,0]=.42+.55*np.clip(fU[:,0],0,1); b[:,1]=.8; save(d+"v-far.bin",fP,fN,fF,fM,fU,b); print("rest",time.time()-t)
