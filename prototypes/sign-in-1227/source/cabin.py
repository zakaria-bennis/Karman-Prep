import sys; sys.path.insert(0,sys.path[0])
from kit import *
W,D,WALL=3.25,5.4,2.72; PITCH=np.radians(39); TAN=np.tan(PITCH); RIDGE=WALL+W*TAN
LR=.152; STEP=.272
DOOR=(-.52,.52,0,2.08); WINS=[(-2.35,-1.2,.95,2.0),(1.2,2.35,.95,2.0)]
SIDEWIN=(-3.4,-2.2,.95,1.95) # z range on both long walls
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
def window(m,c,w,h,axis,sg,seed):
    """Frame, bars, sill with snow, and the lit pane set back. axis 0: faces z; 1: faces x."""
    def put(dx,dy,dz,sx,sy,sz,mat="trim",b=.012,g=0,**k):
        if axis==0: box(m,(c[0]+dx,c[1]+dy,c[2]+dz*sg),(sx,sy,sz),mat,b,grain=g,**k)
        else: box(m,(c[0]+dz*sg,c[1]+dy,c[2]+dx),(sz,sy,sx),mat,b,grain={0:2,1:1}[g],**k)
    f=.11
    for s in (-1,1): put(s*(w/2+f/2-.01),0,.16,f,h+2*f,.10,g=1)
    put(0,h/2+f/2,.17,w+2*f+.08,f,.12); put(0,-h/2-f/2,.19,w+2*f+.12,.08,.2)
    put(0,0,.07,.045,h,.05,g=1); put(0,.06,.07,w,.045,.05)
    for s in (-1,1): put(s*(w/2-.02),0,.06,.05,h,.06,g=1)
    put(0,h/2-.02,.06,w,.05,.06); put(0,-h/2+.02,.06,w,.05,.06)
    n=14; u=np.linspace(-.5,.5,n); A,B=np.meshgrid(u,u,indexing="ij"); z=np.full_like(A,.02*sg)
    P=np.stack([c[0]+A*w,c[1]+B*h,c[2]+z],-1) if axis==0 else np.stack([c[0]+z,c[1]+B*h,c[2]+A*w],-1)
    N=np.zeros_like(P); N[...,2 if axis==0 else 0]=sg
    m.add(P.reshape(-1,3),N.reshape(-1,3),grid(n,n),"glass",np.stack([A.ravel()+.5,B.ravel()+.5,np.full(A.size,seed)],1))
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
    nx,nz=150,120; u=np.linspace(-1,1,nx); v=np.linspace(-1,1,nz); u=np.sign(u)*np.abs(u)**.72; v=np.sign(v)*np.abs(v)**.72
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
            L=.08+.40*R.random()**2; y=RIDGE-ex*TAN+.06; tube(m,(s*(ex+.02),y,z),(s*(ex+.02),y-L,z),.004+.055*L**.6,"ice",.03,8,.12,False,.002)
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
    for i in range(520):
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
        for i in range(n*4): tube(m,pts[i],pts[i+1],.007,"metal",.2,5,0,False)
        for i in range(1,n+1):
            p=np.array(pts[i*4-2]); th=np.linspace(0,np.pi,8); lathe(m,p-[0,.045,0],np.stack([.030*np.sin(th),-.038*np.cos(th)],1),"bulb",10); BULBS.append(tuple(p-[0,.05,-.02]))
BULBS=[]
def cabin(open_=0.):
    m=Mesh()
    front=[(DOOR[0]-.07,DOOR[1]+.07,-1,DOOR[3]+.08)]+[(a-.08,b+.08,c-.06,d+.07) for a,b,c,d in WINS]
    n=int((WALL)/STEP)
    for i in range(n+1):
        y=.10+i*STEP; out=.30
        for a,b in runs(-W-out,W+out,y,front): tube(m,(a,y,0),(b,y,0),LR)
        tube(m,(-W-out,y,-D),(W+out,y,-D),LR,res=.16,nr=10)
        for s in (-1,1):
            for a,b in runs(-D-out,out,y+STEP/2,[(SIDEWIN[0]-.08,SIDEWIN[1]+.08,SIDEWIN[2]-.06,SIDEWIN[3]+.07)]): tube(m,(s*W,y+STEP/2-.0,a),(s*W,y+STEP/2,b),LR)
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
    for s in (-1,1): window(m,(s*(W+.02),(SIDEWIN[2]+SIDEWIN[3])/2,(SIDEWIN[0]+SIDEWIN[1])/2),SIDEWIN[1]-SIDEWIN[0],SIDEWIN[3]-SIDEWIN[2],1,s,s*7.)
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
    if open_: room(m)
    return m
