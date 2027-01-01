// /dev/tutor-application: the new tutor application, drawn as a working mockup (nothing here is live). It saves nothing
// outside this browser, sends nothing and reads no database.
//   ?at=open|you|reach|week|setup|files|reading|math|review|sent|later   the screen to open on,
//       with made-up answers for the ones before it; &filled=1 answers that screen too
//   &stage=wait|call|booked|through|not|exam|sat|done  with at=later: the page behind the link that comes by email
//   &name=long  a very long name      &fail=1  the first upload fails      &camera=refused|none
//   &phase=on|watch  with at=reading or math      &back=1  coming back to it      &stand=1  the drawn room as the camera
//   &link=make  with at=reading or math: the phone that makes the link      &link=open  the laptop that opens it
//   ?list=1  every screen, one press away
// Production builds return 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { hanken } from "@/components/site/hanken-font";
import { litFonts } from "@/components/site/home/fonts";
import "@/app/(site)/site-styles";
import "@/app/onboarding/intake.css";
import Application from "./Application";
import type { Answers } from "./useApplication";
import { STAGES } from "./words";
import s from "./form.module.css";

export const metadata: Metadata = {
  title: "Tutor application (dev)",
  robots: { index: false, follow: false },
};

const AT = [
  "open",
  "you",
  "reach",
  "week",
  "setup",
  "files",
  "reading",
  "math",
  "review",
  "sent",
  "later",
] as const;
/** Made-up answers, by a made-up person. */
const MADE: [(typeof AT)[number], Answers][] = [
  ["you", { first: "Wren", last: "Halloway", email: "wren@example.com", adult: true }],
  [
    "reach",
    {
      country: "United States",
      state: "Ohio",
      zone: "America/New_York",
      phone: "555 010 0142",
      allowed: "Yes",
      visa: "No",
    },
  ],
  [
    "week",
    {
      hours: "10 to 15",
      times: ["Mon Evening", "Wed Evening", "Sat Morning", "Sat Afternoon"],
      starts: "2027-01-18",
    },
  ],
  ["setup", { computer: "Yes", camera: "Yes", microphone: "Yes", internet: "Yes", tablet: "Yes" }],
  [
    "files",
    { score: "score-report.png", resume: "wren-halloway-resume.pdf", extra: "", heard: "A friend" },
  ],
  ["reading", { reading: { url: null, seconds: 154 } }],
  ["math", { math: { url: null, seconds: 188 } }],
];
const Params = z.object({
  list: z.literal("1").optional(),
  at: z.enum(AT).optional(),
  stage: z.enum(STAGES).default("wait"),
  name: z.enum(["long"]).optional(),
  filled: z.literal("1").optional(),
  fail: z.literal("1").optional(),
  camera: z.enum(["ok", "refused", "none"]).default("ok"),
  phase: z.enum(["on", "watch"]).optional(),
  back: z.literal("1").optional(),
  stand: z.literal("1").optional(),
  link: z.enum(["make", "open"]).optional(),
});

export default async function TutorApplicationDevPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const p = Params.safeParse(await searchParams);
  if (!p.success) notFound();
  const q = p.data;
  const at = q.at ?? "open";
  // everything before the screen it opens on is answered; ?filled=1 answers that screen too
  const i = AT.indexOf(at) + (q.filled ? 1 : 0);
  const answers: Answers = Object.assign(
    {},
    ...MADE.filter(([x]) => AT.indexOf(x) < i).map(([, said]) => said),
    q.name ? { first: "Maximiliana", last: "Konstantinopoulou-Featherstonehaugh" } : {}
  );
  // the site's own type, buttons and fields, without its bar, its valley or its footer: this page is a place of its own,
  // the same by day and by night
  return (
    <div id="ks" className={`ks ${hanken.variable} page-lit lit ${litFonts}`} data-mode="dark">
      {q.list ? (
        <Index />
      ) : (
        <Application
          start={{ at, answers, keep: !q.at, back: !!q.back }}
          video={{ stand: !!q.stand, camera: q.camera, phase: q.phase }}
          fail={!!q.fail}
          stage={q.stage}
          link={q.link}
        />
      )}
    </div>
  );
}

function Index() {
  const screens = [
    ["The whole way through", ""],
    ...AT.slice(0, -1).map((x) => [x, `?at=${x}`]),
    ["reading, the link on the phone", "?at=reading&link=make"],
    ["reading, the link on the laptop", "?at=reading&link=open"],
    ["reading, recording", "?at=reading&phase=on&stand=1"],
    ["math, recording", "?at=math&phase=on&stand=1"],
    ...STAGES.map((x) => [`from the email: ${x}`, `?at=later&stage=${x}`]),
  ];
  return (
    <main className={`${s.world} ${s.index}`}>
      {screens.map(([label, to]) => (
        <a key={label} href={`/dev/tutor-application${to}`}>
          {label}
        </a>
      ))}
    </main>
  );
}
