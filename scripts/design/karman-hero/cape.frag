#version 300 es
// The cloth: its lining when seen from behind; the white of the tail's tip.
precision highp float;
in vec3 vp,vn; in vec2 vuv; uniform vec4 uCam; uniform float uD; uniform vec2 uIds;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){vec3 ro=vec3(uCam.xy,uD);vec3 n=normalize(vn);vec3 rd=normalize(vp-ro);bool f=dot(n,rd)<0.;if(!f)n=-n;
  o0=vec4(n,length(vp-ro));float id=f?uIds.x:uIds.y;if(id==20.){float k=abs(fract(vuv.x*5.+vuv.y*1.1)-.5)*2.;id=vuv.y>.60+.085*k?21.:20.;}o1=vec4(id,vuv,0);}