def room(m):
    """What is seen through the open door: a warm room with a table, a shelf of books, a rug."""
    x,z1=W-.2,-D+.2
    box(m,(0,.02,(z1)/2-.1),(2*x,.05,-z1),"room",.01,.16,grain=2)
    for i in range(10): tube(m,(-x,.15+i*STEP,z1),(x,.15+i*STEP,z1),.145,"room",.12,12)
    box(m,(0,WALL+.12,z1/2),(2*x,.08,-z1),"room",.01,.3,grain=2)
    for k,y in enumerate((1.05,1.50,1.95)):
        box(m,(-.02,y,z1+.32),(1.5,.04,.26),"board",.006); a=-.70
        while a<.62:
            w=.025+.035*R.random(); h=.2+.10*R.random()
            if R.random()<.12: a+=.09; continue
            box(m,(a+w/2,y+.02+h/2,z1+.34),(w-.003,h,.17),"paper",.006,.1); a+=w
    box(m,(.25,.74,-2.9),(1.25,.05,.75),"board",.012); 
    for a in (-.32,.82):
        for b in (-3.2,-2.6): box(m,(a,.37,b),(.07,.72,.07),"board",.01,grain=1)
    lathe(m,(.55,.77,-2.9),[(.09,0),(.09,.015),(.02,.03),(.018,.24)],"metal",24); lathe(m,(.55,.98,-2.9),[(.17,0),(.105,.2)],"lamp",32)
    box(m,(-.02,.79,-2.86),(.24,.035,.17),"paper",.006,rot=roty(.3)); box(m,(-.03,.82,-2.86),(.22,.028,.16),"paper",.006,rot=roty(-.1))
    box(m,(0,.055,-1.5),(1.5,.02,1.9),"cloth",.008,.08)
EMIT=[ # centre, half u, half v, normal, strength
 ((-1.775,1.475,.12),(.55,0,0),(0,.5,0),(0,0,1),1.),((1.775,1.475,.12),(.55,0,0),(0,.5,0),(0,0,1),1.),
 ((-W-.12,1.45,-2.8),(0,0,.58),(0,.48,0),(-1,0,0),1.),((W+.12,1.45,-2.8),(0,0,.58),(0,.48,0),(1,0,0),1.)]
def ground_lake(x,z):
    """The same clearing on a shore: it runs down into the water in front and at both sides."""
    from numpy import clip
    s=lambda t:t*t*(3-2*t); edge=5.6+1.1*(fbm(x*.35+9,x*0+2,3)-.5)*2-.0020*x*x*1.4
    f=s(clip((z-edge+1.6)/4.2,0,1)); sx=s(clip((np.abs(x+.4+.5*np.sin(z*.6))-6.6)/4.5,0,1)); return ground(x,z)*(1-f)-1.55*np.maximum(f,sx)-.12*f
