// Writes every Karman sound, each alternative take and three coin payouts as WAV files, so they can
// be measured (loudness, peak, length) and listened to outside the site. The samples come from the
// same code the browser plays (src/lib/sound/dsp.ts).
// Run: npx tsx scripts/sounds/render-sounds.ts <folder>
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { SOUNDS, TAKES, coinShower, type Sound } from "../../src/lib/sound/catalog";
import { lengthOf, render } from "../../src/lib/sound/dsp";

const RATE = 48000;
const out = path.resolve(process.argv[2] ?? "sounds-out");
mkdirSync(out, { recursive: true });

function wav(samples: Float32Array): Buffer {
  const pcm = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) =>
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2)
  );
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + pcm.length, 4);
  head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write("data", 36);
  head.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([head, pcm]);
}

const all: [string, Sound][] = [
  ...(Object.entries(SOUNDS) as [string, Sound][]),
  ...Object.entries(TAKES).flatMap(([id, takes]) =>
    takes.map((take, i): [string, Sound] => [`${id}-take-${"bc"[i]}`, take])
  ),
  ...[4, 8, 16].map((n): [string, Sound] => [`coins-${n}`, coinShower(n)]),
];
for (const [id, sound] of all) {
  writeFileSync(path.join(out, `${id}.wav`), wav(render(sound.layers, RATE, sound.peakDb)));
  const ms = (lengthOf(sound.layers) * 1000).toFixed(0).padStart(5);
  console.log(`${id.padEnd(22)} ${ms} ms  peak ${sound.peakDb} dB`);
}
console.log(`\n${all.length} files in ${out}`);
