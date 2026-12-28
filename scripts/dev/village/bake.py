# Works out, for every point, how much sky it sees, whether the valley's sun reaches it, and how much lamplight falls on it.
import sys,time; sys.path.insert(0,sys.path[0])
from kit import *
import trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
import os
from concurrent.futures import ThreadPoolExecutor
SUN=np.array([-.86,.26,-.50]); SUN/=np.linalg.norm(SUN)
def sun_local(yaw): return SUN@roty(yaw)  # world to cabin: undo its turn
def hits(rmi,o,d,n=400000):
    out=np.zeros(len(o),bool)
    def one(i): out[i:i+n]=rmi.intersects_any(o[i:i+n],d[i:i+n])
    with ThreadPoolExecutor(4) as ex: list(ex.map(one,range(0,len(o),n)))
    return out
def bake(P,N,occ,emit,sun,rays=64,lamps=48,reach=9.,seed=1,point=None,bounce=.42):
    r=np.random.default_rng(seed); rmi=RayMeshIntersector(occ); O=P+N*.012; n=len(P); sky=np.zeros(n); lamp=np.zeros(n); vis=np.zeros(n)
    for i in range(rays):
        v=r.normal(size=(n,3)); v/=np.linalg.norm(v,axis=1,keepdims=True); d=N+v*.98; d/=np.linalg.norm(d,axis=1,keepdims=True)
        up=np.clip(.35+.9*d[:,1],0,1.25)  # the ground gives a little back
        sky+=np.where(hits(rmi,O,d),np.where((d[:,1]<0)&(P[:,1]<9),bounce,.12),up)
    sky/=rays
    for i in range(8):
        d=sun+r.normal(size=(n,3))*.018; vis+=~hits(rmi,O,d/np.linalg.norm(d,axis=1,keepdims=True))
    vis/=8
    for i in range(lamps):
        for c,u,v,nn,s in emit:
            a,b=r.uniform(-1,1,(2,n,1)); q=np.array(c)+a*np.array(u)+b*np.array(v); d=q-O; L=np.linalg.norm(d,axis=1); dn=d/L[:,None]
            area=4*np.linalg.norm(u)*np.linalg.norm(v); ce=np.clip(-(dn@np.array(nn)),0,1); cr=np.clip((dn*N).sum(1),0,1)*.9+.1*(L<9)
            g=s*area*ce*cr/(L*L+.02); on=g>1e-4; w=np.zeros(n,bool)
            if on.any(): w[on]=~hits(rmi,O[on],dn[on]*1.) if False else ~blocked(rmi,O[on],d[on]*.97)
            lamp+=g*w
    lamp/=lamps
    for c,s in point or []:
        for i in range(8):
            q=np.array(c)+r.normal(size=(n,3))*.03; d=q-O; L=np.linalg.norm(d,axis=1); cr=np.clip((d*N).sum(1)/L,0,1)*.85+.15; g=s*cr/(L*L+.03); on=g>2e-4; w=np.zeros(n,bool); w[on]=~blocked(rmi,O[on],(d*(1-.13/np.maximum(L,.2))[:,None])[on]); lamp+=g*w/8
    return np.stack([sky,vis,lamp],1)
def blocked(rmi,o,d,n=400000):
    """Anything between o and o+d (embree through trimesh has no far end, so take the first hit)."""
    out=np.zeros(len(o),bool); L=np.linalg.norm(d,axis=1)
    def one(i):
        a,b=o[i:i+n],d[i:i+n]/L[i:i+n,None]; tri=rmi.intersects_first(a,b); h=tri>=0
        if h.any():
            t=rmi.mesh.triangles[tri[h]]; nn=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); k=(nn*b[h]).sum(1); k[np.abs(k)<1e-12]=1e-12
            dist=((t[:,0]-a[h])*nn).sum(1)/k; res=np.zeros(len(a),bool); res[h]=dist<L[i:i+n][h]; out[i:i+n]=res
    with ThreadPoolExecutor(4) as ex: list(ex.map(one,range(0,len(o),n)))
    return out
def save(name,P,N,F,M,U,B):
    np.concatenate([[len(P),len(F)*3]]).astype(np.uint32).tofile(name+".n"); 
    with open(name,"wb") as f:
        f.write(np.array([len(P),len(F)*3],np.uint32).tobytes())
        for a in (P,N,U,np.concatenate([B,M[:,None]],1)): f.write(a.astype(np.float32).tobytes())
        f.write(F.astype(np.uint32).tobytes())
    os.remove(name+".n")
