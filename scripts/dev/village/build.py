# Builds the village and our cabin for the site: works out their shapes, the light on them, and writes
# public/valley/village/. Run valley-bake.py first (it lays the flat floor this stands on).
#   python scripts/dev/village/build.py [quick]   (numpy, scipy, pillow, trimesh, embreex; about five minutes)
# far.bin   the whole village in few faces: every page that shows the valley from afar
# in.bin    for sign-in: the cabin and its room, only what is ever seen on the way in through the side window
# up.bin    for sign-up: the cabin with its door open, only what is seen from in front of it
# The camera's ways are in src/lib/valley/village/way.ts. If one moves, move its eyes here and build again.
import sys,time
from pathlib import Path
from village import *
import cabin as C
from inside import panes,LIGHTS
from pack import mesh,write,seen
OUT=Path(__file__).parents[3]/"public/valley/village"; OUT.mkdir(exist_ok=True); quick=len(sys.argv)>1; rays,lamps=(10,5) if quick else (48,20); t0=time.time(); say=lambda *a: print(*a,f"{time.time()-t0:.0f}s",flush=True)
SEE=["glass","lamp","bulb","shade"]; cat=lambda parts: tuple(np.concatenate(a) for a in ([p[0] for p in parts],[p[1] for p in parts],[p[2]+o for p,o in zip(parts,np.cumsum([0]+[len(p[0]) for p in parts[:-1]]))],[p[3] for p in parts],[p[4] for p in parts]))
solid=lambda p: trimesh.Trimesh(p[0],p[2][~np.isin(p[3],[MAT[k] for k in SEE])[p[2]].all(1)],process=False)
def keep(p,B,on): return mesh(p[0],p[1],p[2][on],p[3],p[4],B)
# the houses: real ones as far as they are ever seen well, plain ones past that
CLOSE=-128; real=[h for h in HOUSES if h[1]>CLOSE]; mid=cat([house(*h).done() for h in real]+[plain_house(*h).done() for h in HOUSES if h[1]<=CLOSE]); f=Mesh(); fences(f,(-85,75)); fen=f.done(); plain=cat([plain_house(*h).done() for h in HOUSES])
near,spots=woods(); near=near.done(); lt=Mesh(); spruce(lt,0,0,0,1.,False,np.random.default_rng(2)); lt=lt.done(); say("shapes",len(mid[0]),len(fen[0]),"trees",len(spots),"x",len(lt[2]))
reach=lambda z: np.where(z>-20,(z+20)*.46,-(z+20)) # as in village.ts, sink(): toward the home page's view it goes twice as far
r=150.; n=170 if quick else 300; u=np.linspace(-1,1,n); s=r*(.16*u+.84*u**3); X,Z=np.meshgrid(s,s,indexing="ij"); Z=np.where(Z>0,Z*(1+.95*sm(Z/90)),Z)-20*(1-np.exp(-(Z/60)**2)); ed=1-sm((np.maximum(np.abs(X),reach(Z))-112)/26)
Y=ht(X,Z)-BASE+blend_ground(X,Z)*ed-.25*(1-ed); Y=np.where((np.abs(X)<W+.10)&(Z<.05)&(Z>-D-.10),-.5,Y); # nothing of the snow comes up through the floor: the grid is coarser than the walls are thick
G=np.stack([X,Y,Z],-1).reshape(-1,3); GF=grid(n,n); GN=normals(G,GF); GN*=np.sign(GN[:,1:2]); ground_=(G,GN,GF,np.full(len(G),3),np.stack([ed.ravel(),0*G[:,0],0*G[:,2]],1))
# far.bin
ff=Mesh(); fences(ff,(1,0)); ff=ff.done(); la=Mesh(); lane_strip(la); la=la.done(); flat=cat([plain,ff,la]); occ=solid(plain); B=bake(flat[0],flat[1],trimesh.util.concatenate([occ,trimesh.Trimesh(G,GF,process=False)]),EM,SUN,24,4); B[flat[3]==MAT["lane"]]=[.95,1.,0]
tb=np.zeros((len(lt[0]),3)); tb[:,0]=.42+.55*np.clip(lt[4][:,0],0,1); tb[:,1]=.8; sp=(spots[:,:3],np.tile([0,1.,0],(len(spots),1)),np.arange(len(spots)).reshape(-1,1),np.zeros(len(spots)),np.stack([spots[:,3],spots[:,4],0*spots[:,0]],1)); write(OUT/"far.bin",[mesh(*flat,B),mesh(*lt,tb),mesh(*sp,np.zeros((len(spots),3)))]); say("far",len(flat[0]))
WAYS={"in":[(-4,83,448),(20,43,250),(31,13,92),(28,9,64),(17,4.6,22),(12,3,8),(9.4,2.35,2.2),(7.4,1.9,-.4),(5.6,1.5,-1.45),(4.4,1.35,-1.8),(3.6,1.27,-2.05),(2.6,1.35,-1.9),(1.5,1.5,-1.55),(.7,1.62,-1.1),(-.02,1.72,-.85),(.12,1.80,-.80),(-.16,1.64,-.80),(-.45,1.75,-.35),(-.35,1.70,-.25)],
 "up":[(-4,83,448),(-2,60,310),(0,35,180),(2,16,80),(3,7,42),(3.6,3.5,24),(3.6,1.9,13),(3.9,2.05,13),(3.3,1.8,13),(4,2.3,32),(4.4,2.5,32)]}
