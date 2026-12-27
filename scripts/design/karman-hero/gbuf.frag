#version 300 es
// What is seen at each point: its direction, distance and which cloth it is.
precision highp float;
//MAP
uniform vec4 uCam; // cx, cy, halfW, halfH
uniform float uD;
in vec2 v;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
vec3 nrm(vec3 p){vec2 e=vec2(.0009,-.0009);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
void main(){
  vec3 ro=vec3(uCam.xy,uD),rd=normalize(vec3(v*uCam.zw,-uD));
  vec3 bc=uO+uB*vec3(.05,.10,.05);float bb=dot(bc-ro,rd);if(length(bc-ro-rd*bb)>1.02)discard;
  float t=max(uD-1.9,bb-1.05),d=0.;bool hit=false;
  for(int i=0;i<190;i++){d=map(ro+rd*t);if(d<.0004){hit=true;break;}t+=d*.72;if(t>bb+1.05)break;}
  if(!hit)discard;
  vec3 p=ro+rd*t;vec3 n=nrm(p);
  Parts o=parts(p);vec3 q=transpose(uB)*(p-uO);
  float id=1.,m=o.suit;vec3 L=q;
  if(o.glove<m){m=o.glove;id=3.;}
  if(o.boot<m){m=o.boot;id=5.;
    for(int i=0;i<2;i++)if(length(q-uJ[8+3*i])<.32&&dot(q-uJ[8+3*i],uSole[i])>.084&&dot(q-uJ[7+3*i],normalize(uJ[8+3*i]-uJ[7+3*i]))>length(uJ[8+3*i]-uJ[7+3*i])-.02)id=6.;}
  if(o.belt<m){m=o.belt;id=7.;}
  if(o.trim<m){m=o.trim;id=4.;}
  if(o.buckle<m){m=o.buckle;id=8.;}
  if(o.emblem<m){m=o.emblem;id=9.;}
  if(o.yoke<m){m=o.yoke;id=10.;}
  if(o.clasp<m){m=o.clasp;id=22.;}
  if(id==1.){ // the suit's darker side panels, from under the arm to the hip
    float a=abs(atan(q.x,q.z));
    if(torso(q)<.012&&a>1.05&&a<2.1&&q.y>-.02&&q.y<.38)id=2.;}
  o0=vec4(n,t);o1=vec4(id,L);
  float z=p.z;gl_FragDepth=clamp((2.-z)/4.,0.,1.);
}
