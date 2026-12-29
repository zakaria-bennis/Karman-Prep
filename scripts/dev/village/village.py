# A village where one would really stand: on the flat floor of the valley, along the lane that follows it, houses facing
# the lane, fences and yards, woods where the slopes begin. Metres; the front door of our cabin is at 0,0; z to the eye.
import sys,time; sys.path.insert(0,sys.path[0])
from cabin import *; import cabin as C; from bake import *
from floor import M as SC,SX,SY,SZ,lane,level,sm
from pathlib import Path
import zlib
def heights():
    """The valley's land as the site has it (public/valley/height.bin), smoothed over its own small steps."""
    from scipy.ndimage import gaussian_filter
    b=np.frombuffer(zlib.decompress((Path(__file__).parents[3]/"public/valley/height.bin").read_bytes()),np.uint8); n=512*1024
    st=(b[:n].astype(np.uint16)|(b[n:].astype(np.uint16)<<8)).view(np.int16).astype(np.int64).reshape(1024,512); return gaussian_filter(-1.5+.0025*np.cumsum(np.cumsum(st,0),1),.8)
H=heights(); X0,X1,Y0,Y1=-17,17,-4,64
MK=level(*np.meshgrid(X0+(np.arange(512)+.5)/512*34,Y0+(np.arange(1024)+.5)/1024*68))
def ht(x,z,A=None):
    """Height in metres over our cabin's level, at a place in metres."""
    from scipy.ndimage import map_coordinates
    A=H if A is None else A; wx=SX+np.asarray(x,float)*SC; wy=SY-np.asarray(z,float)*SC
    u=(wx-X0)/34*512-.5; v=(wy-Y0)/68*1024-.5; sh=np.shape(u); r=map_coordinates(A,[np.ravel(v),np.ravel(u)],order=1,mode="nearest").reshape(sh)
    return r if A is not H else (r-SZ)/SC
BASE=float(ht(np.array([0.]),np.array([-2.5]))[0])
HOUSES=[] # x,z,yaw,w,d,wall,mat,seed
def plan():
    r=np.random.default_rng(12); z=-29.; k=0
    kinds=[("log",3.1,5.2,2.6),("red",3.4,7.5,3.0),("plaster",3.2,6.2,3.2),("log",3.6,6.4,2.7),("ochre",3.0,6.0,2.9),("blue",3.2,6.6,3.0)]
    while z>-250:
        for s in (-1,1):
            if z>(-40 if s==1 else -62): continue # nothing stands between our window and the lane
            zz=z+r.uniform(-7,7)-(9 if s>0 else 0); set_=r.uniform(12,18); x=lane(zz)+s*set_; kd=kinds[(k*5+int(s>0)*2)%6]; k+=1
            HOUSES.append((x,zz,-s*np.pi/2*r.uniform(.42,.88),*kd[1:],kd[0],k))
            if r.random()<.42: HOUSES.append((x+s*r.uniform(22,34),zz-r.uniform(6,16),-s*np.pi/2*r.uniform(.4,1.1),2.6,4.6,2.3,"log" if r.random()<.5 else "red",k+50))
        z-=r.uniform(22,28)
    HOUSES.append((lane(-128)+26,-122,-1.2,4.2,10.,4.2,"red",99)) # the schoolhouse
