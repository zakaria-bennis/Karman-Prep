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

function geometry(s: Shape, onto: BufferGeometry = new BufferGeometry()): BufferGeometry {
  onto.setAttribute("position", new BufferAttribute(s.position, 3));
  onto.setAttribute("normal", new BufferAttribute(s.normal, 3, true));
  onto.setAttribute("uvw", new BufferAttribute(s.uvw, 3));
  onto.setAttribute("bake", new BufferAttribute(s.bake, 4, true));
  onto.setIndex(new BufferAttribute(s.index, 1));
  return onto;
}

/** One plain tree, standing in every place of the woods. */
function woods(tree: Shape, places: Shape): InstancedBufferGeometry {
  const g = geometry(tree, new InstancedBufferGeometry()) as InstancedBufferGeometry;
  const count = places.position.length / 3;
  g.setAttribute("stand", new InstancedBufferAttribute(places.position, 3));
  const grow = Float32Array.from(
    { length: count * 2 },
    (_, i) => places.uvw[(i >> 1) * 3 + (i & 1)]
  );
  g.setAttribute("grow", new InstancedBufferAttribute(grow, 2));
  g.instanceCount = count;
  return g;
}

/** Eleven birds in a loose V. Metres. */
function flock(): BufferGeometry {
  const at: number[] = [];
  const seed: number[] = [];
  const wing = [
    [0, 0, -0.09],
    [0, 0, 0.13],
    [0.36, 0.03, -0.12],
    [0.36, 0.03, 0.05],
    [0.86, 0, 0.1],
  ];
  const faces = [0, 1, 2, 1, 3, 2, 2, 3, 4];
  const body = [
    [-0.05, 0, -0.1],
    [0.05, 0, -0.1],
    [0, 0, 0.36],
    [-0.04, 0, 0],
    [0.04, 0, 0],
    [0, 0.02, -0.4],
  ];
  for (let i = 0; i < 11; i++) {
    const side = i % 2 ? 1 : -1;
    const back = Math.ceil(i / 2);
    const r = (i * 0.618) % 1;
    const place = [
      -1.75 * back - r * 0.8,
      0.22 * side * back + r * 0.5,
      side * 1.3 * back + r * 0.7,
      r,
    ];
    const points = [
      ...faces.map((f) => [-wing[f][0], wing[f][1], wing[f][2]]),
      ...faces.map((f) => wing[f]),
      ...body,
    ];
    for (const p of points) {
      at.push(...p);
      seed.push(...place);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(at, 3));
  g.setAttribute("seed", new Float32BufferAttribute(seed, 4));
  return g;
}

export class Village {
  /** Stands in the valley; everything in it is in metres. */
  readonly group = new Group();
  private afar: Object3D[] = [];
  private birds: Mesh | null = null;

  private constructor(
    private uniforms: Uniforms,
    private small: boolean
  ) {
    this.group.position.set(...DOOR);
    this.group.scale.setScalar(METRE);
    this.group.updateMatrixWorld(true);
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
    const [houses, tree, places] = await far;
    const it = new Village(uniforms, small);
    const steps = small ? 8 : 12;
    it.afar.push(it.add(geometry(houses), it.paint(THING_VERT, thingFrag(steps)), -1));
    it.add(
      woods(tree, places),
      it.paint(THING_VERT, thingFrag(steps), { defines: { WOODS: 1 } }),
      -1
    );
    return it;
  }

  /** Our cabin and all that stands near it, for a page that comes down to it. */
  async near(page: Page, gone: () => boolean): Promise<boolean> {
    const [outside, room, glass, around, ground] = await loadShapes(FILE_OF[page]);
    if (gone()) return false;
    const steps = this.small ? 10 : 16;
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
      this.birds.scale.setScalar(1.7);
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
