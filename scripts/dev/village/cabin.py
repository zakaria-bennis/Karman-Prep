import sys; sys.path.insert(0,sys.path[0])
from kit import *
W,D,WALL=3.25,5.4,2.72; PITCH=np.radians(39); TAN=np.tan(PITCH); RIDGE=WALL+W*TAN
LR=.152; STEP=.272
DOOR=(-.52,.52,0,2.08); WINS=[(-2.35,-1.2,.95,2.0),(1.2,2.35,.95,2.0)]
SIDEWIN=(-3.25,-1.65,.88,2.02) # z range on the long wall by the lane: the way in goes through its right-hand lower pane
BACK=(-1.95,.75,.90,2.55) # the big window in the back wall, looking up the lane
PANES=[] # every pane of real glass: centre, half across, half up, outward
def ground(x,z):
    """Metres over the clearing's own level: drifts against the walls, a trodden way to the door."""
    dx=np.maximum(np.abs(x)-W,0); dz=np.maximum(np.maximum(z,-D-z),0); d=np.hypot(dx,dz)
    drift=.34*np.exp(-d/.55)*(.45+1.1*fbm(x*.7+3,z*.7+8)); way=np.exp(-((x-pathx(z))/.62)**2)*(z>-1)
    drift=drift*(1-.93*way)
    roll=.34*(fbm(x*.16+40,z*.16+12,3)-.5)+.09*(fbm(x*.7+4,z*.7+31,3)-.5)
    r=drift+roll*(1-np.exp(-(d/3)**2)*.8)-.06*way*np.exp(-np.maximum(z,0)/9)
    return np.where((np.abs(x)<W-.1)&(z<.22)&(z>-D+.1),-.35,np.where((np.abs(x)<.80)&(z<1.0)&(z>0),-.12,r))
def pathx(z): z=np.maximum(z,0); return .02+1.5*np.sin(z*.17)*(1-np.exp(-z/5))+.10*z
def runs(lo,hi,y,cuts):
    seg=[(lo,hi)]
    for a,b,y0,y1 in cuts:
        if y0-.06<y<y1+.06:
            seg=[s for l,h in seg for s in ((l,min(h,a)),(max(l,b),h)) if s[1]-s[0]>.12]
    return seg
def window(m,c,w,h,axis,sg,seed,bar=.06):
    """Frame, bars, sill with snow, and the lit pane set back. axis 0: faces z; 1: faces x."""
    def put(dx,dy,dz,sx,sy,sz,mat="trim",b=.012,g=0,**k):
        if axis==0: box(m,(c[0]+dx,c[1]+dy,c[2]+dz*sg),(sx,sy,sz),mat,b,grain=g,**k)
        else: box(m,(c[0]+dz*sg,c[1]+dy,c[2]+dx),(sz,sy,sx),mat,b,grain={0:2,1:1}[g],**k)
    f=.11
    for s in (-1,1): put(s*(w/2+f/2-.01),0,.16,f,h+2*f,.10,g=1)
    put(0,h/2+f/2,.17,w+2*f+.08,f,.12); put(0,-h/2-f/2,.19,w+2*f+.12,.08,.2)
    put(0,0,.07,.045,h,.05,g=1); put(0,bar,.07,w,.045,.05)
    for s in (-1,1): put(s*(w/2-.02),0,.06,.05,h,.06,g=1)
    put(0,h/2-.02,.06,w,.05,.06); put(0,-h/2+.02,.06,w,.05,.06)
    for s in (-1,1): put(s*(w/2+.02),0,-.03,.05,h+.06,.26,g=1); put(s*(w/2+f/2),0,-.20,f,h+2*f,.05,g=1)
    put(0,h/2+.02,-.03,w+.06,.05,.26); put(0,h/2+f/2,-.20,w+2*f+.06,f,.06); put(0,-h/2-.02,-.03,w+.06,.05,.26); put(0,-h/2-f/2,-.24,w+2*f+.1,.06,.16)
    for a in (-1,1):
        for y0,y1 in ((-h/2,bar),(bar,h/2)):
            q=(c[0]+a*w/4,c[1]+(y0+y1)/2,c[2]+.065*sg) if axis==0 else (c[0]+.065*sg,c[1]+(y0+y1)/2,c[2]+a*w/4)
            PANES.append((q,(w/4,0,0) if axis==0 else (0,0,w/4),(0,(y1-y0)/2,0),(0,0,sg) if axis==0 else (sg,0,0)))
    # snow on the sill
    if axis==0: snowcap(m,c[0]-w/2-.13,c[0]+w/2+.13,min(c[2]+.09*sg,c[2]+.31*sg),max(c[2]+.09*sg,c[2]+.31*sg),c[1]-h/2-f/2+.035,.09,seed,18,.07)
    else: snowcap(m,min(c[0]+.09*sg,c[0]+.31*sg),max(c[0]+.09*sg,c[0]+.31*sg),c[2]-w/2-.13,c[2]+w/2+.13,c[1]-h/2-f/2+.035,.09,seed,18,.07)