def ice_edge(m): pass
def bridge():
    m=Mesh(); y=.02; z=1.25; w=1.5
    while z<46:
        l=.19+.03*R.random(); box(m,(.0+.03*(R.random()-.5),y-.03+.012*R.random(),z+l/2),(w+.08*R.random(),.055,l-.018),"board",.012,.12,rot=roty(.02*(R.random()-.5)),grain=0); z+=l
    for s in (-1,1):
        tube(m,(s*.62,y-.16,1.1),(s*.62,y-.16,46),.085,res=.5,nr=8)
        # snow left along both sides where nobody walks
        nz=700; zz=np.linspace(1.3,46,nz); xx=np.linspace(0,1,12); A,B=np.meshgrid(xx,zz,indexing="ij"); wd=.17+.20*fbm(B*.9+s*4,B*0+2,3); X=s*(w/2+.03-A*wd); q=np.clip(np.minimum(A,1-A)*2,0,1); H=.10*np.sqrt(1-(1-q)**2)*(.5+1.0*fbm(B*1.3+s*9,A*1.5+1))
        p=np.stack([X,y+H,B],-1).reshape(-1,3); f=grid(12,nz); n=normals(p,f); n*=np.sign(n[:,1:2]+1e-9); m.add(p,n,f,"snow",p)
    k=0
    for z in np.arange(4.4,46,4.2):
        for s in (-1,1):
            tube(m,(s*.80,-1.4,z),(s*.80,1.02,z),.065,res=.12,nr=12); snowcap(m,s*.80-.075,s*.80+.075,z-.075,z+.075,1.02,.09,k,14,.07)
            if (k//2)%2==0 and s==(1 if k%8<4 else -1):
                pass
            k+=1
        s=1 if int(round((z-4.4)/4.2))%2 else -1
        c=np.array([s*.80,.80,z]); LAMPS.append((c[0]-s*.19,c[1]-.02,z+.0)); lantern_side(m,c,s)
    for s in (-1,1):
        zs=np.arange(4.4,46,4.2)
        for a,b in zip(zs[:-1],zs[1:]):
            t=np.linspace(0,1,9); pts=np.stack([np.full(9,s*.80),.93-.16*4*t*(1-t),a+(b-a)*t],1)
            for i in range(8): tube(m,pts[i],pts[i+1],.014,"cloth" if False else "board",.3,6,.05,False)
    return m
LAMPS=[]
def lantern_side(m,c,s):
    box(m,c+[-s*.12,.14,0],(.2,.022,.022),"metal",.004); q=c+np.array([-s*.19,-.02,0])
    lathe(m,q+[0,.10,0],[(.002,.07),(.024,.055),(.075,0),(.075,-.01),(.002,-.01)],"metal",16); lathe(m,q,[(.002,-.105),(.065,-.105),(.065,-.09),(.002,-.088)],"metal",16)
    for a in range(4): box(m,q+[.05*np.cos(a*1.571+.785),0,.05*np.sin(a*1.571+.785)],(.008,.19,.008),"metal",.002)
    lathe(m,q,[(.040,-.085),(.043,0),(.038,.085)],"lamp",12)
WX0,WX1,WY0,WY1=-2.05,1.15,.98,2.80
def inside():
    """The wall with the big window, from inside. The eye stands at z>0 and looks out toward -z."""
    m=Mesh(); lr=.158; st=.284; y=.06-.284*24
    while y<3.6:
        for a,b in runs(-6,8,y,[(WX0-.05,WX1+.05,WY0-.02,WY1+.02)]): tube(m,(a,y,0),(b,y,0),lr,res=.05,nr=22)
        y+=st
    for a,b,c,d in ((-6,WX0-.02,-7.,3.7),(WX1+.02,8,-7.,3.7),(WX0-.1,WX1+.1,-7.,WY0-.04),(WX0-.1,WX1+.1,WY1+.04,3.7)): box(m,((a+b)/2,(c+d)/2,-.05),(b-a,d-c,.12),"board",.01,.25)
    f=.13
    for x in (WX0-f/2+.02,WX1+f/2-.02): box(m,(x,(WY0+WY1)/2,.13),(f,WY1-WY0+.1,.12),grain=1,res=.06)
    box(m,((WX0+WX1)/2,WY1+f/2,.15),(WX1-WX0+.44,f+.03,.15),res=.06)
    # reveal, then the sash and its bars
    for x in (WX0+.0,WX1-.0): box(m,(x,(WY0+WY1)/2,-.03),(.05,WY1-WY0,.24),grain=1,res=.06)
    box(m,((WX0+WX1)/2,WY1,-.03),(WX1-WX0,.05,.24),res=.06)
    w=WX1-WX0
    for i in (0,1,2,3): 
        x=WX0+w*i/3; t=.075 if i in (0,3) else .05; box(m,(x+(.03 if i==0 else -.03 if i==3 else 0),(WY0+WY1)/2,-.10),(t,WY1-WY0,.05),grain=1,res=.06)
    for y in (WY0+.03,WY0+(WY1-WY0)*.62,WY1-.03): box(m,((WX0+WX1)/2,y,-.10),(w,.05 if y>WY0+.1 else .07,.05),res=.06)
    box(m,((WX0+WX1)/2,WY0-.035,.17),(w+.5,.07,.62),res=.05,b=.02)
    # snow piled against the glass outside
    for i in range(3): snowcap(m,WX0+w*i/3-.02,WX0+w*(i+1)/3+.02,-.42,-.13,WY0-.02,.15+.07*(i!=1),i*3.,26,.12)
    sy=WY0
    # books lying down, a mug on them, books standing, the lamp
    bx=-1.45
    for i,(bw,bh,bd) in enumerate(((.33,.045,.24),(.30,.036,.22),(.27,.05,.20))):
        yy=sy+sum((.045,.036,.05)[:i])+bh/2+.001; box(m,(bx,yy,.22),(bw,bh-.012,bd),"trim",.004,.04,rot=roty((.14,-.10,.22)[i])); 
        for q in (-1,1): box(m,(bx,yy+q*(bh/2-.003),.22),(bw+.012,.006,bd+.012),"paper",.002,.04,rot=roty((.14,-.10,.22)[i]))
    c=(bx+.02,sy+.133,.21); lathe(m,c,[(.002,.004),(.034,.004),(.043,.012),(.046,.05),(.046,.098),(.043,.100),(.040,.097),(.039,.05),(.036,.02),(.002,.018)],"china",48)
    th=np.linspace(-1.35,1.35,14)
    for a,b in zip(th[:-1],th[1:]): tube(m,(c[0]+.044+.032*np.cos(a),c[1]+.052+.032*np.sin(a),c[2]),(c[0]+.044+.032*np.cos(b),c[1]+.052+.032*np.sin(b),c[2]),.0065,"china",.02,10,0,False)
    x=.38
    for i,(t,h,d) in enumerate(((.042,.25,.18),(.030,.22,.16),(.050,.27,.19),(.036,.24,.17),(.028,.21,.15))): box(m,(x+t/2,sy+h/2+.002,.18),(t-.002,h,d),"paper",.005,.05,grain=1); x+=t
    box(m,(x+.055,sy+.115,.18),(.036,.24,.17),"paper",.005,.05,rot=rotz(.30),grain=1)
    L=np.array(LAMP_IN); lathe(m,(L[0],sy,L[2]),[(.002,.0),(.085,.0),(.088,.012),(.05,.026),(.016,.04),(.014,.10),(.024,.13),(.014,.16),(.012,.25),(.002,.25)],"metal",40)
    lathe(m,(L[0],sy+.23,L[2]),[(.135,.0),(.128,.05),(.085,.19),(.083,.19),(.126,.05),(.133,.0)],"lamp",56)
    # a curtain drawn to the left
    nu,nv=130,50; A,B=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv),indexing="ij"); gather=.70+.30*np.abs(B-.40)**1.2*1.4; X=WX0-.52+A*.62*gather; Y=.62+B*2.42; amp=.05*(.6+.6*B); Z=.31+amp*np.sin(A*46+1.2*np.sin(B*3))+.02*np.sin(A*21+B*5)
    p=np.stack([X,Y,Z],-1).reshape(-1,3); f=grid(nu,nv); n=normals(p,f); n*=np.sign(n[:,2:3]+1e-9); m.add(p,n,f,"cloth",np.stack([A.ravel(),B.ravel(),np.full(A.size,2.)],1))
    tube(m,(WX0-.75,3.07,.31),(WX1+.5,3.07,.31),.022,"metal",.1,14,0); 
    # ceiling beams
    for x in (-3.4,.0,3.4): box(m,(x,3.42,2.),(.26,.26,5.),"board",.03,.15,grain=2,wob=.01)
    box(m,(1,3.60,2.),(14,.06,5.),"board",.01,.3,grain=2)
    return m
LAMP_IN=(.93,1.30,.24)
