# How the village is written down for a browser, and read back by src/lib/valley/village/files.ts. One file is a list of
# meshes. Every number is kept as small as the eye allows, each as its step from the one before, low bytes first, and
# the whole is deflated.
import struct, zlib
import numpy as np
def used(P,N,F,M,U,B):
    """Only the points the faces use, in the order the faces use them (their numbers then step by little)."""
    flat=F.ravel(); _,first=np.unique(flat,return_index=True); order=flat[np.sort(first)]; to=np.zeros(len(P),int); to[order]=np.arange(len(order)); return P[order],N[order],to[F],M[order],U[order],B[order]
def planes(a,kind):
    """Each column as steps: its low bytes, then its high ones, then the next column."""
    a=np.asarray(a,np.int64); a=a.reshape(len(a),-1); d=np.diff(a,axis=0,prepend=0).astype(np.int64)
    if kind==1: return (d.T&255).astype(np.uint8).tobytes()
    z=np.where(d>=0,2*d,-2*d-1).T if kind==4 else (d.T&65535); n=3 if kind==4 else 2
    return b"".join(((c>>(8*i))&255).astype(np.uint8).tobytes() for c in z for i in range(n))
def mesh(P,N,F,M,U,B):
    P,N,F,M,U,B=used(P,N,F,M,U,B); lo,hi=P.min(0),P.max(0); size=float((hi-lo).max())
    q=np.round((P-lo)/size*65535); n=N/np.abs(N).sum(1,keepdims=True); o=n[:,[0,1]].copy(); s=np.where(o>=0,1.,-1.); low=n[:,2]<0; o[low]=((1-np.abs(o[:,::-1]))*s)[low] # an octahedron unfolded: two bytes a direction
    bake=np.concatenate([np.clip(B[:,:2]/1.25,0,1),np.sqrt(np.clip(B[:,2:3]/4,0,1))],1)
    body=planes(q,2)+planes(np.round(o*127),1)+planes(np.concatenate([np.round(bake*255),M[:,None]],1),1)+planes(U.astype(np.float16).view(np.uint16).astype(np.int64),2)+planes(F.reshape(-1,1),4)
    return struct.pack("<II4f",len(P),F.size,*lo,size)+body
def write(path,parts):
    raw=struct.pack("<I",len(parts))+b"".join(struct.pack("<I",len(p))+p for p in parts); z=zlib.compress(raw,9); path.write_bytes(z); print(path.name,len(z)//1024,"KB")
def seen(P,F,eyes,occ,back=False):
    """Which faces any of these eyes can see."""
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    r=RayMeshIntersector(occ); T=occ.triangles; fn=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); C=P[F]; vis=np.zeros(len(F),bool)
    # a long face (a log, a floor board) can show anywhere along its length, so it is looked at in many places
    long=np.linalg.norm(C-np.roll(C,1,1),axis=2).max(1)>.12; more=np.random.default_rng(1).dirichlet((.8,.8,.8),44)
    for e in eyes:
        for k,w in enumerate([(1/3,1/3,1/3),(.86,.07,.07),(.07,.86,.07),(.07,.07,.86),*more]):
            todo=np.where(~vis if k<4 else ~vis&long)[0]
            if not len(todo): continue
            c=np.einsum("ijk,j->ik",C[todo],w); d=np.asarray(e)-c; D=np.linalg.norm(d,axis=1); dn=d/D[:,None]; o=c+dn*.006; ok=~hit_before(r,T,fn,o,dn,D-.012); vis[todo[ok]]=True
    return vis
def hit_before(r,T,fn,o,dn,D):
    h=r.intersects_first(o,dn); out=h>=0; k=np.where(out)[0]; t=T[h[k]]; n=fn[h[k]]; dist=((t[:,0]-o[k])*n).sum(1)/((n*dn[k]).sum(1)+1e-12); out[k]=dist<D[k]; return out
