"""A bare crater from measured land: its shape from the Copernicus elevation model (30 m a dot), its colours the middle one of
several clear days of Sentinel-2 (10 m), and between those dots the gullies that rain cuts: drops run down the slope one by
one, carry ash off where they run fast and leave it where they slow down.
"""
import ctypes
import hashlib
import os
import subprocess

import numpy as np
from lakes_survey import ASSETS

DEM = "/vsicurl/https://copernicus-dem-30m.s3.amazonaws.com/{0}/{0}.tif"
FROM_SPACE = "/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/{}/{}.tif"

RAIN = r"""
#include <math.h>
#include <stdlib.h>
static unsigned long long seed;
static float u(void){ seed^=seed<<13; seed^=seed>>7; seed^=seed<<17; return (seed>>11)*(1.0/9007199254740992.0); }
/* z: heights in cells; hard: 0 loose ash to 1 lava; flow: how much water passed */
void rain(float*z,const float*hard,float*flow,int h,int w,long drops,int life,float keep,float carry,float bite,float drop_,int brush,long s){
  seed=s*2654435761ULL+88172645463325252ULL;
  int r=brush,n=0; static int bx[400],by[400]; static float bw[400]; float sum=0;
  for(int y=-r;y<=r;y++)for(int x=-r;x<=r;x++){float d=sqrtf(x*x+y*y); if(d<=r){bx[n]=x;by[n]=y;bw[n]=1-d/(r+.5f);sum+=bw[n];n++;}}
  for(int i=0;i<n;i++)bw[i]/=sum;
  for(long k=0;k<drops;k++){
    float x=u()*(w-2*r-6)+r+2,y=u()*(h-2*r-6)+r+2,dx=0,dy=0,v=1,water=1,mud=0;
    for(int t=0;t<life;t++){
      int c=(int)x,q=(int)y,i=q*w+c; float a=x-c,b=y-q;
      float z0=z[i],z1=z[i+1],z2=z[i+w],z3=z[i+w+1];
      float gx=(z1-z0)*(1-b)+(z3-z2)*b, gy=(z2-z0)*(1-a)+(z3-z1)*a, here=z0*(1-a)*(1-b)+z1*a*(1-b)+z2*(1-a)*b+z3*a*b;
      dx=dx*keep-gx*(1-keep); dy=dy*keep-gy*(1-keep); float l=sqrtf(dx*dx+dy*dy); if(l<1e-6f)break; dx/=l;dy/=l;
      flow[i]+=water; x+=dx;y+=dy; if(x<r+1||y<r+1||x>=w-r-2||y>=h-r-2)break;
      c=(int)x;q=(int)y;int j=q*w+c;a=x-c;b=y-q;
      float dz=z[j]*(1-a)*(1-b)+z[j+1]*a*(1-b)+z[j+w]*(1-a)*b+z[j+w+1]*a*b-here;
      float can=fmaxf(-dz,.01f)*v*water*carry;
      if(mud>can||dz>0){ float m=dz>0?fminf(dz,mud):(mud-can)*drop_; mud-=m;
        int c0=i%w,q0=i/w;(void)c0;(void)q0; z[i]+=m*.25f;z[i+1]+=m*.25f;z[i+w]+=m*.25f;z[i+w+1]+=m*.25f; }
      else { float m=fminf((can-mud)*bite*(1-hard[i]),-dz);
        for(int e=0;e<n;e++) z[i+by[e]*w+bx[e]]-=m*bw[e]; mud+=m; }
      v=sqrtf(fmaxf(v*v-dz*4,0)); if(v>6)v=6; water*=.985f; } } }
"""


def rained(z, step, hard, drops, life=90, keep=0.12, carry=5.0, bite=0.28, drop=0.25, brush=2, seed=3):
    """(heights after the rain, how much water ran where), for heights `z` in metres, a dot every `step`."""
    lib = f"{ASSETS}/rain_{hashlib.md5(RAIN.encode()).hexdigest()[:8]}.so"
    if not os.path.exists(lib):
        subprocess.run(["gcc", "-O3", "-ffast-math", "-shared", "-fPIC", "-x", "c", "-", "-o", lib, "-lm"], input=RAIN.encode(), check=True)
    out, flow, hard = (z / step).astype("f4").copy(order="C"), np.zeros(z.shape, "f4"), np.ascontiguousarray(hard, "f4")
    f, p = ctypes.c_float, ctypes.c_void_p
    ctypes.CDLL(lib).rain(out.ctypes.data_as(p), hard.ctypes.data_as(p), flow.ctypes.data_as(p), *map(ctypes.c_int, z.shape), ctypes.c_long(int(drops)), life, f(keep), f(carry), f(bite), f(drop), brush, ctypes.c_long(seed))
    return out * step, flow


def seen_from_above(lat, lon, bearing, box, metres, days, dems):
    """(heights, light thrown back) in front of a spot: rows ahead, columns to the right, a dot every `metres`, for `box`:
    left, right, near, far; `dems`: the squares of the elevation model it lies in. Of `days` (Sentinel-2 scenes) the middle value counts, so steam and clouds fall out."""
    import rasterio
    from rasterio.enums import Resampling
    from rasterio.transform import Affine
    from rasterio.warp import reproject

    kept = f"{ASSETS}/above_{hashlib.md5(repr((lat, lon, bearing, box, metres, days, dems)).encode()).hexdigest()[:10]}.npz"
    if not os.path.exists(kept):
        flat = f"+proj=aeqd +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m"
        s, c, m = np.sin(np.radians(bearing)), np.cos(np.radians(bearing)), metres
        shape = int((box[3] - box[2]) / m), int((box[1] - box[0]) / m)
        grid = Affine(c * m, s * m, c * box[0] + s * box[2], -s * m, c * m, -s * box[0] + c * box[2])

        def lay(file, how):
            part = np.full(shape, np.nan, "f4")
            with rasterio.open(file) as d:
                reproject(rasterio.band(d, 1), part, dst_transform=grid, dst_crs=flat, dst_nodata=np.nan, src_nodata=0, resampling=how)
            return part

        z = np.full(shape, np.nan, "f4")
        for dem in dems:
            z = np.where(np.isfinite(z), z, lay(DEM.format(dem), Resampling.cubic_spline if m < 30 else Resampling.average))
        light = [[lay(FROM_SPACE.format(day, band), Resampling.cubic_spline) for band in ("B04", "B03", "B02")] for day in days]
        np.savez(kept, z=np.nan_to_num(z), light=np.zeros(0) if not days else np.nanmedian(np.array(light), 0).transpose(1, 2, 0) * 1e-4)
    got = np.load(kept)
    return got["z"], got["light"]