plan()
EM=[]
def house(x,z,yaw,w,d,wall,mat,seed):
    m=Mesh(); tan=np.tan(np.radians(40)); ridge=wall+w*tan; rr=np.random.default_rng(seed)
    if mat=="log":
        y=.12
        while y<ridge-.25:
            h=w+.25 if y<wall else (ridge-y)/tan-.05
            for zz in (0,-d): tube(m,(-h,y,zz),(h,y,zz),.15,res=3,nr=8)
            if y<wall:
                for s in (-1,1): tube(m,(s*w,y+.14,.25),(s*w,y+.14,-d-.25),.15,res=3,nr=8)
            y+=.275
    else:
        box(m,(0,wall/2,-d/2),(2*w,wall,d),mat,.03,.7,grain=1)
        for zz in (0.,-d):
            n=8; xs=np.linspace(-w,w,n); P=np.concatenate([np.stack([xs,np.full(n,wall-.02),np.full(n,zz)],1),np.stack([xs,ridge-np.abs(xs)*tan,np.full(n,zz)],1)]); m.add(P,np.tile([0,0,1. if zz==0 else -1.],(2*n,1)),grid(2,n),mat,np.stack([P[:,1],P[:,0],np.full(2*n,seed*1.)],1))
        for sx in (-1,1):
            for zz in (0,-d): box(m,(sx*w,wall/2,zz),(.18,wall,.18),"trim",.01,.8,grain=1)
    # roof
    ex=w+.55; z0,z1=.7,-d-.5; pit=np.arctan(tan)
    for s in (-1,1): box(m,(s*ex/2,ridge-ex/2*tan+.14,(z0+z1)/2),(ex/np.cos(pit),.12,z0-z1),"board",.02,.8,rotz(-s*pit),grain=2)
    nx,nz=18,10; u=np.linspace(-1,1,nx); v=np.linspace(-1,1,nz); u=np.sign(u)*np.abs(u)**.6; v=np.sign(v)*np.abs(v)**.6; A,B=np.meshgrid(u,v,indexing="ij"); X=A*(ex+.08); Z=(z0+z1)/2+B*((z0-z1)/2+.06)
    q=np.clip(np.minimum((1-np.abs(A))*ex*1.3,(1-np.abs(B))*(z0-z1)/2)/.32,0,1); Y=ridge+.24-np.sqrt(X*X+.05)*tan+.1+(.36+.2*(fbm(X*.6+seed,Z*.6,3)-.5))*np.sqrt(1-(1-q)**2)-.1*(1-q)**2
    p=np.stack([X,Y,Z],-1).reshape(-1,3); f=grid(nx,nz); n=normals(p,f); n*=np.sign(n[:,1:2]+1e-9); m.add(p,n,f,"snow",p)
    cx=.45*w*(1 if seed%2 else -1); top=ridge+.75; box(m,(cx,(wall+top)/2,-d*.55),(.7,top-wall,.62),"stone",.03,.4); snowcap(m,cx-.42,cx+.42,-d*.55-.38,-d*.55+.38,top,.2,seed,10,.15)
    # windows and a door
    def win(px,py,pz,ax,sg,ww=.95,hh=1.05,lit=True):
        sz=(ww+.24,hh+.24,.10) if ax==0 else (.10,hh+.24,ww+.24); o=.17 if mat=="log" else .04
        c=(px,py,pz+o*sg) if ax==0 else (px+o*sg,py,pz); box(m,c,sz,"trim",.01,.8)
        t=np.linspace(-.5,.5,2); a,b=np.meshgrid(t,t,indexing="ij"); e=o+.07
        P=np.stack([px+a*ww,py+b*hh,np.full_like(a,pz+e*sg)],-1) if ax==0 else np.stack([np.full_like(a,px+e*sg),py+b*hh,pz+a*ww],-1); N=np.zeros_like(P); N[...,2 if ax==0 else 0]=sg
        m.add(P.reshape(-1,3),N.reshape(-1,3),grid(2,2),"glass",np.stack([a.ravel()+.5,b.ravel()+.5,np.full(4,seed+px)],1))
        for dd in (0,): 
            box(m,(px,py,pz+(e+.02)*sg) if ax==0 else (px+(e+.02)*sg,py,pz),(.05,hh,.03) if ax==0 else (.03,hh,.05),"trim",.004,.8); box(m,(px,py,pz+(e+.02)*sg) if ax==0 else (px+(e+.02)*sg,py,pz),(ww,.05,.03) if ax==0 else (.03,.05,ww),"trim",.004,.8)
        return (px,py,pz) if ax==0 else (px,py,pz)
    y=1.45
    for sx in (-1,1): win(sx*w*.62,y,0,0,1); win(sx*w*.5,y,-d,0,-1)
    if ridge>5.2: win(0,wall+.75,0,0,1,.8,.8)
    n=max(1,int(d/2.6))
    for i in range(n):
        for sx in (-1,1): win(sx*w,y,-d*(i+.5)/n,1,sx)
    box(m,(0,1.02,.10),(1.0,2.04,.14),"door" if mat!="red" else "trim",.01,.5,grain=1); 
    for sx in (-1,1): box(m,(sx*.56,1.05,.14),(.12,2.2,.16),"trim",.01,.8)
    box(m,(0,2.14,.14),(1.3,.13,.18),"trim",.01,.8); lathe(m,(.78,1.85,.3),[(.002,-.12),(.07,-.1),(.07,.1),(.002,.14)],"lamp",8)
    if seed==99: # a small bell tower
        by=ridge-.2; box(m,(0,by+.8,-1.6),(1.6,1.7,1.6),mat,.02,.5,grain=1); 
        for sx in (-1,1):
            for sz in (-1,1): box(m,(sx*.68,by+2.2,-1.6+sz*.68),(.16,1.2,.16),"trim",.01,.6,grain=1)
        lathe(m,(0,by+2.2,-1.6),[(.002,.42),(.12,.40),(.2,.1),(.32,-.22),(.002,-.2)],"metal",14)
        t=np.linspace(0,1,8); P=[];
        lathe(m,(0,by+2.8,-1.6),[(1.35,-.06),(1.3,.08),(.7,.9),(.25,1.9),(.02,2.7)],"snow",4*4)
    R_=roty(yaw); y0=float(np.mean(ht(np.array([x,x+w,x-w]),np.array([z,z-d/2,z-d/2]))))-BASE-.10; out=Mesh()
    for p,nn,f,ma,uu in zip(m.P,m.N,m.F,m.M,m.U): out.P.append(p@R_.T+[x,y0,z]); out.N.append(nn@R_.T); out.F.append(f); out.M.append(ma); out.U.append(uu)
    out.n=m.n
    for c,uv,nn in (((0,1.45,.3),(w*.75,0,0),(0,0,1.)),((w+.3,1.45,-d/2),(0,0,d*.4),(1.,0,0)),((-w-.3,1.45,-d/2),(0,0,d*.4),(-1.,0,0))): EM.append((tuple(np.array(c)@R_.T+[x,y0,z]),tuple(np.array(uv)@R_.T),(0,.42,0),tuple(np.array(nn)@R_.T),1.5))
    return out
