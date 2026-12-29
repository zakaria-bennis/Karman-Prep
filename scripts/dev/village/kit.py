# Small modelling kit: every part is (positions, normals, tris, material, uvw). Metres; x right, y up, z to the eye.
import numpy as np
R=np.random.default_rng(4)
MAT=dict(log=0,end=1,board=2,snow=3,ice=4,stone=5,glass=6,leaf=7,berry=8,metal=9,lamp=10,room=11,cloth=12,paper=13,china=14,trim=15,door=16,bulb=17,red=18,ochre=19,blue=20,spruce=21,plaster=22,picture=23,wool=24,chair=25,rug=26,shade=27,plant=28,clay=29,lane=30)
T=np.random.default_rng(9).random((256,256))
def noise(x,y):
    xi,yi=np.floor(x).astype(int),np.floor(y).astype(int); f,g=x-xi,y-yi
    f,g=f*f*(3-2*f),g*g*(3-2*g); a=lambda i,j:T[(xi+i)&255,(yi+j)&255]
    return (a(0,0)*(1-f)+a(1,0)*f)*(1-g)+(a(0,1)*(1-f)+a(1,1)*f)*g
def fbm(x,y,o=4):
    s,a,t=0,1,0
    for i in range(o): s=s+a*noise(x+i*17.3,y+i*9.1); t+=a; a*=.5; x,y=x*2.03,y*2.03
    return s/t
class Mesh:
    def __init__(s): s.P=[];s.N=[];s.F=[];s.M=[];s.U=[];s.n=0
    def add(s,p,n,f,mat,uvw):
        p=np.asarray(p,float); s.P.append(p); s.N.append(np.asarray(n,float)); s.F.append(np.asarray(f,int)+s.n)
        s.M.append(np.full(len(p),MAT[mat])); s.U.append(np.asarray(uvw,float)); s.n+=len(p)
    def done(s):
        P,N,F,M,U=[np.concatenate(a) for a in (s.P,s.N,s.F,s.M,s.U)]
        N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
        fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); flip=(fn*N[F].mean(1)).sum(1)<0
        F[flip]=F[flip][:,::-1]
        return P,N,F,M,U
def grid(nu,nv,off=0):
    i,j=np.meshgrid(np.arange(nu-1),np.arange(nv-1),indexing="ij"); a=(i*nv+j).ravel()+off
    return np.concatenate([np.stack([a,a+1,a+nv+1],1),np.stack([a,a+nv+1,a+nv],1)])
def normals(P,F):
    n=np.zeros_like(P); fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]])
    for k in range(3): np.add.at(n,F[:,k],fn)
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-9)
def frame(d):
    d=d/np.linalg.norm(d); a=np.array([0,1,0.]) if abs(d[1])<.9 else np.array([1.,0,0]); s=np.cross(d,a); s/=np.linalg.norm(s); return d,s,np.cross(s,d)
def tube(m,a,b,r,mat="log",res=.07,nr=16,wob=.06,caps=True,r2=None,capmat="end"):
    res=max(res*1.9,.05); nr=max(5,round(nr*.72))
    a,b=np.array(a,float),np.array(b,float); L=np.linalg.norm(b-a); d,s,t=frame(b-a); nl=max(2,int(L/res)+1); seed=R.random()*90
    u=np.linspace(0,L,nl); th=np.linspace(0,2*np.pi,nr+1); U,TH=np.meshgrid(u,th,indexing="ij"); r2=r if r2 is None else r2
    rr=(r+(r2-r)*U/L)*(1+wob*(2*noise(U*1.3+seed,np.cos(TH)*1.2+seed)-1)+wob*.35*(2*noise(U*9+seed,np.sin(TH)*4+seed*2)-1))
    n=np.cos(TH)[...,None]*s+np.sin(TH)[...,None]*t; p=a+U[...,None]*d+rr[...,None]*n; f=grid(nl,nr+1)
    m.add(p.reshape(-1,3),n.reshape(-1,3),f,mat,np.stack([U.ravel(),(TH/6.2832).ravel(),np.full(U.size,seed)],1))
    if caps:
        for e,sg in ((0,-1),(nl-1,1)):
            ring=p[e]; c=a+(L if e else 0)*d; k=1; q=np.concatenate([c+(ring-c)*(i/k) for i in range(k+1)])
            uv=np.concatenate([np.stack([np.full(nr+1,i/k),th/6.2832,np.full(nr+1,seed)],1) for i in range(k+1)])
            m.add(q,np.tile(d*sg,(len(q),1)),grid(k+1,nr+1),capmat,uv)
