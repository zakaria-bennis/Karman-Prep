#version 300 es
// The colouring: three flat tones of each cloth, as his face is coloured, and edges in a darker tone of the
// same cloth, never black ink (founder, 2026-12-23: "too comic booky").
precision highp float;
//MAP
uniform vec4 uCam; uniform float uD; uniform sampler2D g0,g1; uniform vec2 uRes; uniform float uLine; uniform float uEdge;
in vec2 v; out vec4 outC;
vec3 ro(){return vec3(uCam.xy,uD);}
vec3 rdAt(vec2 px){vec2 s=(px/uRes)*2.-1.;return normalize(vec3(s*uCam.zw,-uD));}
vec3 H(int x){return vec3(float((x>>16)&255),float((x>>8)&255),float(x&255))/255.;}
struct Pal{vec3 hi,base,sh,ln;};
Pal pal(float id){
  Pal blue=Pal(H(0x5279f2),H(0x3a62e4),H(0x2a49bb),H(0x1d3594)),red=Pal(H(0xf2625c),H(0xe4454b),H(0xbd3140),H(0x94212f)),
      gold=Pal(H(0xffe69a),H(0xffd062),H(0xe5a53a),H(0xb97a1c)),fur=Pal(H(0xF6B652),H(0xE89A2C),H(0xCC8020),H(0xa9641a)),white=Pal(H(0xFFFDF8),H(0xFFF8EE),H(0xEBDCD0),H(0xcdb5a2));
  if(id<1.5)return blue;
  if(id<2.5)return Pal(H(0x3355cf),H(0x2a49bb),H(0x203a9c),H(0x182c7c));
  if(id<3.5)return red; if(id<4.5)return gold; if(id<5.5)return red;
  if(id<6.5)return Pal(H(0xbd3140),H(0xad2b3a),H(0x94212f),H(0x7d1a27));
  if(id<9.5)return gold; if(id<10.5)return red;
  if(id<17.5)return Pal(H(0xe04149),H(0xcb3540),H(0xa52a38),H(0x7f1c29));
  if(id<18.5)return Pal(H(0x9c2736),H(0x8a1f2e),H(0x711824),H(0x5c101b));
  if(id<19.5)return blue; if(id<20.5)return fur; if(id<21.5)return white; return gold;}
float group(float id){id=floor(id+.5);if(id>10.5&&id<14.5)return 11.;if(id==21.)return 20.;if(id==6.)return 5.;return id;}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
float shadow(vec3 p,vec3 l){float t=.02,r=1.;for(int i=0;i<44;i++){float d=headShade(p+l*t);if(d<.0008)return 0.;r=min(r,14.*d/t);t+=clamp(d*.8,.008,.09);if(t>1.5)break;}return smoothstep(.15,.55,r);}
float ao(vec3 p,vec3 n){float s=0.,w=1.;for(int i=1;i<=4;i++){float h=.022*float(i);s+=(h-map(p+n*h))*w;w*=.7;}return clamp(1.-3.4*s,0.,1.);}
void main(){
  vec2 px=gl_FragCoord.xy;ivec2 ip=ivec2(px);
  vec4 a=texelFetch(g0,ip,0),b=texelFetch(g1,ip,0);
  if(b.x<.5){outC=vec4(0);return;}
  vec3 n=a.xyz,p=ro()+rdAt(px)*a.w,V=-rdAt(px);float id=floor(b.x+.5);vec3 L=b.yzw;
  Pal P=pal(id);
  vec3 key=normalize(vec3(.42,.74,.60));
  if(id==17.||id==18.||id==19.)key=normalize(vec3(.10,.52,.85)); // cloth behind him still catches the light in front
  float nl=dot(n,key);
  float sh=nl>-.05?shadow(p+n*.016,key):0.;float occ=ao(p,n);
  float lit=smoothstep(.02,.055,nl)*sh*smoothstep(.02,.08,occ);
  vec3 c=mix(P.sh,P.base,lit);
  c=mix(c,P.hi,lit*smoothstep(.80,.835,nl));
  if(id==4.||id==7.||id==8.||id==22.){float s=pow(max(dot(n,normalize(key+V)),0.),40.);c=mix(c,vec3(1.,.98,.90),smoothstep(.45,.55,s)*.9);}
  if(id==9.){vec2 s=L.xy-vec2(0,.290);
    float e=shield(s);
    float navy=smoothstep(-.0215,-.0195,e)*(1.-smoothstep(-.0145,-.0125,e));
    vec2 k=(s-vec2(-.002,.008))/1.02;
    float K=min(seg(k,vec2(-.026,.038),vec2(-.026,-.036)),min(seg(k,vec2(.030,.038),vec2(-.022,.000)),seg(k,vec2(-.006,.012),vec2(.034,-.036))));
    navy=max(navy,1.-smoothstep(.0095,.0115,K));
    c=mix(c,mix(H(0x1d3594),H(0x2a49bb),lit),navy);}
  if(id==20.||id==21.){float k=fract(L.x*5.+L.y*1.1),e=min(k,1.-k);float wd=.040*smoothstep(.20,.50,L.y)*(.45+.55*sin(min(1.,(L.y-.2)*1.6)*3.14159));c=mix(mix(P.sh,P.ln,.55),c,smoothstep(wd*.7,wd+.004,e));}
  if(id==17.||id==18.){float m=min(min(L.x,1.-L.x)*.95,(1.-L.y)*1.25);c=mix(c,mix(P.sh,P.ln,.25),(smoothstep(.030,.032,m)-smoothstep(.038,.040,m))*.75);}
  // ---- ink ----
  float ink=0.;float ga=group(id);
  for(int k=0;k<20;k++){float th=6.2831853*float(k)/20.;vec2 dir=vec2(cos(th),sin(th));
    for(int j=1;j<=2;j++){float R=uLine*(j==1?.5:1.);vec2 q=px+dir*R;
      vec4 a2=texelFetch(g0,ivec2(q),0),b2=texelFetch(g1,ivec2(q),0);
      if(b2.x<.5){ink=max(ink,uEdge);continue;}
      vec3 p2=ro()+rdAt(q)*a2.w;float dz=a2.w-a.w;float pl=dot(n,p2-p);float g2=group(b2.x);
      bool jump=dz>.030&&abs(pl)>(ga==11.&&g2==11.?.075:.030);
      if(jump){ink=1.;}
      else if(j==1&&g2!=ga&&abs(dz)<.06)ink=max(ink,.92);
      else if(j==1&&g2==ga&&dz>-.02&&dot(n,a2.xyz)<.42&&pl>.0015&&ga!=11.&&ga!=20.&&ga!=5.)ink=max(ink,.80);
    }}
  c=mix(c,P.ln,ink);
  outC=vec4(clamp(c,0.,1.),1.);
}