def blend_ground(x,z):
    """Drifts at our own cabin, a trodden lane, snow against the other houses."""
    g=ground(x,z)*np.exp(-(np.hypot(x,z+2)/34)**4)
    ld=np.abs(x-lane(z)); on=sm((2.9-ld)/.7); bank=np.exp(-((ld-3.3)/.55)**2)*(.26+.30*fbm(x*.5+z*.1,z*.5,3)); g=g*(1-on)-.20*on+bank
    for hx,hz,yaw,w,d,wall,mat,sd in HOUSES:
        near=(np.abs(x-hx)<16)&(np.abs(z-hz)<18)
        if not near.any(): continue
        R_=roty(yaw); q=np.stack([x[near]-hx,0*x[near],z[near]-hz],-1)@R_; dx=np.maximum(np.abs(q[:,0])-w,0); dz=np.maximum(np.maximum(q[:,2],-d-q[:,2]),0); dd=np.hypot(dx,dz)
        g[near]+=.42*np.exp(-dd/.9)*(.5+fbm(x[near]*.6,z[near]*.6,2))*(1-.8*np.exp(-(q[:,0]/.8)**2)*(q[:,2]>0))
    return g
def spruce(m,x,y,z,h,near,rg):
    tiers=26 if near else 9; per=11 if near else 5; R0=h*rg.uniform(.17,.23); nu,nv=(5,3) if near else (2,3); tw=rg.uniform(0,6)
    P=[];N=[];U=[];F=[];c=0
    for t in range(tiers):
        f=(t+.4)/tiers; yb=h*(.07+.90*f); L0=R0*(1-f)**.85+.05*h*.3*(1-f)+.10
        for b in range(per):
            a=tw+t*2.4+b*2*np.pi/per+rg.uniform(-.25,.25); L=L0*rg.uniform(.72,1.18); yb=h*(.05+.92*(t+.4+rg.uniform(-.75,.75))/tiers); W=(L*.42+.05)*(1. if near else 2.1); u=np.linspace(0,1,nu); v=np.linspace(-1,1,nv); A,B=np.meshgrid(u,v,indexing="ij")
            wd=W*np.sin(np.pi*np.clip(A*.86+.14,0,1))**.7; 
            if near: wd=wd*(1-.45*((np.arange(nu)%2)[:,None])*(np.abs(B)>.9))
            r=A*L; droop=-(.34+.38*(1-f))*L*A**1.5+.10*L*A**3-.34*wd*np.abs(B)**1.3
            ca,sa=np.cos(a),np.sin(a); px=x+r*ca-B*wd*sa; pz=z+r*sa+B*wd*ca; p=np.stack([px,y+yb+droop,pz],-1).reshape(-1,3); fc=grid(nu,nv); n=normals(p,fc); n*=np.sign(n[:,1:2]+1e-9); n=n*.75+np.stack([np.full(len(p),ca*.45),np.full(len(p),.15),np.full(len(p),sa*.45)],1)
            P.append(p);N.append(n);F.append(fc+c);c+=len(p); U.append(np.stack([A.ravel(),B.ravel(),np.full(A.size,a*3+t+x)],1))
    m.add(np.concatenate(P),np.concatenate(N),np.concatenate(F),"spruce",np.concatenate(U)); tube(m,(x,y-.6,z),(x,y+h*.6,z),h*.018+.03,"board",h*.3,6,.05,False,.02)