def roof(m):
    ex=W+.62; z0,z1=.95,-D-.5; T=.13
    # slab of boards, seen from under and at the edges
    for s in (-1,1):
        L=ex/np.cos(PITCH); rot=rotz(-s*PITCH); mid=np.array([s*ex/2,RIDGE-ex/2*TAN+.16,(z0+z1)/2])
        box(m,mid,(L,T,z0-z1),"board",.02,.14,rot,grain=2)
        for z in (z0-.03,z1+.03): box(m,(s*ex/2,RIDGE-ex/2*TAN+.10,z),(L+.05,.26,.06),"board",.015,.12,rot,grain=0)
        for z in np.arange(z1+.4,z0-.2,.72): tube(m,(s*(ex-.05),RIDGE-(ex-.05)*TAN+.04,z),(s*W*.8,RIDGE-W*.8*TAN+.04,z),.065,nr=10,res=.12)
    for x,y in ((0,RIDGE-.05),(-W+.05,WALL+.08),(W-.05,WALL+.08)): tube(m,(x,y,.1),(x,y,z0-.08),.13,nr=14)
    # the snow: one blanket over both sides, soft at the ridge, rounded and uneven at its lip
    nx,nz=76,60; u=np.linspace(-1,1,nx); v=np.linspace(-1,1,nz); u=np.sign(u)*np.abs(u)**.72; v=np.sign(v)*np.abs(v)**.72
    A,B=np.meshgrid(u,v,indexing="ij"); wob=lambda q,s:.07*(2*noise(q*1.4+s,q*0+s)-1)+.03*(2*noise(q*4.1+s,q*0+s*2)-1)
    zc,zh=(z0+z1)/2,(z0-z1)/2+.07; Z=zc+B*zh; hx=ex+.08+wob(Z,3.)*1.3; X=A*hx; Z=Z+B**9*wob(X,7.)
    e=np.minimum((1-np.abs(A))*hx/np.cos(PITCH),(1-np.abs(B))*zh); q=np.clip(e/.30,0,1)
    t=(.37+.16*(fbm(X*.55+2,Z*.55+9,3)-.5)+.03*(fbm(X*2.2,Z*2.2)-.5))*np.sqrt(np.clip(1-(1-q)**2,0,1)); line=RIDGE+.22-np.sqrt(X*X+.20**2)*TAN+.20*TAN
    # sags between, and lies lower at the lip
    Y=line+t-.10*(1-q)**2
    top=np.stack([X,Y,Z],-1); p=top.reshape(-1,3); f=grid(nx,nz); n=normals(p,f); n*=np.sign(n[:,1:2]+1e-9)
    m.add(p,n,f,"snow",p)
    # its underside at the lip
    ring=np.concatenate([top[:,0],top[-1,1:],top[-2::-1,-1],top[0,-2::-1]]); c=np.array([0,0,zc]); inn=ring.copy(); inn[:,0]-=np.sign(ring[:,0])*np.minimum(.16,np.abs(ring[:,0])); inn[:,2]-=np.sign(ring[:,2]-zc)*.14; inn[:,1]-=.05
    k=len(ring); pp=np.concatenate([ring,inn]); ff=np.concatenate([[[i,(i+1)%k,k+(i+1)%k],[i,k+(i+1)%k,k+i]] for i in range(k)]).reshape(-1,3)
    out=ring-c; out[:,1]=-.9; m.add(pp,np.concatenate([out,out]),ff,"snow",pp)
    # icicles
    for s in (-1,1):
        for t_ in R.random(26):
            x=s*ex*(.12+.9*t_); y=RIDGE+.10-abs(x)*TAN; L=.07+.34*R.random()**2.2; tube(m,(x,y,z0+.03+.03*R.random()),(x,y-L,z0+.04),.004+.055*L**.6,"ice",.03,8,.12,False,.002)
        for z in z1+(z0-z1)*R.random(26):
            L=.08+.40*R.random()**2; y=RIDGE-ex*TAN+.06
            if s>0 and SIDEWIN[0]-.3<z<SIDEWIN[1]+.3: L*=.3
            tube(m,(s*(ex+.02),y,z),(s*(ex+.02),y-L,z),.004+.055*L**.6,"ice",.03,8,.12,False,.002)
