import zlib,numpy as np
from PIL import Image
V="/home/user/Karman-Prep/public/valley/"
X0,X1,Y0,Y1=-17,17,-4,64
W,H=512,1024
b=np.frombuffer(zlib.decompress(open(V+"height.bin","rb").read()),np.uint8)
n=W*H
st=(b[:n].astype(np.uint16)|(b[n:].astype(np.uint16)<<8)).view(np.int16).astype(np.int64).reshape(H,W)
Z=-1.5+0.0025*np.cumsum(np.cumsum(st,0),1)
def height(x,y):
    from scipy.ndimage import map_coordinates
    u=(np.asarray(x)-X0)/(X1-X0)*W-.5; v=(np.asarray(y)-Y0)/(Y1-Y0)*H-.5
    return map_coordinates(Z,[v,u],order=1,mode="nearest")
