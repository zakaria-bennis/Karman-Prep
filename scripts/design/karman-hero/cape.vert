#version 300 es
// The cloth, seen by the same eye as the body.
precision highp float;
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 uv;
uniform vec4 uCam; uniform float uD; out vec3 vp,vn; out vec2 vuv;
void main(){vp=p;vn=n;vuv=uv;float k=uD/(uD-p.z);vec2 s=(p.xy-uCam.xy)*k/uCam.zw;gl_Position=vec4(s,((2.-p.z)/4.)*2.-1.,1.);}