def chimney(m,cx=2.0,cz=-2.0,top=6.0,w=.92,d=.80,lo=3.0):
    y=lo; k=0
    while y<top:
        h=.15+.09*R.random()
        for ax,L,o in ((0,w,d),(2,d,w)):
            for s in (-1,1):
                a=-L/2-(.08 if k%2==(ax>0) else 0)
                while a<L/2-.02:
                    l=min(.18+.24*R.random(),L/2+.02-a+.06); c=[cx,y+h/2,cz]; c[ax]+=a+l/2; c[2-ax]+=s*(o/2-.05+.03*R.random()); sz=[0,h-.018,0]; sz[ax]=l-.02; sz[2-ax]=.2
                    box(m,c,sz,"stone",.05,.05,wob=.018); a+=l
        y+=h;k+=1
    box(m,(cx,y/2+lo/2,cz),(w-.12,y-lo,d-.12),"stone",.02,.2)
    box(m,(cx,top+.10,cz),(w+.22,.12,d+.22),"stone",.03,.08,wob=.01); snowcap(m,cx-w/2-.13,cx+w/2+.13,cz-d/2-.13,cz+d/2+.13,top+.15,.24,5,26,.18)
def wreath(m,c,r=.25):
    for i in range(300):
        a=R.random()*6.283; b=R.random()*6.283; q=.075*R.random()**.4; p=np.array([(r+q*np.cos(b))*np.cos(a),(r+q*np.cos(b))*np.sin(a),.05+q*.6*np.sin(b)])+c
        d=np.array([-np.sin(a),np.cos(a),0])*.8+np.array([np.cos(b)*np.cos(a),np.cos(b)*np.sin(a),.8*abs(np.sin(b))])*.7+R.normal(size=3)*.2; d/=np.linalg.norm(d)
        s=np.cross(d,[0,0,1.]); s/=np.linalg.norm(s)+1e-6; L=.055+.03*R.random(); q3=np.stack([p-s*.006,p+s*.006,p+d*L]); m.add(q3,np.tile(np.array([0,.25,1.])+d*.5,(3,1)),[[0,1,2]],"leaf",np.stack([[0,0,1.],[0,1,.5],[i,i,i]],1))
    for i in range(16):
        a=R.random()*6.283; rr=r+.05*(R.random()-.5); th=np.linspace(0,np.pi,7); lathe(m,np.array([rr*np.cos(a),rr*np.sin(a),.11])+c,np.stack([.017*np.sin(th),-.017*np.cos(th)],1),"berry",8)
