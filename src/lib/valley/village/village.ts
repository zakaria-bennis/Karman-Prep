/*
 * The village on the valley's floor, and our cabin at its near end (founder, 2026-12-28). Every page that shows the
 * valley sees it from far off, in few faces (`far`). The sign-in and sign-up pages come down to it (way.ts): they
 * also load the cabin with its room, the houses and fences by it and the snow round it (`near`), holding only what is
 * ever seen from their way. What things are made of is in stuff.ts and how they are lit in paint.ts; the shapes are
 * built by scripts/dev/village/build.py.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  type IUniform,
  type Object3D,
} from "three";
import { birdFaces, crowd } from "../birds";
import { loadShapes, type Shape } from "./files";
import {
  BIRD_FRAG,
  BIRD_VERT,
  GLASS_FRAG,
  GROUND_VERT,
  ROOM_FRAG,
  THING_VERT,
  groundFrag,
  thingFrag,
} from "./paint";
import { DOOR, FILE_OF, METRE, ease, type Page } from "./way";

type Uniforms = Record<string, IUniform>;

/** So many trees of the slopes are drawn together. */
const STRETCH = 125;

function geometry(s: Shape, onto: BufferGeometry = new BufferGeometry()): BufferGeometry {
  onto.setAttribute("position", new BufferAttribute(s.position, 3));
  onto.setAttribute("normal", new BufferAttribute(s.normal, 3, true));
  onto.setAttribute("uvw", new BufferAttribute(s.uvw, 3));
  onto.setAttribute("bake", new BufferAttribute(s.bake, 4, true));
  onto.setIndex(new BufferAttribute(s.index, 1));
  return onto;
}

/** One plain tree, standing in every place of the woods from number `from` up to `to`. */
function woods(
  tree: Shape,
  places: Shape,
  from = 0,
  to = places.position.length / 3
): InstancedBufferGeometry {
  const g = geometry(tree, new InstancedBufferGeometry()) as InstancedBufferGeometry;
  const count = to - from;
  const stand = places.position.subarray(from * 3, to * 3);
  g.setAttribute("stand", new InstancedBufferAttribute(stand, 3));
  const grow = Float32Array.from(
    { length: count * 2 },
    (_, i) => places.uvw[(from + (i >> 1)) * 3 + (i & 1)]
  );
  g.setAttribute("grow", new InstancedBufferAttribute(grow, 2));
  g.instanceCount = count;
  return g;
}