def woods():
    rg=np.random.default_rng(5); near=Mesh(); slope=lambda x,z:np.hypot(ht(x+4,z)-ht(x-4,z),ht(x,z+4)-ht(x,z-4))/8
    X=rg.uniform(-250,280,30000); Z=rg.uniform(-560,190,30000); m=ht(X,Z,MK); h=ht(X,Z)-BASE; s=slope(X,Z); cl=fbm(X*.018+3,Z*.018+7,3)
    edge=(m<.80)&(m>.0)&(s<1.05)&(h<46)&(cl+.10*(m<.5)-h*.0028>.405); yard=(m>=.8)&(cl>.57)&(rg.random(len(X))<.08); keep=edge|yard; ld=np.abs(X-lane(Z)); keep&=ld>7
    keep&=~((Z>-14)&(X>-24)&(X<75)&(Z<165)&(np.abs(X)<20+.42*np.maximum(Z,0)+30))
    for hx,hz,*_ in HOUSES: keep&=np.hypot(X-hx,Z-hz+3)>8.5
    keep&=~((X>-46)&(X<0)&(Z>14)&(Z<66))
    pts=[]; spots=[]
    for x,z,hh in zip(X[keep],Z[keep],h[keep]):
        if len(pts)>=1150: break
        if pts and np.min(np.hypot(np.array(pts)[:,0]-x,np.array(pts)[:,1]-z))<3.4: continue
        pts.append((x,z)); spots.append((x,hh-.2,z,rg.uniform(7,14.5),rg.uniform(0,6.28)))
    for x,z,hh in ((-9.5,-7.5,9.5),(-13.5,-3.,7.2),(-8.,-14.,11.5),(-17,-11,10.),(8.2,-10.5,6.2),(26,-7,10.5),(31,-12,8.5)): spruce(near,x,float(ht(np.array([x]),np.array([z]))[0])-BASE-.15,z,hh,True,rg)
    return near,np.array(spots)
