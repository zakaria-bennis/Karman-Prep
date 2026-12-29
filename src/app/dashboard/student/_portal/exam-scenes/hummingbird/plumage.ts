// The hummingbird's own light. Its feathers were grown and lit in Blender; here the thin mirrors in the green ones and in
// the throat are lit again, live, so they flash from green over gold to ruby as it turns. Lengths are in centimeters,
// from the root of the bill.

/** What the pictures show, as left, foot, width and height in centimeters. */
const BODY = "vec4(-7.2, -3.45, 9.3, 4.5)";
const WING = "vec4(-5.6, -1.9, 8.0, 7.5)";

/** GLSL: `vec4 birdAt(vec2 p)`, light with the cover taken in; `blur` is how many centimeters a point of the card is. */
export const BIRD = (depth: number) => `
uniform sampler2D body, form, wings; uniform vec3 light; uniform vec2 beat; uniform float sway, swing;
vec4 over(vec4 low, vec4 high){ return high + low * (1.0 - high.a); }
/* one wing: two moments of its beat, one running into the other */
vec4 wingAt(vec2 p, float near_){
  vec4 box = ${WING}; vec2 q = (p - box.xy) / box.zw; if (q.x <= 0.0 || q.x >= 1.0 || q.y <= 0.0 || q.y >= 1.0) return vec4(0.0);
  vec2 dx = dFdx(p) / box.zw / vec2(6.0, 4.0), dy = dFdy(p) / box.zw / vec2(6.0, 4.0);
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 2; i++) {
    float n = mod(beat.x + float(i), 12.0); vec2 cell = vec2(mod(n, 6.0), 3.0 - floor(n / 6.0) - 2.0 * near_);
    vec4 c = textureGrad(wings, (cell + clamp(q, 0.004, 0.996)) / vec2(6.0, 4.0), dx, dy); c.rgb = pow(c.rgb, vec3(2.2)) * c.a;
    sum += c * (i == 0 ? 1.0 - beat.y : beat.y);
  }
  return sum;
}
float formAt(vec2 q, vec2 cell, float soft){ return texture(form, (cell + clamp(q, 0.006, 0.994)) * 0.5, soft).r; }
vec2 wayAt(vec2 q, float soft){ return (vec2(formAt(q, vec2(0.0, 1.0), soft), formAt(q, vec2(1.0, 1.0), soft)) - 0.5) * 2.0 + vec2(sway * 0.7, 0.0); }
vec3 facing(vec2 way){ return normalize(vec3(way, sqrt(max(1.0 - dot(way, way), 0.03)))); }
vec4 bodyAt(vec2 p){
  vec4 box = ${BODY}; vec2 q = (p - box.xy) / box.zw; if (q.x <= 0.0 || q.x >= 1.0 || q.y <= 0.0 || q.y >= 1.0) return vec4(0.0);
  vec4 c = texture(body, q); if (c.a < 0.004) return vec4(0.0); c.rgb = pow(c.rgb, vec3(2.2));
  // each feather gleams by itself, but its color goes with its neighbors'
  vec3 n = facing(wayAt(q, 0.0)), wideN = facing(mix(wayAt(q, 0.0), wayAt(q, 2.0), 0.75));
  float green = formAt(q, vec2(0.0), 0.0), throat = formAt(q, vec2(1.0, 0.0), 0.0);
  vec3 mid = normalize(light + vec3(0.0, 0.0, 1.0)); float meet = max(dot(n, mid), 0.0), lit = max(dot(n, light), 0.0), m2 = meet * meet, m4 = m2 * m2, m8 = m4 * m4;
  // the film's color runs toward red the squarer the light meets it
  float film = max(dot(wideN, mid), 0.0) + 0.10 * sin(wideN.x * 5.0 + wideN.y * 3.0);
  vec3 gorget = mix(vec3(0.02, 0.42, 0.16), vec3(0.95, 0.42, 0.04), smoothstep(0.45, 0.68, film)); gorget = mix(gorget, vec3(1.0, 0.045, 0.10), smoothstep(0.65, 0.83, film)); gorget = mix(gorget, vec3(1.0, 0.05, 0.30), smoothstep(0.86, 1.05, film));
  c.rgb += SUN * gorget * throat * (0.07 + 0.55 * m4 + 1.5 * m8 * m8);
  vec3 coat = mix(vec3(0.02, 0.34, 0.16), vec3(0.42, 0.50, 0.06), smoothstep(0.55, 0.98, film));
  c.rgb += SUN * coat * green * (0.05 * lit + 0.34 * m8 + 0.75 * m8 * m8 * m4);
  return vec4(c.rgb * c.a, c.a);
}
vec4 birdAt(vec2 p){
  // the head hangs still in the air while the body swings a little behind it, and turns
  float back_ = smoothstep(-0.4, -6.5, p.x), a = swing * back_; vec2 r = p - vec2(-0.9, 0.0); r = mat2(cos(a), sin(a), -sin(a), cos(a)) * r + vec2(-0.9, 0.0);
  float mid = r.y - (0.33 * min(r.x + 0.9, 0.0)); r.x -= sway * ${depth.toFixed(2)} * exp(-mid * mid * 1.4) * smoothstep(1.2, -0.6, r.x);
  return over(over(wingAt(r, 0.0) * vec4(vec3(0.8), 1.0), bodyAt(r)), wingAt(r, 1.0));
}`;
