import sys,time; sys.path.insert(0,sys.path[0])
from cabin import *; from bake import *
import cabin as C
t=time.time(); m=C.inside(); P,N,F,M,U=m.done(); print(len(P),time.time()-t); solid=~np.isin(M,[MAT["lamp"]]); occ=trimesh.Trimesh(P,F[solid[F].all(1)],process=False)
L=np.array(C.LAMP_IN); fast=len(sys.argv)>1
B=bake(P,N,occ,[((1.2,3.3,3.4),(.35,0,0),(0,0,.35),(0,-1,0),13.)],SUN,*((24,16) if fast else (96,48)),point=[(tuple(L),.17)],bounce=.10)
B[:,0]=B[:,0]*.8+.12; save(sys.path[0]+"/out/inside.bin",P,N,F,M,U,B); print("baked",time.time()-t,B.max(0),B.mean(0))