OFF=4.9 # the fences stand this far from the middle of the lane, one on each side
def fences(m,close=(-1e9,1e9)):
    """Two unbroken fences, one each side of the lane. Three rails a bay; each rail runs through its post and laps the next.
    Where a house needs a way in there is a closed gate between two stout posts, never a gap. Outside `close` the same
    fence is made of far fewer faces."""
    rg=np.random.default_rng(3); up=np.array([0,1.,0])
    for s in (-1,1):
        zs=np.arange(END,-250,-2.6); x=lane(zs)+s*OFF; y=ht(x,zs)-BASE; P=np.stack([x,y,zs],1); n=len(P); gate=np.zeros(n,bool)
        for h in HOUSES[:-1]:
            if (h[0]-lane(h[1]))*s>0 and abs(h[0]-lane(h[1]))<20: gate[1+int(np.argmin(np.abs((zs[1:]+zs[:-1])/2-h[1])))]=True
        for i in range(n):
            stout=gate[i] or (i+1<n and gate[i+1]); w=.20 if stout else .15; t=1.38 if stout else 1.22; near=close[0]<zs[i]<close[1]; turn=rg.uniform(-.12,.12)
            if near: box(m,(x[i],y[i]+t/2-.25,zs[i]),(w,t+.5,w),"board",.015,1.4,roty(turn),grain=1); snowcap(m,x[i]-w*.62,x[i]+w*.62,zs[i]-w*.62,zs[i]+w*.62,y[i]+t,.11,i,8,.08)
            else: beam(m,(x[i],y[i]-.4,zs[i]),(x[i],y[i]+t+.06,zs[i]),w*.7,"board",4)
            if not i: continue
            a,b=P[i-1],P[i]; d=(b-a)/np.linalg.norm(b-a); side=np.cross(d,up); side/=np.linalg.norm(side)
            rail=(lambda p,q,r,mat="board",k=.12: tube(m,p,q,r,mat,.7,8,k)) if near else (lambda p,q,r,mat="board",k=0: beam(m,p,q,r*1.15,mat,3))
            if gate[i]:
                a2,b2=a+d*.14,b-d*.14
                for hh in (.34,.62,.90,1.16): rail(a2+up*hh,b2+up*hh,.034)
                for e in (a2+d*.03,b2-d*.03): beam(m,e+up*.26,e+up*1.24,.045,"board",4)
                rail(a2+up*.34,b2+up*1.16,.030); continue
            for j,hh in enumerate((.32,.66,1.00)):
                o=side*(.030 if (i+j)%2 else -.030); q=rg.uniform(-.02,.02,2); r0,r1=a+o+up*(hh+q[0])-d*.17,b+o+up*(hh+q[1])+d*.17
                rail(r0,r1,.050)
                if j==2 and near: rail(r0+up*.045+d*.2,r1+up*.045-d*.2,.040,"snow",.35)
def beam(m,a,b,r,mat,n):
    """A plain bar with n sides and open ends, for things far off."""
    a,b=np.array(a,float),np.array(b,float); d,s,t=frame(b-a); th=np.linspace(0,2*np.pi,n+1)+np.pi/4; c=np.cos(th)[:,None]*s+np.sin(th)[:,None]*t; L=np.linalg.norm(b-a); u=np.stack([np.zeros(n+1),th/6.2832,np.ones(n+1)],1)
    m.add(np.concatenate([a+c*r,b+c*r]),np.concatenate([c,c]),grid(2,n+1),mat,np.concatenate([u,u+[L,0,0]]))
def quad(m,p,n,mat,uv=((0,0),(1,0),(1,1),(0,1)),seed=1.):
    m.add(np.array(p,float),np.tile(n,(len(p),1)),[[0,1,2],[0,2,3]][:len(p)-2],mat,[(a,b,seed) for a,b in uv[:len(p)]])
