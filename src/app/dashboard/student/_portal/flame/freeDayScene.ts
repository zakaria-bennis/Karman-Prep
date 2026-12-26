// The free day's moment, drawn: the ground its light falls on, the sparks a breath throws off, the character's face as
// it blows, and where everything stands on each screen (FreeDay.tsx runs it). Everything is worked out from the second
// it is, so any instant can be looked at on its own. Pure but for the elements it is handed.
import { animalIn } from "@/components/portal/animals/AnimalArt";
import { breathAt, inhaleAt, pulse, ramp } from "./freeDayTime";

/** How tall a character is for its width, down to its chin. */
const TALL = (128 / 120) * 0.94;

/** Where the moment stands: the coal's foot, how large the fire's pictures are drawn, and how large the character is. */
export function stageOf(width: number, height: number) {
  const phone = width < 700;
  // a short window gets a smaller fire, higher up (a phone on its side, the smallest), so the words always fit
  const low = height < 480,
    fit = Math.min(1, height / (low ? 1000 : phone ? 740 : 860)),
    scale = (phone ? 0.86 : 0.95) * fit,
    face = (phone ? 214 : 236) * fit,
    back = (phone ? 164 : 182) * fit,
    gap = 14 * fit;
  // and never so high that a tall hat is cut off when the character starts back
  const highest = 84 * scale + gap + face * TALL + back + 6;
  return {
    x: width / 2,
    y: Math.round(Math.max(highest, height * (low ? 0.5 : phone ? 0.56 : 0.6))),
    scale,
    face,
    /** How far it starts back from the flame, and how close over the coal it blows. */
    back,
    gap,
  };
}
export type Stage = ReturnType<typeof stageOf>;

/** Where the character is over the fire at a second: its picture's left, top and stretch. */
export function poseAt(t: number, s: Stage) {
  const breath = breathAt(t),
    inhale = inhaleAt(t),
    unit = s.face / 100,
    since = t - 3.82,
    back = since > 0 ? 1 - Math.exp(-5.5 * since) * Math.cos(9 * since) : 0,
    glad = ramp(t, 4.55, 4.75);
  return {
    left: s.x - s.face / 2 + breath * Math.sin(t * 61) * 0.7 * unit,
    top:
      s.y -
      84 * s.scale -
      s.gap -
      s.face * TALL +
      unit * (9 * breath - 9 * inhale + 1.6 * Math.sin(t * 2.1) * glad) -
      s.back * back,
    wide: 1 + 0.05 * inhale - 0.02 * breath,
    tall: 1 + 0.02 * inhale - 0.035 * breath + 0.05 * pulse(t, 3.82, 3.92, 3.97, 4.22),
    turn: 2.4 * Math.sin(t * 1.5) * (1 - breath) * (1 - inhale),
  };
}

const INK = "#24180F";
/** The face at a second: worried over the ember, cheeks full, blowing, startled, then glad. A flat face is
 *  drawn in the same parts as the others (Fox.tsx, characters.tsx), and one without a part does without it; an animal
 *  of its own blows in its own way (components/portal/animals). `here` is how much
 *  of this it wears: 0 is its everyday face, as in its circle. */
export function faceAt(root: Element, t: number, here: number) {
  const breath = breathAt(t),
    inhale = inhaleAt(t),
    glad = ramp(t, 4.55, 4.75) * here,
    startled = pulse(t, 3.82, 3.92, 4.35, 4.5),
    blink = pulse(t, 0.72, 0.77, 0.79, 0.86);
  const animal = animalIn(root);
  if (animal)
    return animal.blow(
      here > 0
        ? {
            inhale: inhale * here,
            breath: breath * here,
            worried: ramp(t, 0.35, 0.6) * (1 - ramp(t, 0.9, 1.1)) * here,
            startled: startled * here,
            glad,
            blink: blink * here,
          }
        : null
    );
  const part = (name: string) => root.querySelector<SVGGraphicsElement>(name);
  part(".m-eyes")?.setAttribute(
    "transform",
    `translate(0 ${4.2 * ramp(t, 0.3, 0.7) * (1 - ramp(t, 4.4, 4.6)) * here})`
  );
  const lid = part(".m-lid");
  if (lid) {
    lid.style.transformBox = "fill-box";
    lid.style.transformOrigin = "center";
    lid.style.opacity = String(1 - glad);
    lid.style.transform = `scale(${1 + 0.16 * startled}, ${(1 + 0.2 * startled - 0.42 * breath) * (1 - 0.9 * blink)})`;
  }
  part(".m-eH")?.setAttribute("opacity", String(glad));
  part(".m-bD")?.setAttribute("opacity", String(Math.min(1, breath * 1.4)));
  part(".m-bS")?.setAttribute("opacity", String(ramp(t, 0.35, 0.6) * (1 - ramp(t, 0.9, 1.1))));
  root.querySelectorAll<SVGEllipseElement>(".m-blush").forEach((cheek) => {
    const k = 1 + 0.75 * inhale + 0.45 * breath + 0.25 * glad;
    const x = Number(cheek.getAttribute("cx")),
      y = Number(cheek.getAttribute("cy"));
    cheek.setAttribute("transform", `translate(${x * (1 - k)} ${y * (1 - k)}) scale(${k})`);
    cheek.setAttribute("opacity", String(0.55 + 0.35 * Math.max(inhale, breath, glad)));
  });
  const mouth = part(".m-mouth");
  if (!mouth) return;
  const round = Math.max(breath, inhale * 0.45);
  mouth.dataset.smile ??= mouth.getAttribute("d") ?? "";
  if (round > 0.08) {
    const a = 1.2 + 2 * breath + 0.5 * inhale,
      b = 1.2 + 2.5 * breath;
    mouth.setAttribute("d", `M${-a} -5.2A${a} ${b} 0 1 0 ${a} -5.2A${a} ${b} 0 1 0 ${-a} -5.2Z`);
    mouth.setAttribute("fill", INK);
    mouth.setAttribute("stroke-width", "0.8");
    return;
  }
  mouth.setAttribute("fill", "none");
  mouth.setAttribute("stroke-width", "1.8");
  mouth.setAttribute(
    "d",
    glad > 0.3
      ? "M-6.4 -8Q0 -0.6 6.4 -8"
      : t > 0.35 && t < 4.6 && here > 0.5
        ? "M-4 -6.4Q0 -6.8 4 -6.4"
        : mouth.dataset.smile
  );
}

