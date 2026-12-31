// /dev/tutor-application: the new tutor application, drawn as working mockups (nothing here is live). It saves nothing
// outside this browser, sends nothing and reads no database. With no address after it, a list of every screen.
//   ?v=a|b      the version: a, the page beside the form; b, the page itself is filled in
//   &at=open|you|teach|record|review|sent|later   the screen to open on, with made-up answers for the ones before it
//   &stage=wait|call|booked|thanks|exam|sat|paid  with at=later: where they stand on the private link
//   &name=long  a very long name      &fail=1  the first upload fails      &camera=refused|none
//   &phase=read|teach|watch  with at=record      &back=1  coming back to it      &stand=1  the drawn room as the camera
// Production builds return 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import "@/app/(site)/site-styles";
import Application from "./Application";
import type { Answers } from "./useApplication";
import { STAGES } from "./words";
import s from "./form.module.css";

export const metadata: Metadata = {
  title: "Tutor application (dev)",
  robots: { index: false, follow: false },
};

const AT = ["open", "you", "teach", "record", "review", "sent", "later"] as const;
const Params = z.object({
  v: z.enum(["a", "b"]).optional(),
  at: z.enum(AT).optional(),
  stage: z.enum(["wait", "call", "booked", "thanks", "exam", "sat", "paid"]).default("wait"),
  name: z.enum(["long"]).optional(),
  filled: z.literal("1").optional(),
  fail: z.literal("1").optional(),
  camera: z.enum(["ok", "refused", "none"]).default("ok"),
  phase: z.enum(["read", "teach", "watch"]).optional(),
  back: z.literal("1").optional(),
  stand: z.literal("1").optional(),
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
  const answers: Answers = {
    name: q.name ? "Maximiliana Konstantinopoulou-Featherstonehaugh" : i > 1 ? "Wren Halloway" : "",
    email: i > 1 ? "wren@example.com" : "",
    adult: i > 1,
    subjects: i > 2 ? ["Math", "Reading and Writing"] : [],
    score: i > 2 ? "score-report.png" : "",
    resume: i > 2 ? "wren-halloway-resume.pdf" : "",
    video: i > 3 ? { url: null, seconds: 74 } : null,
  };
  return (
    <SitePage kind="lit" bare noTheme drive="steps" className={litFonts}>
      {q.v ? (
        <Application
          version={q.v}
          start={{ at, answers, keep: !q.at, back: !!q.back }}
          record={{ stand: !!q.stand, camera: q.camera, phase: q.phase }}
          fail={!!q.fail}
          stage={q.stage}
        />
      ) : (
        <Index />
      )}
    </SitePage>
  );
}

/** Every screen of both, one press away. */
function Index() {
  const screens = [
    ["The whole way through", ""],
    ["Opening", "&at=open"],
    ["About you", "&at=you"],
    ["What you teach", "&at=teach"],
    ["Teach one question", "&at=record"],
    ["Look it over", "&at=review"],
    ["Sent", "&at=sent"],
    ...STAGES.map((x) => [`Later: ${x}`, `&at=later&stage=${x}`]),
  ];
  return (
    <div className={s.index}>
      {(["a", "b"] as const).map((v) => (
        <section key={v}>
          <h1>{v === "a" ? "A: beside the form" : "B: on the page itself"}</h1>
          {screens.map(([label, to]) => (
            <a key={label} href={`/dev/tutor-application?v=${v}${to}`}>
              {label}
            </a>
          ))}
        </section>
      ))}
    </div>
  );
}