def box(m,c,size,mat="board",b=.012,res=.12,rot=None,grain=0,wob=0.):
    res=max(res*1.9,.09)
    c=np.array(c,float); h=np.array(size,float)/2; b=min(b,h.min()*.95); seed=R.random()*90
    ax=[]
    for k in range(3):
        n=max(1,int(2*h[k]/res)); inner=np.linspace(-(h[k]-b),h[k]-b,n+1) if h[k]>b*1.2 else np.array([0.]); soft=b>.03; ax.append(np.concatenate([[-h[k],-h[k]+b*.3] if soft else [-h[k]],inner,[h[k]-b*.3,h[k]] if soft else [h[k]]]))
    for k in range(3):
        o=[i for i in range(3) if i!=k]
        for sg in (-1,1):
            A,B=np.meshgrid(ax[o[0]],ax[o[1]],indexing="ij"); p=np.zeros(A.shape+(3,)); p[...,o[0]]=A;p[...,o[1]]=B;p[...,k]=sg*h[k]
            q=np.clip(p,-(h-b),h-b); d=p-q; n=d/np.linalg.norm(d,axis=-1,keepdims=True); pp=q+n*b
            if wob: pp=pp+n*(wob*(2*noise(pp[...,0:1]*5+seed+pp[...,2:3]*3,pp[...,1:2]*5+seed)-1))
            u=np.stack([pp[...,grain],pp[...,(grain+1)%3]+pp[...,(grain+2)%3],np.full(A.shape,seed)],-1)
            if rot is not None: pp=pp@rot.T; n=n@rot.T
            m.add((pp+c).reshape(-1,3),n.reshape(-1,3),grid(*A.shape),mat,u.reshape(-1,3))
def lathe(m,c,prof,mat,nr=40,seed=None):
    nr=max(6,round(nr*.6))
    prof=np.array(prof,float); th=np.linspace(0,2*np.pi,nr+1); P=np.stack([np.outer(prof[:,0],np.cos(th)),np.repeat(prof[:,1:2],nr+1,1),np.outer(prof[:,0],np.sin(th))],-1)+np.array(c)
    f=grid(len(prof),nr+1); p=P.reshape(-1,3); t=np.gradient(prof,axis=0); n2=np.stack([t[:,1],-t[:,0]],1)
    N=np.stack([np.outer(n2[:,0],np.cos(th)),np.repeat(n2[:,1:2],nr+1,1),np.outer(n2[:,0],np.sin(th))],-1).reshape(-1,3)
    m.add(p,N,f,mat,np.stack([np.repeat(np.arange(len(prof)),nr+1)/len(prof),np.tile(th/6.2832,len(prof)),np.full(len(p),1.)],1))
def rotx(a): c,s=np.cos(a),np.sin(a); return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def roty(a): c,s=np.cos(a),np.sin(a); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def rotz(a): c,s=np.cos(a),np.sin(a); return np.array([[c,-s,0],[s,c,0],[0,0,1]])
def snowcap(m,x0,x1,z0,z1,y,th,seed=0,n=26,edge=.12):
    """A pillow of snow on something flat."""
    n=max(5,round(n*.55))
    u=np.linspace(-1,1,n); A,B=np.meshgrid(u,u,indexing="ij"); sx=np.sign(A)*np.abs(A)**.6;sz=np.sign(B)*np.abs(B)**.6
    X=(x0+x1)/2+(x1-x0)/2*sx; Z=(z0+z1)/2+(z1-z0)/2*sz
    e=np.minimum((1-np.abs(sx))*(x1-x0)/2,(1-np.abs(sz))*(z1-z0)/2); q=np.clip(e/edge,0,1); Y=y+th*np.sqrt(1-(1-q)**2)*(.8+.4*fbm(X*2+seed,Z*2+seed))
    p=np.stack([X,Y,Z],-1).reshape(-1,3); f=grid(n,n); nn=normals(p,f); nn*=np.sign(nn[:,1:2]+1e-6); m.add(p,nn,f,"snow",p)