// ---------------------------------------------------------------- the sparks

type Spark = { at: number; life: number; size: number; path: [number, number][] };
/** Thrown off by the breath, slowed by the air, lifted by the heat. The same ones every time. */
export function sparksOf(): Spark[] {
  let seed = 7;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const list: Spark[] = [];
  for (let at = 1.4; at < 5; at += 1 / 60)
    for (let n = breathAt(at) * 2.6 + pulse(at, 3.6, 3.9, 4.3, 4.8) * 0.9; n > chance(); n--) {
      const way = -Math.PI / 2 + (chance() - 0.5) * 2.7,
        speed = 90 + 260 * chance() * chance(),
        life = 0.35 + 1.1 * chance() * chance(),
        sway = chance() * 9,
        path: [number, number][] = [];
      let x = (chance() - 0.5) * 60,
        y = -20 - chance() * 44,
        vx = Math.cos(way) * speed * 1.2,
        vy = Math.sin(way) * speed * 0.75;
      for (let k = 0; k <= life * 60; k++) {
        path.push([x, y]);
        vx += (-vx * 2.2 + Math.sin(k * 0.1 + sway) * 90) / 60;
        vy += (-vy * 2 - 95) / 60;
        x += vx / 60;
        y += vy / 60;
      }
      list.push({ at, life, path, size: 0.7 + chance() * 0.9 });
    }
  return list;
}

/** Draws them round the coal's foot, which is at 0, 0; one unit is a picture's own dot. Each cools from white to red. */
export function drawSparks(g: CanvasRenderingContext2D, sparks: readonly Spark[], t: number) {
  g.save();
  g.globalCompositeOperation = "lighter";
  g.lineCap = "round";
  for (const s of sparks) {
    const age = t - s.at;
    if (age < 0 || age > s.life) continue;
    const i = Math.min(s.path.length - 1, Math.floor(age * 60)),
      to = s.path[i],
      from = s.path[Math.max(0, i - 1)],
      cold = age / s.life;
    g.globalAlpha = (1 - cold) ** 0.7;
    g.strokeStyle = `rgb(255 ${Math.round(225 - 150 * cold)} ${Math.round(150 * (1 - cold) ** 2 + 20)})`;
    g.lineWidth = s.size * 1.7 * (1 - 0.5 * cold);
    g.beginPath();
    g.moveTo(from[0], from[1]);
    g.lineTo(to[0] + 0.1, to[1]);
    g.stroke();
  }
  g.restore();
}

// ---------------------------------------------------------------- the ground

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const noise = (x: number, y: number) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    a = x - i,
    b = y - j,
    u = a * a * (3 - 2 * a),
    v = b * b * (3 - 2 * b);
  return (
    (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) +
    (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v
  );
};
const earth = (x: number, y: number) =>
  noise(x, y) * 0.52 + noise(x * 2.1, y * 2.1) * 0.27 + noise(x * 4.7, y * 4.7) * 0.21;

/** Bare earth seen from a little above and lit by the coal alone: each point by how far the light is from it, and how
 *  much it faces it. Drawn once, at half size; the fire only makes it brighter or darker. */
export function paintGround(canvas: HTMLCanvasElement, width: number, height: number, s: Stage) {
  const STEP = 2,
    w = Math.ceil(width / STEP),
    h = Math.ceil(height / STEP),
    g = canvas.getContext("2d");
  if (!g) return;
  canvas.width = w;
  canvas.height = h;
  const picture = g.createImageData(w, h),
    up = 300,
    far = 700,
    horizon = s.y - 150,
    coal = (up * far) / (s.y - 6 - horizon),
    lamp = 70,
    bright = (v: number) => 255 * Math.min(1, v) ** (1 / 2.2);
  for (let y = 0; y < h; y++) {
    const sy = y * STEP;
    if (sy < horizon + 24) continue;
    const z = (up * far) / (sy - horizon),
      away = z - coal,
      rise = ramp(sy, horizon + 24, s.y - 20);
    for (let x = 0; x < w; x++) {
      const across = ((x * STEP - s.x) * z) / far,
        light = lamp ** 3 / (across * across + away * away + lamp * lamp) ** 1.5;
      if (light < 0.002) continue;
      const here = earth(across / 9 + 40, z / 9),
        bump = (here - earth(across / 9 + 40 + across / 400, z / 9 + away / 400)) * 5,
        soil = 0.22 + 0.5 * earth(across / 26 + 9, z / 26) * (0.6 + 0.6 * here),
        v = Math.max(0, light * soil * (1 + bump)) * 2.1 * rise,
        k = (y * w + x) * 4;
      // unlit earth is not there at all, so the page behind shows through to where the light gives out
      const lit = bright(v);
      picture.data[k] = 255;
      picture.data[k + 1] = 255 * 0.36 ** (1 / 2.2);
      picture.data[k + 2] = 255 * 0.1 ** (1 / 2.2);
      picture.data[k + 3] = lit * ramp(light, 0.002, 0.03);
    }
  }
  g.putImageData(picture, 0, 0);
}
