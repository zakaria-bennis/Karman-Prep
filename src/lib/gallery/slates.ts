/*
 * The AI sculpture: three hands that practice drawing circles, one alone, one held by a machine, one shown dots. How
 * they move and what they draw is scripts/dev/gallery/hands.py; the chalk appears on the slates here as they pass.
 */
import {
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  Matrix3,
  RGBAFormat,
  ShaderMaterial,
  Vector2,
  Vector3,
  type Texture,
} from "three";
import { numbers, solid, unzip, type Solid } from "./files";
import {
  Automaton,
  unpackRun,
  type Light,
  type PartsRun,
  type Site,
  type Uniforms,
} from "./machine";
import { SLATE_FRAG, SLATE_VERT } from "./paint-slate";

export interface SlatesRun extends PartsRun {
  /** Half a slate's width and height, and which slate is whose. */
  notes: { half: [number, number]; order: string[] };
}

export class Slates extends Automaton {
  private clocks: Uniforms[] = [];
  private pictures: Texture[] = [];

  static async load(site: Site) {
    const { signal } = site;
    const [raw, lines] = await Promise.all([unzip("ai-run", signal), unzip("ai-lines", signal)]);
    const run = unpackRun<SlatesRun>(raw);
    const names = [...new Set(Object.values(run.parts).map((p) => p.mesh))];
    const solids = await Promise.all(names.map((n) => solid(`ai-${n}`, signal)));
    const made = new Map(names.map((n, i) => [n, solids[i]]));
    const plate = made.get("slate");
    made.delete("slate");
    const it = new Slates(site, run, run.light.answers);
    const { size, maps } = numbers(lines);
    if (plate)
      for (const who of run.notes.order)
        it.slate(plate, who, run, size, maps[`${who}-line`], maps[`${who}-when`]);
    await it.build(made);
    return it;
  }

  private slate(
    s: Solid,
    who: string,
    run: SlatesRun,
    size: number,
    line: Float32Array,
    when: Float32Array
  ) {
    const all = new Uint16Array(size * size * 4);
    for (let i = 0; i < line.length; i++) {
      all[i * 4] = DataUtils.toHalfFloat(line[i]);
      all[i * 4 + 1] = DataUtils.toHalfFloat(when[i]);
    }
    const picture = new DataTexture(all, size, size, RGBAFormat, HalfFloatType);
    picture.magFilter = picture.minFilter = LinearFilter;
    picture.needsUpdate = true;
    this.pictures.push(picture);
    const light: Light = run.light[run.parts[`${who}-slate`].lit];
    const own: Uniforms = {
      ...this.site.hall,
      ...this.shared,
      uTurn: { value: new Matrix3() },
      uSkyDay: { value: light.day.map((c) => new Vector3(...c)) },
      uSkyDusk: { value: light.dusk.map((c) => new Vector3(...c)) },
      uLines: { value: picture },
      uHalf: { value: new Vector2(...run.notes.half) },
      uSec: { value: 0 },
    };
    this.clocks.push(own);
    const paint = new ShaderMaterial({
      uniforms: own,
      vertexShader: SLATE_VERT,
      fragmentShader: SLATE_FRAG,
    });
    this.stand(`${who}-slate`, s, [paint], false);
  }

  protected pose(sec: number) {
    super.pose(sec);
    for (const u of this.clocks) u.uSec.value = sec;
  }

  dispose() {
    super.dispose();
    for (const t of this.pictures) t.dispose();
  }
}
