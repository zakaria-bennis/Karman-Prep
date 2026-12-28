# The room inside our cabin, in the cabin's own metres: floor at 0, back wall at z=-D with the big window over a writing table.
from kit import *
W,D=3.25,5.4; LAMP=(.40,1.17,-4.92); PEND=(-.2,2.36,-1.7)
def book_row(m,x0,x1,y,z,along,rg,hs=(.21,.30),dp=.19,lean=True):
    a=x0
    while a<x1-.03:
        w=.024+.034*rg.random(); h=rg.uniform(*hs)
        if rg.random()<.07: a+=.07; continue
        d=dp*rg.uniform(.85,1.); c=(a+w/2,y+h/2+.002,z) if along==0 else (z,y+h/2+.002,a+w/2); box(m,c,(w-.003,h,d) if along==0 else (d,h,w-.003),"paper",.006,.09,grain=1); a+=w
def lying(m,x,y,z,books,rg):
    for bw,bh,bd,an in books:
        box(m,(x,y+bh/2,z),(bw,bh-.012,bd),"trim",.004,.05,roty(an))
        for q in (0,1): box(m,(x,y+.003+q*(bh-.006),z),(bw+.014,.007,bd+.014),"paper",.002,.05,roty(an))
        box(m,(x-(bw/2+.004)*np.cos(an)*0,y+bh/2,z)-np.array([np.sin(an),0,np.cos(an)])*-(bd/2+.004),(bw+.014,bh,.008),"paper",.002,.05,roty(an)); y+=bh+.001
    return y
def mug(m,c,k=1.):
    lathe(m,c,np.array([(.002,.004),(.036,.004),(.044,.012),(.047,.05),(.047,.102),(.044,.104),(.041,.10),(.040,.05),(.036,.02),(.002,.018)])*k,"china",40); th=np.linspace(-1.35,1.35,12)
    for a,b in zip(th[:-1],th[1:]): tube(m,(c[0]+(.045+.033*np.cos(a))*k,c[1]+(.054+.033*np.sin(a))*k,c[2]),(c[0]+(.045+.033*np.cos(b))*k,c[1]+(.054+.033*np.sin(b))*k,c[2]),.007*k,"china",.02,9,0,False)
def plant(m,c,h,rg,n=26,pot=.085):
    c=np.array(c,float); lathe(m,c,[(.002,0),(pot*.72,0),(pot,pot*1.5),(pot*1.1,pot*1.5),(pot*1.1,pot*1.85),(pot*.95,pot*1.85),(pot*.9,pot*1.6),(.002,pot*1.6)],"clay",36)
    for i in range(n):
        a=rg.random()*6.283; L=h*rg.uniform(.6,1.1); out=rg.uniform(.25,1.)*L*.75; k=9; t=np.linspace(0,1,k); w=.022*h/.3*rg.uniform(.8,1.3)*np.sin(np.pi*(t*.92+.06))**.7
        mid=c+[0,pot*1.6,0]+np.stack([np.cos(a)*out*t**1.5,L*(t-.38*(out/L)*t**2.6),np.sin(a)*out*t**1.5],1); sd=np.array([-np.sin(a),0,np.cos(a)]); p=np.concatenate([mid-sd*w[:,None],mid+[0,-.004,0],mid+sd*w[:,None]]).reshape(3,k,3); f=grid(3,k); q=p.reshape(-1,3); nn=normals(q,f); nn*=np.sign(nn[:,1:2]+1e-9)
        m.add(q,nn,f,"plant",np.stack([np.tile(t,3),np.repeat([0.,.5,1.],k),np.full(3*k,i*.37)],1))
def picture(m,x,y,z,w,h,seed):
    f=.05
    for s in (-1,1): box(m,(x+s*(w/2+f/2),y,z),(f,h+2*f,.045),"door" if seed==9 else "board",.010,.08,grain=1)
    for s in (-1,1): box(m,(x,y+s*(h/2+f/2),z),(w,f,.045),"door" if seed==9 else "board",.010,.08)
    n=12; A,B=np.meshgrid(np.linspace(0,1,n),np.linspace(0,1,n),indexing="ij"); P=np.stack([x+(A-.5)*w,y+(B-.5)*h,np.full_like(A,z+.006)],-1).reshape(-1,3); m.add(P,np.tile([0,0,1.],(n*n,1)),grid(n,n),"picture",np.stack([A.ravel(),B.ravel(),np.full(n*n,seed*1.)],1))
    box(m,(x,y,z-.008),(w+.02,h+.02,.012),"board",.002,.3)