def lantern(m,c):
    c=np.array(c,float); box(m,c+[0,.30,-.12],(.03,.03,.28),"metal",.006); box(m,c+[0,.25,0],(.012,.10,.012),"metal",.003)
    lathe(m,c+[0,.13,0],[(.002,.09),(.03,.07),(.10,0),(.10,-.012),(.002,-.012)],"metal",20); lathe(m,c,[(.002,-.135),(.085,-.135),(.085,-.115),(.002,-.112)],"metal",20)
    for a in range(4): box(m,c+[.065*np.cos(a*1.571+.785),0,.065*np.sin(a*1.571+.785)],(.010,.24,.010),"metal",.003)
    lathe(m,c,[(.052,-.11),(.056,0),(.050,.11)],"lamp",16)
def bulbs(m):
    ex=W+.62; n=15
    for s in (-1,1):
        pts=[]
        for i in range(n*4+1):
            t=i/(n*4); x=s*ex*.97*t; sag=.05*np.sin(np.pi*((t*n/2.5)%1)); pts.append((x,RIDGE-.16-abs(x)*TAN-sag,1.02))
        for i in range(0,n*4,2): tube(m,pts[i],pts[i+2],.007,"metal",.2,5,0,False)
        for i in range(1,n+1):
            p=np.array(pts[i*4-2]); th=np.linspace(0,np.pi,8); lathe(m,p-[0,.045,0],np.stack([.030*np.sin(th),-.038*np.cos(th)],1),"bulb",10); BULBS.append(tuple(p-[0,.05,-.02]))
