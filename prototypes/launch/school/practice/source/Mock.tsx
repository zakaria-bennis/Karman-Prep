"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Frame from "../../_portal/Frame";
import { Head } from "../../_portal/bits";
import { Tray } from "../../_portal/Tray";
import { GO, QUIET, ON_SKY } from "../../_portal/btn";
import s from "../../_portal/school.module.css";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { Ring } from "@/components/portal-kit/kit";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { NavigatorDialog } from "@/components/learn/quiz-shell/Navigator";
import { ChevronIcon } from "@/components/learn/quiz-shell/icons";
import { modeFor } from "@/lib/quiz/mode";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import { Q, TOPICS, names, right, share, skills } from "./data";
import m from "./mock.module.css";

const CLASS = { 60: "Period 6 SAT Prep", 25: "Period 2 SAT Prep", 3: "Saturday SAT Prep" } as Record<number, string>;
const tone = (p: number) => `color-mix(in oklab, #46b98a ${Math.max(0, Math.min(100, (p - 25) * 1.7))}%, #e2705f)`;

export default function Mock({ s: view, n, sort, open }: { s: string; n: number; sort: string; open: string }) {
  if (view === "question") return <Open shown={open === "answer"} list={open === "list"} />;
  return (
    <Frame admin={false} name="Jordan Avery" school="Cedar High School">
      <div className={`${s.page} ${m.page}`} data-view={view}>
        <Head
          title="Percentages"
          back={{ href: "#", label: CLASS[n] }}
          actions={
            view === "work" ? (
              <>
                <span className={`${lib.glass} ${m.clock}`}>{n === 3 ? "6:15" : "9:40"}</span>
                <button type="button" className={ON_SKY}>End</button>
              </>
            ) : (
              <Tray label="Show" id="v" options={[{ id: "q", label: "Questions" }, { id: "c", label: "Class" }]} value={view === "results" ? "q" : "c"} onChange={() => {}} />
            )
          }
        />
        {view === "work" ? <Work n={n} /> : view === "results" ? <Results n={n} sort={sort} /> : <After n={n} />}
      </div>
    </Frame>
  );
}