for which in WAYS:
    C.BULBS.clear(); cab=C.cabin(1.25 if which=="up" else 0.).done(); P,N,F,M,U=cab; occ=trimesh.util.concatenate([solid(cab),solid(mid),solid(fen),trimesh.Trimesh(G,GF,process=False),trimesh.Trimesh(near[0],near[2],process=False)])
    pt=[((.90,1.80,.42),.30),((-.90,1.80,.42),.30)]+[((b[0],b[1],b[2]+.05),.045) for b in C.BULBS[1::3]]; em=list(EMIT)
    if which=="up": em.append(((0,1.05,-.05),(.5,0,0),(0,1.0,0),(0,0,1),1.5))
    eyes=WAYS[which]; on=seen(P,F,eyes,occ); say(which,"cabin",len(F),"faces, seen",on.sum())
    B=np.zeros((len(P),3)); v=np.unique(F[on]); B[v]=bake(P[v],N[v],occ,em,SUN,rays,lamps,point=pt+LIGHTS); room=(np.abs(P[:,0])<W-.02)&(P[:,2]<-.02)&(P[:,2]>-D+.02)&(P[:,1]<2.95); B[room,2]+=.022+.04*B[room,0] # light that has gone round the room
    inside=room[F].all(1); g=panes(C.PANES).done(); say("lit")
    around=[]
    for p,e in ((mid,EM),(fen,EM),(near,em)):
        o=seen(p[0],p[2],eyes,occ); b=np.zeros((len(p[0]),3)); v=np.unique(p[2][o]); b[v]=bake(p[0][v],p[1][v],occ,e,SUN,rays//2,4,point=pt if p is near else None)
        if p is near: b[:,0]=b[:,0]*.9+.12
        around.append((p,b,o))
    A=cat([p for p,_,_ in around]); AB=np.concatenate([b for _,b,_ in around]); AO=np.concatenate([o for *_,o in around]); say("around",AO.sum())
    BG=bake(G,GN,occ,em+EM,SUN,rays,8,point=pt); say("ground")
    write(OUT/f"{which}.bin",[keep(cab,B,on&~inside),keep(cab,B,on&inside),mesh(*g,np.zeros((len(g[0]),3))),keep(A,AB,AO),mesh(*ground_,BG)])
say("done")