BULBS=[]
def cabin(open_=0.):
    m=Mesh(); PANES.clear(); R.bit_generator.state=np.random.default_rng(4).bit_generator.state
    front=[(DOOR[0]-.07,DOOR[1]+.07,-1,DOOR[3]+.08)]+[(a-.08,b+.08,c-.06,d+.07) for a,b,c,d in WINS]
    n=int((WALL)/STEP)
    for i in range(n+1):
        y=.10+i*STEP; out=.30
        for a,b in runs(-W-out,W+out,y,front): tube(m,(a,y,0),(b,y,0),LR)
        
        for a,b in runs(-W-out,W+out,y,[(BACK[0]-.05,BACK[1]+.05,BACK[2]-.02,BACK[3]+.02)]): tube(m,(a,y,-D),(b,y,-D),LR,res=.05,nr=22)
        for s in (-1,1):
            for a,b in runs(-D-out,out,y+STEP/2,[(SIDEWIN[0]-.08,SIDEWIN[1]+.08,SIDEWIN[2]-.06,SIDEWIN[3]+.07)] if s>0 else []): tube(m,(s*W,y+STEP/2-.0,a),(s*W,y+STEP/2,b),LR)
    y=.10+(n+1)*STEP
    while y<RIDGE-.2:
        h=(RIDGE-y)/TAN-.02
        if h>.1: tube(m,(-h,y,0),(h,y,0),LR); tube(m,(-h,y,-D),(h,y,-D),LR,res=.2,nr=10)
        y+=STEP
    # backing so no light leaks between logs
    for a,b,c,d in ((-W,DOOR[0]-.04,-.2,WALL+.3),(DOOR[1]+.04,W,-.2,WALL+.3)):
        for (x0,x1,y0,y1) in ([(a,WINS[0][0]-.04,c,d),(WINS[0][1]+.04,b,c,d),(WINS[0][0]-.05,WINS[0][1]+.05,c,WINS[0][2]-.03),(WINS[0][0]-.05,WINS[0][1]+.05,WINS[0][3]+.03,d)] if a<0 else [(a,WINS[1][0]-.04,c,d),(WINS[1][1]+.04,b,c,d),(WINS[1][0]-.05,WINS[1][1]+.05,c,WINS[1][2]-.03),(WINS[1][0]-.05,WINS[1][1]+.05,WINS[1][3]+.03,d)]):
            box(m,((x0+x1)/2,(y0+y1)/2,-.03),(x1-x0,y1-y0,.10),"board",.01,.2)
    box(m,(0,(DOOR[3]+WALL+.3)/2+.03,-.03),(1.2,WALL+.3-DOOR[3]-.02,.10),"board",.01,.2)
    for a,b,c,d in WINS: window(m,((a+b)/2,(c+d)/2,.02),b-a,d-c,0,1,a)
    window(m,(W+.02,(SIDEWIN[2]+SIDEWIN[3])/2,(SIDEWIN[0]+SIDEWIN[1])/2),SIDEWIN[1]-SIDEWIN[0],SIDEWIN[3]-SIDEWIN[2],1,1,7.,.20)
    # door: frame, planks, bands, handle, wreath
    for s in (-1,1): box(m,(s*(DOOR[1]+.06),DOOR[3]/2+.02,.14),(.13,DOOR[3]+.16,.16),"trim",grain=1)
    box(m,(0,DOOR[3]+.07,.15),(1.42,.14,.2),"trim"); box(m,(0,.03,.2),(1.2,.08,.34))
    dm=Mesh(); k=6; w=1.04/k
    for i in range(k): box(dm,(-.52+w*(i+.5),1.05,0),(w-.008,2.0,.055),"door",.010,.1,grain=1)
    for y in (.42,1.72): box(dm,(0,y,.04),(.98,.13,.035),"door",.01,.1)
    box(dm,(.41,1.02,.045),(.045,.17,.02),"metal",.008); tube(dm,(.41,1.05,.05),(.41,1.05,.10),.014,"metal",.03,8,0); tube(dm,(.41,1.05,.10),(.30,1.05,.10),.013,"metal",.03,8,0)
    wreath(dm,np.array([0,1.38,.045]))
    rot=roty(-open_); piv=np.array([-.52,0,0])
    for p,n_,f,ma,u in zip(dm.P,dm.N,dm.F,dm.M,dm.U):
        m.P.append((p-piv)@rot.T+piv+[0,0,.10-.02*bool(open_)]);m.N.append(n_@rot.T);m.F.append(f+m.n);m.M.append(ma);m.U.append(u)
    m.n+=dm.n
    roof(m); chimney(m); lantern(m,(.90,1.80,.34)); lantern(m,(-.90,1.80,.34)); bulbs(m)
    # steps and woodpile
    box(m,(0,-.02,.62),(1.7,.14,.75),"board",.02,.1); snowcap(m,-.84,-.42,.3,.98,.045,.07,2,16,.08); snowcap(m,.5,.84,.3,.98,.045,.07,8,16,.08)
    for r_,c_ in enumerate((7,6,5,3)):
        for i in range(c_): 
            rr=.105+.02*R.random(); tube(m,(W+.75+.225*(i+r_*.5)+.01*R.random(),.14+.195*r_,.30+.05*R.random()),(W+.75+.225*(i+r_*.5),.14+.195*r_,-.32),rr,"log",.05,12,.08)
    snowcap(m,W+.95,W+2.0,-.36,.34,.80,.17,3,24,.2)
    from inside import furnish; furnish(m)
    return m
EMIT=[ # centre, half u, half v, normal, strength
 ((-1.775,1.475,.12),(.55,0,0),(0,.5,0),(0,0,1),1.),((1.775,1.475,.12),(.55,0,0),(0,.5,0),(0,0,1),1.),
 ((W+.12,1.45,-2.45),(0,0,.75),(0,.52,0),(1,0,0),1.),((-.5,1.7,-D-.2),(1.2,0,0),(0,.72,0),(0,0,-1),.8)]