def plain_house(x,z,yaw,w,d,wall,mat,seed):
    """The same house from far off: walls, a roof of snow, a chimney, lit windows and a door."""
    m=Mesh(); T_=np.tan(np.radians(40)); top=wall+w*T_; e=w+.55; k=.42; z0,z1=.75,-d-.55; y0=wall-.55*T_; q=lambda *a,**b: quad(m,*a,**b)
    for zz,s in ((0,1.),(-d,-1.)):
        q([(-w,0,zz),(w,0,zz),(w,wall,zz),(-w,wall,zz)],(0,0,s),mat,((0,0),(0,2*w),(wall,2*w),(wall,0)),seed); q([(-w,wall,zz),(w,wall,zz),(0,top,zz)],(0,0,s),mat,((wall,0),(wall,2*w),(top,w)),seed)
    for s in (-1.,1.):
        q([(s*w,0,0),(s*w,0,-d),(s*w,wall,-d),(s*w,wall,0)],(s,0,0),mat,((0,0),(0,d),(wall,d),(wall,0)),seed); nn=np.array([s*np.sin(np.radians(40)),np.cos(np.radians(40)),0])
        q([(s*e,y0+k,z0),(s*e,y0+k,z1),(0,top+k,z1),(0,top+k,z0)],nn,"snow"); q([(s*e,y0,z0),(s*e,y0,z1),(0,top+.02,z1),(0,top+.02,z0)],-nn,"board"); q([(s*e,y0,z0),(s*e,y0,z1),(s*e,y0+k,z1),(s*e,y0+k,z0)],(s,.2,0),"snow")
        for zz,t in ((z0,1.),(z1,-1.)): q([(s*e,y0,zz),(0,top,zz),(0,top+k,zz),(s*e,y0+k,zz)],(0,.2,t),"snow")
    cx=.45*w*(1 if seed%2 else -1); c=top+.95
    for a,b,nn in (((-.35,.31),(.35,.31),(0,0,1.)),((-.35,-.31),(.35,-.31),(0,0,-1.)),((-.35,-.31),(-.35,.31),(-1.,0,0)),((.35,-.31),(.35,.31),(1.,0,0))): q([(cx+a[0],wall,-d*.55+a[1]),(cx+b[0],wall,-d*.55+b[1]),(cx+b[0],c,-d*.55+b[1]),(cx+a[0],c,-d*.55+a[1])],nn,"stone")
    q([(cx-.42,c,-d*.55-.38),(cx+.42,c,-d*.55-.38),(cx+.42,c,-d*.55+.38),(cx-.42,c,-d*.55+.38)],(0,1.,0),"snow")
    def win(c_,u,nn,a=.48,b=.55): c_,u=np.array(c_,float),np.array(u,float); up=np.array([0,1.,0]); [q([p-u*r[0]-up*r[1],p+u*r[0]-up*r[1],p+u*r[0]+up*r[1],p-u*r[0]+up*r[1]],nn,mt,seed=seed) for p,r,mt in ((c_,(a+.13,b+.13),"trim"),(c_+np.array(nn)*.04,(a,b),"glass"))]
    for s in (-1,1): win((s*w*.62,1.45,.20),(1,0,0),(0,0,1.)); win((s*w*.5,1.45,-d-.2),(1,0,0),(0,0,-1.))
    if top>5.2: win((0,wall+.75,.20),(1,0,0),(0,0,1.),.4,.4)
    n=max(1,int(d/2.6))
    for i in range(n):
        for s in (-1.,1.): win((s*(w+.2),1.45,-d*(i+.5)/n),(0,0,1),(s,0,0))
    q([(-.5,0,.2),(.5,0,.2),(.5,2.04,.2),(-.5,2.04,.2)],(0,0,1.),"door")
    if seed==99:
        by=top-.2
        for a,b,nn in (((-.8,.8),(.8,.8),(0,0,1.)),((-.8,-.8),(.8,-.8),(0,0,-1.)),((-.8,-.8),(-.8,.8),(-1.,0,0)),((.8,-.8),(.8,.8),(1.,0,0))): q([(a[0],by-.6,-1.6+a[1]),(b[0],by-.6,-1.6+b[1]),(b[0],by+2.8,-1.6+b[1]),(a[0],by+2.8,-1.6+a[1])],nn,mat)
        lathe(m,(0,by+2.8,-1.6),[(1.35,-.06),(.7,.9),(.02,2.7)],"snow",14)
    R_=roty(yaw); g=float(np.mean(ht(np.array([x,x+w,x-w]),np.array([z,z-d/2,z-d/2]))))-BASE-.10
    m.P=[p@R_.T+[x,g,z] for p in m.P]; m.N=[n@R_.T for n in m.N]; return m
END=266. # the lane and its fences come this far toward the home page's view, in under the mist
def lane_strip(m):
    """The lane as a strip lying on the snow, for the pages that see the village from far off."""
    zs=np.arange(END-2,-248,-3.); us=np.linspace(-1,1,5); A,B=np.meshgrid(zs,us,indexing="ij"); X=lane(A)+B*3.3; p=np.stack([X,ht(X,A)-BASE+.28,A],-1).reshape(-1,3); m.add(p,np.tile([0,1.,0],(len(p),1)),grid(len(zs),5),"lane",np.stack([B.ravel(),A.ravel()*.1,np.full(A.size,1.)],1))