function Work({ n }: { n: number }) {
  const all = names(n);
  const [a, b] = n > 40 ? [6, 37] : n > 10 ? [3, 15] : [1, 1];
  const piles = [
    { id: "wait", title: "Not started", who: all.slice(0, a) },
    { id: "going", title: "In progress", who: all.slice(a, a + b) },
    { id: "done", title: "Done", who: all.slice(a + b) },
  ];
  const [at, setAt] = useState("going");
  return (
    <div className={m.folders} data-many={n > 40 || undefined} data-few={n < 10 || undefined}>
      {piles.map((p) => (
        <section key={p.id} className={m.folder} data-pile={p.id} data-open={at === p.id || undefined}>
          <h2 onClick={() => setAt(p.id)}>
            {p.title} <b>{p.who.length}</b>
          </h2>
          <ul className={lib.glass}>
            {p.who.map((x) => <li key={x}>{x}</li>)}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ranked(n: number, sort: string, set?: { text: string; p: number }[]) {
  const rows = set ? set.map((x, i) => ({ no: i + 1, ...x })) : Q.map((text, i) => ({ no: i + 1, text, p: share(n)[i] }));
  return sort === "missed" ? [...rows].sort((x, y) => x.p - y.p) : rows;
}
const Sort = ({ sort, id }: { sort: string; id: string }) => (
  <Tray label="Order" id={id} options={[{ id: "missed", label: "Most missed" }, { id: "order", label: "In order" }]} value={sort} onChange={() => {}} />
);

function Rows({ n, sort, at, set }: { n: number; sort: string; at?: number; set?: { text: string; p: number }[] }) {
  return (
    <ol className={m.rows}>
      {ranked(n, sort, set).map((r) => (
        <li key={r.no} data-at={r.no === at || undefined}>
          <button type="button">
            <i>{r.no}</i>
            <span className={m.stem}>{r.text}</span>
            <span className={m.bar} style={{ "--p": `${r.p}%`, "--tone": tone(r.p) } as React.CSSProperties} />
            <b>{r.p}%</b>
          </button>
        </li>
      ))}
    </ol>
  );
}
function Results({ n, sort }: { n: number; sort: string }) {
  return (
    <section className={`${lib.glass} ${m.results}`}>
      <Sort sort={sort} id="sort" />
      <Rows n={n} sort={sort} />
    </section>
  );
}

function After({ n }: { n: number }) {
  const who = names(n).map((name, i) => ({ name, r: right(n)[i], open: n > 40 ? i % 9 === 1 : n > 10 ? i % 8 === 1 : i === 1 }));
  const left = who.filter((w) => w.open).length;
  const mean = Math.round((right(n).reduce((a, b) => a + b, 0) / n) * 10);
  return (
    <div className={m.after}>
      <section className={`${lib.glass} ${m.spread}`} aria-label="Right answers">
        <div className={m.cols} data-many={n > 40 || undefined} data-few={n < 10 || undefined}>
          {Array.from({ length: 11 }, (_, r) => (
            <div key={r} style={{ "--tone": tone(r * 10 + 5) } as React.CSSProperties}>
              <ul>
                {who.filter((w) => w.r === r).map((w) => <li key={w.name} data-open={w.open || undefined}>{w.name}</li>)}
              </ul>
              <b>{r}</b>
            </div>
          ))}
        </div>
      </section>
      <div className={m.side}>
        <section className={`${lib.glass} ${m.mean}`}>
          <Ring value={mean / 100} label={`${mean}% right`}>
            <b>{mean}%</b>
            <span className={m.was}>from {mean - 14}%</span>
          </Ring>
          <div>
            <p className={m.leftover}><b>{left}</b> unfinished</p>
            <button type="button" className={QUIET}>Assign the rest</button>
          </div>
        </section>
        <section className={`${lib.glass} ${m.next}`}>
          <h2>Next class</h2>
          <ol>
            <li>
              <span className={m.tiles}>
                {ranked(n, "missed").slice(0, 3).map((r) => <i key={r.no} style={{ "--tone": tone(r.p) } as React.CSSProperties}>{r.no}</i>)}
              </span>
              <button type="button" className={GO}>Try again</button>
            </li>
            {skills.slice(1).map((k, i) => (
              <li key={k.name}>
                <span>
                  {k.name}
                  <span className={m.bar} style={{ "--p": `${k.now}%`, "--tone": tone(k.now) } as React.CSSProperties} />
                </span>
                <button type="button" className={QUIET} data-i={i}>Start</button>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

const PASSAGE = `Marine ecologist Ilse Marrow and colleagues tracked how quickly seagrass returned to four bays off a northern coast after boat anchoring was banned. In each bay, divers counted the living shoots inside the same marked plots every spring for four years. Two of the bays, Alder and Birch, are sheltered by long sandbars; the other two, Corran and Dune, open directly onto the sea and are churned by winter storms.

Because seagrass spreads mostly by sending out underground stems, Marrow expected growth to start slowly and then quicken wherever the seabed stayed still long enough for those stems to take hold. She also cautioned that a ban alone might do little where the sand itself keeps moving: new shoots there can be buried or torn loose before they have rooted. Marrow therefore predicted that the sheltered bays would recover far more of their seagrass than the open bays would, and that the difference between them would become greater over time.`;
const CH = [
  "In every bay, the number of shoots per square meter was higher in the fourth spring than it had been in the first spring, although the increase in Dune Bay was smaller than the increase in Corran Bay.",
  "Alder and Birch bays each gained more than 100 shoots per square meter over the four springs, while Corran and Dune bays each gained fewer than 40, and the gap widened every year.",
  "In the first spring after the ban, all four bays had between 20 and 40 shoots per square meter, which suggests that anchoring had damaged the sheltered and open bays to a similar degree.",
  "Birch Bay had fewer shoots per square meter than Alder Bay did in each of the four springs, although both of these bays are sheltered from winter storms by long sandbars.",
];
const PICKS = [17, 20, 14, 9];
const line = (label: string, ys: number[]) => ({ kind: "line", label, points: ys.map((y, i) => [i + 1, y]) });
const q = {
  id: "made-up-1", subject: "reading", topic_cluster: "Evidence", difficulty_level: 5, answer_format: "multiple_choice",
  question_text: "Which choice best describes data from the graph that support Marrow's prediction?",
  passage_intro: null, passage: PASSAGE, passage_a: null, passage_b: null, reviewed_passage: null, figure_kind: "chart",
  figure_table_data: null, figure_geometry_data: null, figure_svg: null, figure_spec: null, image_url: null, image_alt: null,
  figure_chart_data: {
    kind: "line_graph", chart_kind: "line_graph", title: "Seagrass Shoots in Four Bays", confidence: 1,
    x_axis: { label: "Spring after the ban", min: 1, max: 4, tick_step: 1, categories: null },
    y_axis: { label: "Shoots per square meter", min: 0, max: 200, tick_step: 50, categories: null },
    series: [line("Alder", [36, 70, 122, 184]), line("Birch", [30, 56, 98, 150]), line("Corran", [34, 40, 52, 66]), line("Dune", [24, 26, 34, 38])],
  },
  answer_choices: CH.map((t, i) => ({ id: `c${i}`, question_id: "made-up-1", letter: "ABCD"[i], choice_text: t, choice_table_data: null, choice_figure_spec: null })),
} as unknown as StudentQuizQuestion;
const review = { correct_answer: "B", numeric_tolerance: null, explanation_text: "Marrow predicted that sheltered bays would recover far more than open ones, and that the difference would grow. Alder and Birch each gained well over 100 shoots, Corran and Dune fewer than 40, and the lines move apart each spring.", explanation_per_choice: null, desmos_strategy: null, explanation_figure: null, explanation_parts: null, isCorrect: true, studentAnswer: "B" } as unknown as StudentQuizReview;

function Open({ shown, list }: { shown: boolean; list: boolean }) {
  const [bar, setBar] = useState<Element | null>(null);
  const [rows, setRows] = useState<Element[]>([]);
  useEffect(() => {
    const t = setInterval(() => {
      const f = document.querySelector('[data-quiz-bar="bottom"]');
      if (!f) return;
      let slot = f.querySelector("[data-mock-slot]");
      if (!slot) {
        const end = f.lastElementChild!;
        const wrap = document.createElement("div");
        wrap.style.cssText = "display:flex;gap:10px;align-items:center";
        slot = document.createElement("div");
        slot.setAttribute("data-mock-slot", "");
        f.append(wrap);
        wrap.append(slot, end);
      }
      setBar(slot);
      setRows([...document.querySelectorAll("[data-ink-choice]")]);
      clearInterval(t);
    }, 300);
    return () => clearInterval(t);
  }, []);
  return (
    <div className={m.quiz} data-shown={shown || undefined}>
      <QuizShell
        mode={shown ? modeFor("preview", { hasTutor: false }) : { ...modeFor("held", { hasTutor: false }), canBookmark: false }}
        questions={[q]} total={10} attemptKey={`m${shown}`} index={0} section="Evidence from graphs"
        onNavigate={() => {}} onExit={() => {}} reviews={shown ? { [q.id]: review } : {}}
        asking={list ? (
          <div className={`${lib.library} ${m.list}`}>
            <NavigatorDialog compact={false} title="Questions" onClose={() => {}}>
              <Sort sort="missed" id="nav" />
              <Rows n={60} sort="missed" at={1} set={TOPICS} />
            </NavigatorDialog>
          </div>
        ) : undefined}
        progress={
          <button type="button" className={m.counter}>
            <b>1</b> of 10 <ChevronIcon dir="up" size={16} />
          </button>
        }
      />
      {bar && createPortal(<button type="button" className={QUIET}>{shown ? "Hide answer" : "Show answer"}</button>, bar)}
      {shown && rows.map((r, i) => createPortal(<span className={m.pick} style={{ "--p": `${(PICKS[i] / 60) * 100}%` } as React.CSSProperties}><b>{PICKS[i]}</b></span>, r, String(i)))}
    </div>
  );
}
