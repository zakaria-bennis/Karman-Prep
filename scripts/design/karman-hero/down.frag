#version 300 es
// Many points to one, for smooth edges.
precision highp float; uniform sampler2D t; uniform int ss; out vec4 o;
void main(){ivec2 b=ivec2(gl_FragCoord.xy)*ss;vec4 s=vec4(0);for(int y=0;y<ss;y++)for(int x=0;x<ss;x++)s+=texelFetch(t,b+ivec2(x,y),0);s/=float(ss*ss);o=s.a>0.?vec4(s.rgb/s.a,s.a):vec4(0);}
