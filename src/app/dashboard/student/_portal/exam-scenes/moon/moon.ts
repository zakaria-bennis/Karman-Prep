// The moon as it truly looks from here: its seas and rays, and its mountains throwing shadow where the light grazes
// them (its face is NASA's; scripts/dev/exam-scenes/moon.py). It is a thin sickle a week before the
// exam and full on the day.

export interface Moon {
  /** Its middle on the card, 0 to 1 from the lower left, and its radius in heights of the card. */
  x: number;
  y: number;
  radius: number;
}

/** The angle at the moon between the sun and us: 0 when it is full. */
export const phaseOf = (near: number) => (((150 * (1 - near) ** 0.92) / 180) * Math.PI) as number;

export function moonOf({ x, y, radius }: Moon, near: number) {
  const phase = phaseOf(near);
  // a growing moon has its light from the right, and in the evening from a little below
  const low = -0.42;
  const { sin, cos } = Math;
  return {
    moon: [x, y, radius] as const,
    from: [sin(phase) * cos(low), sin(phase) * sin(low), cos(phase)] as const,
    /** How much of it is lit. */
    full: (1 + cos(phase)) / 2,
  };
}

/** `moonAt(uv)`: red its light, green how much of the point it covers, blue how bright its ground is. */
export const MOON = `
uniform sampler2D face; uniform vec3 moon, from; uniform float full;
vec2 offMoon(vec2 uv){ return vec2((uv.x - moon.x) * shape, uv.y - moon.y) / moon.z; }
vec3 moonAt(vec2 uv, float relief){
  vec2 q = offMoon(uv); float r2 = dot(q, q); if (r2 > 1.1) return vec3(0.0);
  float edge = dot1 / moon.z, cover = smoothstep(1.0 + edge * 0.6, 1.0 - edge * 0.6, sqrt(r2));
  // it leans a little, as a moon that is still climbing does
  const float LEAN = 0.30; vec2 m = vec2(q.x * cos(LEAN) - q.y * sin(LEAN), q.x * sin(LEAN) + q.y * cos(LEAN));
  vec2 s = clamp(0.5 + m * 0.482, 0.002, 0.998); s.x /= 3.0;
  float ground = texture(face, s).r;
  vec2 tilt = vec2(texture(face, s + vec2(1.0 / 3.0, 0.0)).r, texture(face, s + vec2(2.0 / 3.0, 0.0)).r) * 2.0 - 1.0;
  tilt = vec2(tilt.x * cos(LEAN) + tilt.y * sin(LEAN), -tilt.x * sin(LEAN) + tilt.y * cos(LEAN));
  float z = sqrt(max(1.0 - r2, 0.0)); vec3 n = vec3(q, z);
  // near its rim we look along the ground and see no slopes
  vec3 rough = normalize(n - vec3(tilt, 0.0) * relief * smoothstep(0.05, 0.45, z));
  float high = dot(n, from), to = max(dot(rough, from), 0.0) * smoothstep(-0.10, 0.10, high);
  // moon dust sends light back the way it came: a full moon is as bright at its rim as in its middle
  float light = 2.0 * to / (to + max(z, 0.05) + 0.02);
  light = mix(light, 1.0, smoothstep(0.93, 1.0, full) * 0.35);
  ground = pow(ground, 1.75) * 2.15;
  return vec3(ground * light, cover, ground);
}`;
