"use client";
// A dev-only board of the Rive character options (founder, 2026-12-08: "use Rive to improve the
// characters and their animations"). Each option is a hand-drawn Rive file built from
// assets/rive/<option> (see assets/rive/README.md) and published to public/rive/<option>.riv.
//   /dev/characters              every option, numbered so he can answer by number
//   /dev/characters?only=end-ink one option alone and large, for recording
// Production builds return 404 (NODE_ENV is fixed at build time).
import { notFound } from "next/navigation";
import { useEffect, useState } from "react";
import { RiveCharacter } from "@/components/rive/RiveCharacter";

type Option = { n: number; file: string; name: string; does: string };

const MOMENTS: { title: string; where: string; options: Option[] }[] = [
  {
    title: "End of a quiz",
    where: "Takes the place of the character's hop, nod or slump on every activity's end screen.",
    options: [
      {
        n: 1,
        file: "end-soft",
        name: "Soft",
        does: "Crouches, hops with his eyes shut in a smile, wags and settles.",
      },
      {
        n: 2,
        file: "end-ink",
        name: "Ink",
        does: "Drawn on in gold lines, color washes in, then he winks.",
      },
      {
        n: 3,
        file: "end-paper",
        name: "Paper",
        does: "Folds open from paper, lifts his head, swishes his tail and bows.",
      },
    ],
  },
  {
    title: "A new friend",
    where: "Plays on Rewards when a challenge wins a character.",
    options: [
      {
        n: 4,
        file: "friend-light",
        name: "Light up",
        does: "Gray and asleep, as locked friends are; its color rises, it wakes and flaps.",
      },
      {
        n: 5,
        file: "friend-bloom",
        name: "Bloom",
        does: "A bud of leaves sways and opens; the owl pops up, looks about and waves.",
      },
    ],
  },
];

function kb(bytes: number) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function Tile({ o, replay, dark }: { o: Option; replay: number; dark: boolean }) {
  const [own, setOwn] = useState(0);
  const [size, setSize] = useState<number | null>(null);
  const src = `/rive/${o.file}.riv`;
  useEffect(() => {
    fetch(src)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((b) => setSize(b ? b.byteLength : -1))
      .catch(() => setSize(-1));
  }, [src]);
  return (
    <figure className="m-0 flex flex-col gap-3">
      <div
        className={`aspect-square w-full overflow-hidden rounded-3xl ${dark ? "bg-white/[0.06]" : "bg-white/70"}`}
      >
        {size === null ? null : size === -1 ? (
          <p className="grid h-full place-items-center px-6 text-center text-sm opacity-70">
            Not published yet: {o.file}.riv
          </p>
        ) : (
          <RiveCharacter
            src={src}
            label={`Option ${o.n}, ${o.name}`}
            replay={replay + own}
            className="h-full w-full"
          />
        )}
      </div>
      <figcaption className="flex items-start justify-between gap-4">
        <div>
          <p className="text-lg font-semibold">
            {o.n}. {o.name}
          </p>
          <p className="text-sm opacity-75">{o.does}</p>
          <p className="mt-1 text-xs tabular-nums opacity-60">
            {size && size > 0 ? kb(size) : " "}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOwn((x) => x + 1)}
          className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium ${dark ? "bg-white/10 hover:bg-white/15" : "bg-black/5 hover:bg-black/10"}`}
        >
          Play again
        </button>
      </figcaption>
    </figure>
  );
}

export default function CharactersBoard() {
  if (process.env.NODE_ENV === "production") notFound();
  const [replay, setReplay] = useState(0);
  const [dark, setDark] = useState(true);
  const [only, setOnly] = useState<string | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setOnly(q.get("only"));
    if (q.get("light") !== null) setDark(false);
  }, []);
  const alone = MOMENTS.flatMap((m) => m.options).find((o) => o.file === only);
  if (alone)
    return (
      <main
        className={`grid min-h-screen place-items-center p-5 ${dark ? "bg-[#0f1726] text-[#f4efe6]" : "bg-[#efe8dc] text-[#2a2118]"}`}
      >
        <div className="w-full max-w-[560px]">
          <Tile o={alone} replay={replay} dark={dark} />
        </div>
      </main>
    );
  return (
    <main
      className={`min-h-screen px-5 py-10 sm:px-10 ${dark ? "bg-[#0f1726] text-[#f4efe6]" : "bg-[#efe8dc] text-[#2a2118]"}`}
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-12">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="text-3xl font-semibold">Characters in Rive</h1>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              className={`rounded-full px-4 py-2 text-sm font-medium ${dark ? "bg-white/10 hover:bg-white/15" : "bg-black/5 hover:bg-black/10"}`}
            >
              {dark ? "Light" : "Dark"}
            </button>
            <button
              type="button"
              onClick={() => setReplay((x) => x + 1)}
              className={`rounded-full px-4 py-2 text-sm font-medium ${dark ? "bg-white/10 hover:bg-white/15" : "bg-black/5 hover:bg-black/10"}`}
            >
              Play all again
            </button>
          </div>
        </header>
        {MOMENTS.map((m) => (
          <section key={m.title} className="flex flex-col gap-5">
            <div>
              <h2 className="text-2xl font-semibold">{m.title}</h2>
              <p className="opacity-75">{m.where}</p>
            </div>
            <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {m.options.map((o) => (
                <Tile key={o.file} o={o} replay={replay} dark={dark} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
