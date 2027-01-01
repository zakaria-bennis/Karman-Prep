# Trees on the lower slopes of the whole valley, beside the woods round the village (village.py): in loose stands that
# climb the easier ground and thin out upward, smaller the higher they stand. Always below the skyline, which is the
# founder's. They are added to far.bin as its last mesh, one point a tree, in order along the valley (village.ts draws
# them a stretch at a time). Run after build.py; then run valley-bake.py, which lays their shade on the ground.
#   python scripts/dev/village/slopes.py   (numpy; a few seconds)
import struct, zlib
from pathlib import Path
import numpy as np
from pack import mesh
LAND=Path(__file__).parents[3]/"public/valley"; FAR=LAND/"village/far.bin"; X0,X1,Y0,Y1=-17,17,-4,64; GW,GH=512,1024; M=40.; DOOR=(.1,-.98535,-11.)
def heights():
    raw=np.frombuffer(zlib.decompress((LAND/"height.bin").read_bytes()),np.uint8); n=GW*GH; step=(raw[:n].astype(np.uint16)|(raw[n:].astype(np.uint16)<<8)).astype(np.int16).astype(np.int64).reshape(GH,GW); return -1.5+.0025*step.cumsum(0).cumsum(1)
def parts(raw):
    at=4; out=[]
    for _ in range(struct.unpack("<I",raw[:4])[0]): size=struct.unpack("<I",raw[at:at+4])[0]; out.append(raw[at+4:at+4+size]); at+=4+size
    return out
def spots(part):
    """Where the trees of a mesh of trees stand, in the valley's units: across, along, and how tall."""
    n,c=struct.unpack("<II",part[:8]); lo=np.frombuffer(part[8:20],"<f4"); size=struct.unpack("<f",part[20:24])[0]; col=lambda k,at: ((part_(part,at+k*2*n,n).astype(np.int64)|(part_(part,at+k*2*n+n,n).astype(np.int64)<<8)).cumsum()&65535)
    P=np.stack([lo[k]+col(k,24)/65535*size for k in range(3)],1); tall=col(0,24+12*n).astype(np.uint16).view(np.float16).astype(float); return np.stack([P[:,0]/M+DOOR[0],-(P[:,2]/M+DOOR[2]),tall/M],1)
def part_(p,at,n): return np.frombuffer(p[at:at+n],np.uint8)
def soft(x,y,t=np.random.default_rng(21).random((64,64))):
    i,j=np.floor(x).astype(int),np.floor(y).astype(int); f,g=x-i,y-j; f,g=f*f*(3-2*f),g*g*(3-2*g); a=lambda u,v: t[(i+u)&63,(j+v)&63]; return (a(0,0)*(1-f)+a(1,0)*f)*(1-g)+(a(0,1)*(1-f)+a(1,1)*f)*g
def grow(Z,woods):
    rg=np.random.default_rng(8); n=240000; x,y=rg.uniform(-7,7,n),rg.uniform(-1.5,44,n); x+=.9*np.sin(y*.16+.4)
    def ht(x,y): u,v=np.clip((x-X0)/(X1-X0)*GW-.5,0,GW-1.01),np.clip((y-Y0)/(Y1-Y0)*GH-.5,0,GH-1.01); i,j=u.astype(int),v.astype(int); f,g=u-i,v-j; return (Z[j,i]*(1-f)+Z[j,i+1]*f)*(1-g)+(Z[j+1,i]*(1-f)+Z[j+1,i+1]*f)*g
    h=ht(x,y); e=.07; s=np.hypot(ht(x+e,y)-ht(x-e,y),ht(x,y+e)-ht(x,y-e))/(2*e); off=np.abs(x-.9*np.sin(y*.16+.4))
    stand=.62*soft(x*.9+5,y*.9)+.38*soft(x*2.6,y*2.6+9); up=np.clip((h+1.0)/1.55,0,1) # 0 at the foot, 1 where no tree grows
    foot=np.clip((h+1.22)/.3,0,1) # few of them on the floor itself, which stays open
    keep=(s<1.3-.35*up)&(h>-1.22)&(up<1)&(off>.95)&(stand>.50+.26*up**1.4+.05*s+.13*(1-foot))
    # none near our cabin or on the camera's way down to it: these trees are made to be seen from afar
    X,Z_=(x-DOOR[0])*M,(-y-DOOR[2])*M; keep&=~((np.hypot(X,Z_)<95)|((np.abs(X-10)<50+.25*np.maximum(Z_,0))&(Z_>0)&(Z_<260)))
    pts=np.zeros((0,2)); out=[]
    old=woods[:,:2]
    for a,b,hh,u in zip(x[keep],y[keep],h[keep],up[keep]):
        if len(out)>=1500: break
        gap=.075+.06*u
        if np.min(np.hypot(old[:,0]-a,old[:,1]-b))<.085 or (len(pts) and np.min(np.hypot(pts[:,0]-a,pts[:,1]-b))<gap): continue
        # none in the way of the eye, which flies along the middle
        pts=np.append(pts,[[a,b]],0); tall=rg.uniform(7,13.5)*(1-.48*u); out.append((( a-DOOR[0])*M,(hh-DOOR[1])*M-.5,(-b-DOOR[2])*M,tall,rg.uniform(0,6.28)))
    # and none where a phone looks down the first stretch of the floor: the words pass over it (founder, 2027-01-01)
    out=np.array(out); a,b=out[:,0]/M+DOOR[0],-(out[:,2]/M+DOOR[2]); out=out[~((b<9.5)&(np.abs(a-.9*np.sin(b*.16+.4))<1.5+.16*np.maximum(b,0)))]; return out[np.argsort(-out[:,2])]
if __name__=="__main__":
    kept=parts(zlib.decompress(FAR.read_bytes()))[:3]; T=grow(heights(),spots(kept[2])); n=len(T)
    kept.append(mesh(T[:,:3],np.tile([0,1.,0],(n,1)),np.arange(n).reshape(-1,1),np.zeros(n),np.stack([T[:,3],T[:,4],0*T[:,0]],1),np.zeros((n,3))))
    z=zlib.compress(struct.pack("<I",len(kept))+b"".join(struct.pack("<I",len(p))+p for p in kept),9); FAR.write_bytes(z); print(n,"trees on the slopes; far.bin",len(z)//1024,"KB")
