// Smooths the stairs that bright and dark leave along edges inside the glass, where a pixel cannot be asked twice:
// it finds which way an edge runs from the light around it, and blends along it (after Lottes's FXAA).
export const SMOOTH = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D from; uniform vec2 dot1, part; uniform float t;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float bright(vec3 c){ return dot(c, vec3(0.3, 0.59, 0.11)); }
vec3 at(vec2 p){ return texture(from, uv + p * dot1).rgb; }
void main(){
  vec3 m = at(vec2(0.0)); float grain = (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 150.0;
  if (uv.x < part.x || uv.x > part.y) { o = vec4(m + grain, 1.0); return; }
  float mm = bright(m), a = bright(at(vec2(-1.0, 1.0))), b = bright(at(vec2(1.0, 1.0))), c = bright(at(vec2(-1.0))), d = bright(at(vec2(1.0, -1.0)));
  float low = min(mm, min(min(a, b), min(c, d))), high = max(mm, max(max(a, b), max(c, d)));
  if (high - low > 0.03) {
    vec2 way = vec2((c + d) - (a + b), (a + c) - (b + d)); float least = 1.0 / (min(abs(way.x), abs(way.y)) + max((a + b + c + d) * 0.03, 0.008));
    way = clamp(way * least, -6.0, 6.0);
    vec3 two = 0.5 * (at(way * -0.1667) + at(way * 0.1667)), four = two * 0.5 + 0.25 * (at(way * -0.5) + at(way * 0.5)); float f = bright(four);
    m = f < low || f > high ? two : four;
  }
  o = vec4(m + grain, 1.0);
}`;
