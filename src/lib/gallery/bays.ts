/*
 * The hall's bays: whole ones, or on a phone the short ones without the plain wall for the words (plan.ts, CUT). Each kind is
 * made when a screen first asks for it, and stays: a phone turned on its side and back has both.
 */
import {
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  ShaderMaterial,
  Sphere,
  Vector3,
  type Frustum,
  type IUniform,
  type Object3D,
} from "three";
import { shorter, type Solid } from "./files";
import { FRAG, VERT } from "./paint";
import { CUT, RADIUS, SHORT } from "./plan";
import { dark } from "./works/stage";

export type Uniforms = Record<string, IUniform>;

/** One shape of the hall, with its light. */
export interface Part {
  name: string;
  s: Solid;
  own: Uniforms;
}

/** From one bay behind the visitor to as far as the round wall can be seen. */
export const BEHIND = 1;
export const AHEAD = 6;
/** The same way ahead, in the short bays of a phone. */
const SHORT_AHEAD = 10;
/** The corners of a bay with its part of the floor and the ceiling, and all of that in the floor. */
const CORNERS = [CUT.to + 0.22, -1.42].flatMap((x) =>
  [5.1, -5.1].flatMap((y) => [8.2, -0.2].map((z) => new Vector3(x, y, z)))
);

export interface BayPiece {
  group: Group;
  uniforms: Uniforms;
  /** Its wall with the exhibit's frame, and the same wall without one. */
  framed: Object3D;
  empty: Object3D;
}

/** A shape of the hall in its paint. */
export function wallOf(
  s: Solid,
  shared: Uniforms,
  uniforms: Uniforms,
  defines: Record<string, string>
): Mesh {
  const m = new Mesh(
    s.geometry,
    new ShaderMaterial({
      defines,
      uniforms: {
        ...shared,
        uMid: { value: new Vector3(...s.mid) },
        uHalf: { value: new Vector3(...s.half) },
        ...uniforms,
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: DoubleSide,
    })
  );
  m.frustumCulled = false;
  return m;
}

/** `a`: how far round the ring, in radians. */
export function place(group: Object3D, a: number) {
  group.position.set(Math.sin(a) * RADIUS, 0, -Math.cos(a) * RADIUS);
  group.rotation.y = -a;
}

/** An exhibit with all that flies about it, and the same in the floor. */
const ROOM = [1.7, -1.7].map((y) => new Sphere(new Vector3(0, y, 0.9), 2.5));

/** Whether any of what stands in this bay can be seen. */
export const inSight = (bay: Object3D, view: Frustum) =>
  ROOM.some((s) => view.intersectsSphere(s.clone().applyMatrix4(bay.matrix)));

export class Bays {
  /** The turn from one of them to the next. */
  bay = 0;
  /** The ones that stand now. */
  now: BayPiece[] = [];
  private rows = new Map<number, BayPiece[]>();

  constructor(
    private hall: Group,
    private shared: Uniforms,
    private parts: Part[]
  ) {}

  /** Lays the hall out in bays this long. */
  lay(bay: number) {
    if (bay === this.bay) return;
    this.bay = bay;
    const known = this.rows.get(bay);
    this.now.forEach((b) => (b.group.visible = false));
    this.now = known ?? this.row(bay);
    this.rows.set(bay, this.now);
    this.now.forEach((b) => (b.group.visible = true));
  }

  private row(bay: number): BayPiece[] {
    const { shared } = this;
    const short = bay === SHORT;
    const parts = this.parts.map((it) => (short ? { ...it, s: shorter(it.s) } : it));
    const wall = parts.find((it) => it.name === "wall")!.s;
    const bare = new BufferGeometry().setIndex(wall.geometry.index);
    for (const [name, at] of Object.entries(wall.geometry.attributes)) bare.setAttribute(name, at);
    bare.setDrawRange(0, wall.bare ?? Infinity);
    return Array.from({ length: 1 + BEHIND + (short ? SHORT_AHEAD : AHEAD) }, () => {
      const uniforms: Uniforms = {
        ...dark(),
        uGlowHere: { value: 0 },
        uCast: { value: null },
        uCasts: { value: 0 },
      };
      const group = new Group();
      const [framed, empty] = [new Group(), new Group()];
      group.add(framed, empty);
      for (const { name, s, own } of parts) {
        const it = wallOf(
          s,
          shared,
          { ...own, ...uniforms },
          name === "floor" ? { FLOOR: "" } : {}
        );
        (name === "wall" ? framed : name === "plain" ? empty : group).add(it);
        /* the plain silk has the rest of the wall around it */
        if (name === "wall")
          empty.add(wallOf({ ...s, geometry: bare }, shared, { ...own, ...uniforms }, {}));
      }
      this.hall.add(group);
      return { group, uniforms, framed, empty };
    });
  }

  /** Whether any of a bay, or of its picture in the floor, can be seen. */
  seen(bay: Group, view: Frustum) {
    bay.updateMatrix();
    const at = CORNERS.map((c) => c.clone().applyMatrix4(bay.matrix));
    return view.planes.every((side) => at.some((c) => side.distanceToPoint(c) > 0));
  }
}