/** Eleven birds in a loose crowd (../birds.ts). Metres. */
function flock(): BufferGeometry {
  const at: number[] = [];
  const wing: number[] = [];
  const seed: number[] = [];
  const bird = birdFaces();
  /* the same crowd every time */
  let luck = 11;
  const random = () => (luck = (luck * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9; i++) random();
  for (const [behind, beside, nearer] of crowd(11, random)) {
    const place = [-2.9 * behind, 1.5 * beside, 2.6 * nearer, random()];
    bird.at.forEach((p, i) => {
      at.push(...p);
      wing.push(bird.wing[i]);
      seed.push(...place);
    });
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(at, 3));
  g.setAttribute("wing", new Float32BufferAttribute(wing, 1));
  g.setAttribute("seed", new Float32BufferAttribute(seed, 4));
  return g;
}

export class Village {
  /** Stands in the valley; everything in it is in metres. */
  readonly group = new Group();
  private afar: Object3D[] = [];
  private birds: Mesh | null = null;
  /** The trees on the slopes of the whole valley, a stretch at a time, and where along it each stretch lies. */
  readonly slopes = new Group();
  private stretches: { trees: Mesh; near: number; far: number }[] = [];

  private constructor(
    private uniforms: Uniforms,
    private small: boolean
  ) {
    this.group.position.set(...DOOR);
    this.group.scale.setScalar(METRE);
    this.group.updateMatrixWorld(true);
    this.slopes.position.copy(this.group.position);
    this.slopes.scale.copy(this.group.scale);
  }

  private paint(vertexShader: string, fragmentShader: string, more: object = {}) {
    return new ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader,
      fragmentShader,
      side: DoubleSide,
      ...more,
    });
  }

  private add(g: BufferGeometry, material: ShaderMaterial, order: number): Mesh {
    const thing = new Mesh(g, material);
    thing.frustumCulled = false;
    thing.renderOrder = order;
    this.group.add(thing);
    thing.updateMatrixWorld(true);
    return thing;
  }

  /** The files of the village as it is seen from the pages above it. */
  static files(): Promise<Shape[]> {
    const far = loadShapes("far");
    /* `load` is told when they fail; until then nobody is listening */
    far.catch(() => undefined);
    return far;
  }

  /** The village as it is seen from the pages above it. */
  static async load(uniforms: Uniforms, small: boolean, far: Promise<Shape[]>): Promise<Village> {
    const [houses, tree, places, onSlopes] = await far;
    const it = new Village(uniforms, small);
    const steps = small ? 5 : 6;
    it.afar.push(it.add(geometry(houses), it.paint(THING_VERT, thingFrag(steps)), -1));
    it.add(
      woods(tree, places),
      it.paint(THING_VERT, thingFrag(steps), { defines: { WOODS: 1 } }),
      -1
    );
    it.plant(tree, onSlopes, steps);
    return it;
  }

  /** The trees on the slopes. They are in order along the valley, so each stretch of it is a run of them. */
  private plant(tree: Shape, places: Shape, steps: number) {
    const bark = this.paint(THING_VERT, thingFrag(steps), { defines: { WOODS: 1, SLOPES: 1 } });
    const count = places.position.length / 3;
    const along = (i: number) => DOOR[2] + places.position[i * 3 + 2] * METRE;
    for (let from = 0; from < count; from += STRETCH) {
      const to = Math.min(count, from + STRETCH);
      const trees = new Mesh(woods(tree, places, from, to), bark);
      trees.frustumCulled = false;
      trees.renderOrder = -1;
      this.slopes.add(trees);
      this.stretches.push({ trees, near: along(from), far: along(to - 1) });
    }
    this.slopes.updateMatrixWorld(true);
  }

  /** The eye stands at `z`, along the valley: trees behind it, or lost in the air ahead, are not drawn. */
  from(z: number, plain = false) {
    const sight = plain ? 9 : this.small ? 15 : 22;
    for (const s of this.stretches) s.trees.visible = s.far < z + 0.4 && s.near > z - sight;
  }

  /** Our cabin and all that stands near it, for a page that comes down to it. */
  async near(page: Page, gone: () => boolean): Promise<boolean> {
    const [outside, room, glass, around, ground] = await loadShapes(FILE_OF[page]);
    if (gone()) return false;
    const steps = this.small ? 6 : 8;
    const thing = this.paint(THING_VERT, thingFrag(steps));
    /* what is nearest is drawn first, so what it hides is never painted */
    this.add(geometry(room), this.paint(THING_VERT, ROOM_FRAG), -5);
    this.add(geometry(outside), thing, -4);
    this.add(geometry(around), thing, -3);
    this.add(geometry(ground), this.paint(GROUND_VERT, groundFrag(steps)), -2);
    this.add(
      geometry(glass),
      this.paint(THING_VERT, GLASS_FRAG, {
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
      }),
      6
    );
    if (page === "desk") this.uniforms.uDesk.value = 1;
    if (page !== "up") {
      this.birds = this.add(flock(), this.paint(BIRD_VERT, BIRD_FRAG), 2);
      this.birds.position.set(-15, 12.4, -88);
      this.birds.scale.setScalar(1.35);
      this.birds.updateMatrixWorld(true);
      this.birds.visible = false;
    }
    for (const o of this.afar) o.visible = false;
    return true;
  }

  /** Presses the valley's own land down under the snow that was made for the village. */
  sink(position: BufferAttribute) {
    const { array } = position;
    for (let i = 0; i < array.length; i += 3) {
      /* as in build.py, reach(): toward the home page's view it goes twice as far */
      const along = array[i + 2] - DOOR[2] + 20 * METRE;
      const off = Math.max(Math.abs(array[i] - DOOR[0]), along > 0 ? along * 0.46 : -along);
      array[i + 1] -= 0.04 * (1 - ease((off / METRE - 104) / 20));
    }
    position.needsUpdate = true;
  }

  /** Seconds since the birds came into sight; null while there are none. */
  fly(seconds: number | null) {
    if (!this.birds) return;
    this.birds.visible = seconds !== null;
    this.uniforms.uBirds.value = seconds ?? 0;
  }

  /** The footer's lake covers the valley's floor, so nothing stands on it there. */
  show(on: boolean) {
    this.group.visible = on;
  }
}