def drape(m,pts,w,th,mat,sd,n=40,k=14):
    """A blanket laid over something: a strip that follows pts, w wide."""
    pts=np.array(pts,float); s=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]); t=np.linspace(0,s[-1],n); C=np.stack([np.interp(t,s,pts[:,i]) for i in range(3)],1); sd=np.array(sd,float); T_=np.gradient(C,axis=0); nr=np.cross(sd,T_); nr/=np.linalg.norm(nr,axis=1,keepdims=True)+1e-9; nr*=np.sign(nr[n//2,1]+1e-9)
    v=np.linspace(-1,1,k); wv=.010*np.sin(t[:,None]*17+v[None]*2.)+.008*np.sin(v[None]*9+t[:,None]*6); p=C[:,None]+sd*(v[None,:,None]*w/2)+nr[:,None]*(th+wv[...,None]); q=p.reshape(-1,3); f=grid(n,k); nn=normals(q,f); nn*=np.sign((nn*np.repeat(nr,k,0)).sum(1,keepdims=True)+1e-9)
    m.add(q,nn,f,mat,np.stack([np.repeat(t,k),np.tile(v*w/2,n),np.full(len(q),3.)],1))
def turned(m,part,at,yaw):
    q=Mesh(); part(q); R_=roty(yaw)
    for p,n_,f,ma,u in zip(q.P,q.N,q.F,q.M,q.U): m.P.append(p@R_.T+at);m.N.append(n_@R_.T);m.F.append(f+m.n);m.M.append(ma);m.U.append(u)
    m.n+=q.n
def armchair(m):
    box(m,(0,.31,0),(.70,.20,.70),"chair",.05,.06); box(m,(0,.46,.03),(.56,.15,.64),"chair",.065,.05)
    box(m,(0,.74,-.31),(.72,.80,.19),"chair",.09,.05,rotx(-.16)); box(m,(0,.76,-.21),(.54,.56,.13),"chair",.06,.05,rotx(-.16))
    for s in (-1,1):
        box(m,(s*.40,.42,.0),(.17,.44,.74),"chair",.08,.05)
        for z in (-.28,.28): tube(m,(s*.32,.22,z),(s*.34,0,z*1.06),.026,"board",.05,10,0,True,.018)
    drape(m,[(.18,.50,.40),(.18,.56,.04),(.18,.66,-.06),(.18,1.12,-.22),(.18,1.21,-.36),(.18,1.10,-.53),(.18,.62,-.50)],.36,.030,"wool",(1,0,0),60,16)
    box(m,(-.13,.68,-.07),(.36,.34,.13),"wool",.062,.03,rotx(-.30)@rotz(.12))
def chair(m):
    box(m,(0,.45,0),(.43,.04,.41),"board",.014,.06)
    for s in (-1,1):
        tube(m,(s*.18,0,.17),(s*.17,.44,.16),.019,"board",.06,10,.03); tube(m,(s*.18,0,-.18),(s*.17,.44,-.17),.019,"board",.06,10,.03); tube(m,(s*.18,.44,.18),(s*.20,.98,.25),.018,"board",.06,10,.03)
        tube(m,(s*.18,.2,.17),(s*.18,.2,-.18),.012,"board",.1,8,.03)
    for y,z in ((.62,.205),(.76,.222),(.90,.240)): box(m,(0,y,z),(.37,.07,.018),"board",.008,.06)
def furnish(m):
    rg=np.random.default_rng(21); z=-D; x0,x1,y0,y1=-1.95,.75,.90,2.55; w=x1-x0; w3=w/3
    from cabin import PANES
    # floor, ceiling, beams
    for i in range(24): 
        a=-W+.14+i*(2*W-.28)/24; box(m,(a+.129,.01,-D/2),(.254,.05,D-.2),"room",.004,.10,grain=2)
    box(m,(0,2.93,-D/2),(2*W-.1,.05,D),"room",.01,.12,grain=2)
    for zz in (-4.55,-3.25,-1.95,-.65): box(m,(0,2.80,zz),(2*W-.2,.19,.17),"board",.02,.10,grain=0,wob=.008)
    for c,sz in (((0,-.03,-D/2),(2*W-.05,.03,D-.02)),((-W+.17,.09,-D/2),(.05,.17,D-.3)),((W-.17,.09,-D/2),(.05,.17,D-.3)),((0,.09,-D+.18),(2*W-.3,.17,.05))): box(m,c,sz,"board",.006,.12,grain=2 if sz[2]>1 else 0) # under the floor, and a skirting round it
    # the big window: casing, reveal, bars, real glass, a deep sill
    f=.12
    for x in (x0-f/2+.02,x1+f/2-.02): box(m,(x,(y0+y1)/2,z+.17),(f,y1-y0+.08,.07),grain=1,res=.06)
    box(m,((x0+x1)/2,y1+f/2,z+.18),(w+.34,f+.02,.09),res=.06)
    for x in (x0,x1): box(m,(x,(y0+y1)/2,z-.0),(.05,y1-y0,.30),grain=1,res=.06)
    box(m,((x0+x1)/2,y1,z),(w,.05,.30),res=.06); box(m,((x0+x1)/2,y0-.03,z+.13),(w+.40,.055,.52),res=.05,b=.018)
    yb=y0+(y1-y0)*.64
    for i in range(4): box(m,(x0+w3*i+(.03,0,0,-.03)[i],(y0+y1)/2,z-.07),(.075 if i in (0,3) else .045,y1-y0,.05),grain=1,res=.06)
    for y,t in ((y0+.03,.07),(yb,.042),(y1-.03,.06)): box(m,((x0+x1)/2,y,z-.07),(w,t,.05),res=.06)
    for i in range(3):
        for a,b in ((y0,yb),(yb,y1)): PANES.append(((x0+w3*(i+.5),(a+b)/2,z-.07),(w3/2,0,0),(0,(b-a)/2,0),(0,0,-1)))
        snowcap(m,x0+w3*i-.02,x0+w3*(i+1)+.02,z-.36,z-.11,y0-.03,.075+.03*(i!=1),i*3.,22,.10)
    # curtains, drawn back
    tube(m,(x0-.42,2.70,z+.27),(x1+.42,2.70,z+.27),.016,"metal",.1,12,0)
    for s,xa in ((1,x0-.36),(-1,x1+.36)):
        nu,nv=100,44; A,B=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv),indexing="ij"); tie=np.exp(-((B-.34)/.13)**2); X=xa+s*A*.40*(1-.42*tie); Y=.62+B*2.07; Z=z+.27+(.040-.018*tie)*np.sin(A*40+1.1*np.sin(B*3))+.012*np.sin(A*17+B*5); p=np.stack([X,Y,Z],-1).reshape(-1,3); fc=grid(nu,nv); n=normals(p,fc); n*=np.sign(n[:,2:3]+1e-9); m.add(p,n,fc,"cloth",np.stack([A.ravel(),B.ravel(),np.full(A.size,2.)],1)); tube(m,(xa-s*.01,1.30,z+.30),(xa+s*.25,1.30,z+.30),.022,"wool",.05,8,.1)
    # short curtains at the front windows, lit from the room
    for wa,wb in ((-2.35,-1.2),(1.2,2.35)):
        for s,xa in ((1,wa-.06),(-1,wb+.06)):
            nu,nv=60,20; A,B=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv),indexing="ij"); p=np.stack([xa+s*A*(.27+.10*B),.86+B*1.26,-.27+.022*np.sin(A*30)],-1).reshape(-1,3); fc=grid(nu,nv); n=normals(p,fc); n*=np.sign(n[:,2:3]+1e-9); m.add(p,n,fc,"cloth",np.stack([A.ravel(),B.ravel(),np.full(A.size,2.)],1))
    # the writing table
    ty=.76; box(m,(-.42,ty-.02,z+.60),(1.95,.045,.66),"board",.012,.05); box(m,(-.42,ty-.10,z+.60),(1.80,.11,.56),"board",.008,.08)
    box(m,(-.42,ty-.10,z+.885),(.52,.085,.012),"board",.006,.06); lathe(m,(-.42,ty-.10,z+.90),[(.002,.014),(.014,.012),(.014,-.012),(.002,-.014)],"metal",12)
    for a in (-1.27,.43):
        for b in (.36,.84): box(m,(a,.35,z+b),(.065,.70,.065),"board",.010,.10,grain=1)
    # on it, at the size they really are: a lamp, books, an open notebook, pencils, a mug
    L=(LAMP[0],ty,LAMP[2]); lathe(m,L,[(.002,.004),(.098,.004),(.10,.018),(.060,.034),(.022,.05),(.018,.12),(.034,.17),(.040,.21),(.028,.25),(.013,.28),(.012,.40),(.002,.40)],"china",44); lathe(m,L,[(.192,.30),(.186,.34),(.128,.56),(.124,.56),(.182,.34),(.188,.30)],"shade",60)
    top=lying(m,-1.10,ty,z+.56,[(.34,.052,.25,.10),(.31,.040,.23,-.12),(.29,.055,.21,.16)],rg); mug(m,(-1.08,top,z+.56),1.05)
    book_row(m,-.80,-.52,ty,z+.40,0,rg,(.23,.31),.20); box(m,(-.50,ty+.09,z+.40),(.022,.18,.15),"board",.006,.06,grain=1)
    for s in (-1,1): # the notebook's two pages, a little arched
        n=14; A,B=np.meshgrid(np.linspace(0,1,n),np.linspace(-1,1,n),indexing="ij"); X=s*A*.155; Y=.012+.016*np.sin(np.pi*np.minimum(A*1.15,1))**.8; Z=B*.115; R_=roty(.12); p=np.stack([X,Y,Z],-1).reshape(-1,3); fc=grid(n,n); nn=normals(p,fc); nn*=np.sign(nn[:,1:2]); m.add(p@R_.T+[-.16,ty,z+.76],nn@R_.T,fc,"trim",p)
    box(m,(-.16,ty+.005,z+.76),(.33,.010,.245),"paper",.003,.06,roty(.12)); tube(m,(-.05,ty+.036,z+.72),(.02,ty+.036,z+.85),.0042,"ochre",.05,7,0)
    lathe(m,(.10,ty,z+.42),[(.002,.004),(.036,.004),(.040,.01),(.040,.098),(.036,.10),(.034,.02),(.002,.018)],"clay",28)
    for i in range(6): a=i*1.05; tube(m,(.10+.012*np.cos(a),ty+.02,z+.42+.012*np.sin(a)),(.10+.040*np.cos(a),ty+.17+.02*(i%3),z+.42+.036*np.sin(a)),.0042,("ochre","red","blue")[i%3],.06,7,0)
    # on the sill
    plant(m,(-1.68,y0-.003,z+.20),.34,rg,30,.090); plant(m,(.56,y0-.003,z+.17),.20,rg,20,.062)
    turned(m,chair,np.array([-.30,.035,z+1.42]),.30)
    # the corner by the window: an armchair with a blanket, and a picture over it
    turned(m,armchair,np.array([-2.42,.035,z+1.02]),.62); picture(m,-2.77,1.78,z+.175,.44,.58,3)
    # a chest under the plain wall, blankets folded on it
    box(m,(2.02,.25,z+.44),(1.35,.40,.46),"board",.015,.07); box(m,(2.02,.475,z+.44),(1.42,.05,.51),"board",.014,.07)
    for a in (1.62,2.42): box(m,(a,.34,z+.675),(.05,.10,.015),"metal",.004)
    for i in range(3): box(m,(1.72,.535+.066*i,z+.44),(.50-.02*i,.064,.36),("wool","chair","wool")[i],.030,.05)
    # shelves of books along the wall across from the side window
    sx,za,zb=-W+.32,-3.70,-.70
    for zz in (za,(za+zb)/2,zb): box(m,(sx,1.10,zz),(.27,2.12,.035),"board",.006,.12,grain=1)
    for k,y in enumerate((.10,.52,.92,1.30,1.68,2.14)):
        box(m,(sx,y,(za+zb)/2),(.27,.032,zb-za),"board",.006,.12,grain=2)
        if k<5:
            for a,b in ((za,(za+zb)/2),((za+zb)/2,zb)):
                e=b-.05-(rg.random()*.45 if k%2 else 0); book_row(m,a+.04,e,y+.016,sx+.02,2,rg,(.20,.30),.20)
    mug(m,(sx+.02,2.158,-1.2),1.3); plant(m,(sx+.02,2.156,-3.1),.26,rg,24,.075); lying(m,sx+.02,2.158,-2.2,[(.20,.05,.27,.1),(.18,.04,.25,-.2)],rg)
    # a rug, and a lamp hung from the beam
    n=60; A,B=np.meshgrid(np.linspace(-1,1,n),np.linspace(-1,1,n),indexing="ij"); p=np.stack([-.35+A*1.35,.052+.003*np.sin(A*9+B*7),-2.65+B*.95],-1).reshape(-1,3); m.add(p,np.tile([0,1.,0],(n*n,1)),grid(n,n),"rug",np.stack([A.ravel(),B.ravel(),np.full(n*n,1.)],1))
    P=PEND; tube(m,(P[0],2.80,P[2]),(P[0],P[1]+.15,P[2]),.006,"metal",.1,6,0,False); lathe(m,P,[(.002,.16),(.03,.15),(.10,.09),(.19,-.04),(.185,-.045),(.095,.08),(.002,.12)],"metal",36); lathe(m,P,[(.002,.05),(.04,.03),(.052,-.015),(.036,-.055),(.002,-.066)],"lamp",20)
def panes(PANES):
    """The glass itself, one sheet to a pane: uv across the pane, and which pane it is."""
    m=Mesh(); n=6
    for i,(c,a,b,o) in enumerate(PANES):
        A,B=np.meshgrid(np.linspace(-1,1,n),np.linspace(-1,1,n),indexing="ij"); p=np.array(c)+A[...,None]*np.array(a)+B[...,None]*np.array(b); m.add(p.reshape(-1,3),np.tile(o,(n*n,1)),grid(n,n),"glass",np.stack([A.ravel()*.5+.5,B.ravel()*.5+.5,np.full(n*n,i*1.)],1))
    return m
LIGHTS=[((LAMP[0],LAMP[1],LAMP[2]),.20),((PEND[0],PEND[1]-.16,PEND[2]),.26),((-2.3,1.9,-3.3),.07)]
