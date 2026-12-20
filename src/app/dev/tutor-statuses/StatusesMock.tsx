"use client";

// Three sample designs for Statuses, inside the Chat tab (founder, 2026-12-20: statuses live under
// Chat; a switch at the top moves between the chats and the statuses) (page.tsx). Built from the portal's own
// pieces (tutor.module.css, the kit's Pill, Face) so each reads as the real portal would.
//   a  Sections      one list per state, the way an inbox groups what needs you (Graphite)
//   b  Side by side  the list, and the chosen status open beside it to edit and send (Evernote)
//   c  Cards         each status waiting is read in full where it sits (Buffer's drafts)
import { useState } from "react";
import { kitRoot, Pill, type Tone } from "@/components/portal-kit/kit";
import { Chev, Head, Seg } from "@/app/tutor/_portal/Bits";
import { Face } from "@/app/tutor/_portal/tutorData";
import t from "@/app/tutor/_portal/tutor.module.css";
import m from "./mock.module.css";

type Item = {
  id: string;
  who: string;
  when: string;
  from: string;
  state: "review" | "waiting" | "sent";
  pill?: { tone: Tone; word: string };
  subject: string;
  summary: [string, string];
  next: [string, string];
};

const sig = "Best regards,\nDaniel Whitaker";

const ITEMS: Item[] = [
  {
    id: "1",
    who: "Noah Kim",
    when: "Tue, Dec 16 · 5 to 6 PM",
    from: "Written from Zoom",
    state: "review",
    pill: { tone: "bad", word: "Late" },
    subject: "Noah Status (12/16)",
    summary: [
      "Noah focused on quadratic functions, moving between standard and vertex form and reading the vertex straight from each. He practiced sketching the parabola first, which made the questions on maximum height much quicker.",
      "He also worked on command of evidence in Reading and Writing, matching each claim to the line that proves it. Building consistency in quadratic functions remains the priority going forward.",
    ],
    next: [
      "Homework: Quadratic functions, Command of evidence.",
      "Next session: Tuesday, December 23, 5 to 6 PM ET.",
    ],
  },
  {
    id: "2",
    who: "Maya Chen",
    when: "Thu, Dec 18 · 4 to 5 PM",
    from: "Written from Zoom",
    state: "review",
    pill: { tone: "warn", word: "8h left" },
    subject: "Maya Status (12/18)",
    summary: [
      "Maya worked through systems of equations in context, turning each word problem into two equations before solving. She checked every answer against the units in the question, which cut out the small slips from last week.",
      "She also reviewed transitions, sorting each blank by how the two sentences relate. Building consistency in systems of equations remains the priority going forward.",
    ],
    next: [
      "Homework: Systems of equations, Transitions.",
      "Next session: Monday, December 22, 4 to 5 PM ET.",
    ],
  },
  {
    id: "3",
    who: "Leo Park",
    when: "Sat, Dec 20 · 10 to 11 AM",
    from: "Written from the session",
    state: "review",
    pill: { tone: "calm", word: "Ready" },
    subject: "Leo Status (12/20)",
    summary: [
      "Leo went through percentages and ratios, setting up each one as a proportion before reaching for the calculator. He spotted the trap answers that use the wrong whole twice on his own.",
      "He also practiced boundaries in punctuation, deciding between a comma, a semicolon and a colon. Building consistency in percentages remains the priority going forward.",
    ],
    next: [
      "Homework: Percentages, Boundaries.",
      "Next session: Wednesday, December 24, 10 to 11 AM ET.",
    ],
  },
  {
    id: "4",
    who: "Ava Ruiz",
    when: "Sat, Dec 20 · 1 to 2 PM",
    from: "Waiting for Zoom's transcript",
    state: "waiting",
    subject: "",
    summary: ["", ""],
    next: ["", ""],
  },
  {
    id: "5",
    who: "Sofia Reyes",
    when: "Wed, Dec 17 · 6 to 7 PM",
    from: "Sent by email and Messages",
    state: "sent",
    subject: "Sofia Status (12/17)",
    summary: ["", ""],
    next: ["", ""],
  },
  {
    id: "6",
    who: "Ethan Brooks",
    when: "Mon, Dec 15 · 4 to 5 PM",
    from: "Sent by email",
    state: "sent",
    subject: "Ethan Status (12/15)",
    summary: ["", ""],
    next: ["", ""],
  },
];

const review = ITEMS.filter((i) => i.state === "review");
const waiting = ITEMS.filter((i) => i.state === "waiting");
const sent = ITEMS.filter((i) => i.state === "sent");

const textOf = (i: Item) =>
  `Session Duration\n${i.when.replace(" · ", ", ")} ET (1 hour)\n\nSession Summary\n${i.summary.join(
    "\n\n"
  )}\n\nNext Steps\n${i.next.join("\n")}\n\n${sig}`;

/** The Chat tab's own heading, with the switch between its chats and its statuses. */
function Top() {
  const [on, setOn] = useState<"chat" | "statuses">("statuses");
  return (
    <Head title="Chat">
      <Seg
        label="Show"
        options={[
          { id: "chat", name: "Chat" },
          { id: "statuses", name: `Statuses ${review.length}` },
        ]}
        value={on}
        onChange={setOn}
      />
    </Head>
  );
}

function Row({ i, chosen, onPick }: { i: Item; chosen?: boolean; onPick?: () => void }) {
  return (
    <li>
      <button
        type="button"
        className={`${t.row} ${chosen ? m.chosen : ""}`}
        aria-current={chosen || undefined}
        onClick={onPick}
      >
        <Face name={i.who} />
        <span className={t.rowText}>
          <b>{i.who}</b>
          <span>
            {i.when} · {i.from}
          </span>
        </span>
        <span className={t.rowEnd}>
          {i.pill && <Pill tone={i.pill.tone}>{i.pill.word}</Pill>}
          <Chev />
        </span>
      </button>
    </li>
  );
}

/** a: one list per state. A row opens the status page the tutor already knows. */
function Sections() {
  return (
    <div className={t.page}>
      <Top />
      <section className={t.glass} aria-labelledby="review">
        <h2 id="review">
          To review <span className={t.count}>{review.length}</span>
        </h2>
        <ul className={t.rows}>
          {review.map((i) => (
            <Row key={i.id} i={i} />
          ))}
        </ul>
      </section>
      <div className={`${t.split} ${m.top}`}>
        <section className={t.glass} aria-labelledby="waiting">
          <h2 id="waiting">Waiting</h2>
          <ul className={t.rows}>
            {waiting.map((i) => (
              <Row key={i.id} i={i} />
            ))}
          </ul>
          <p className={t.mute}>
            The draft writes itself when Zoom sends the transcript, usually within an hour.
          </p>
        </section>
        <section className={t.glass} aria-labelledby="sent">
          <h2 id="sent">Sent</h2>
          <ul className={t.rows}>
            {sent.map((i) => (
              <Row key={i.id} i={i} />
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

/** b: the list, and the chosen status open beside it, ready to edit and send. */
function SideBySide() {
  const [at, setAt] = useState(review[0].id);
  const open = ITEMS.find((i) => i.id === at)!;
  return (
    <div className={t.page}>
      <Top />
      <div className={m.side}>
        <section className={t.glass} aria-labelledby="list">
          <h2 id="list">
            To review <span className={t.count}>{review.length}</span>
          </h2>
          <ul className={t.rows}>
            {review.map((i) => (
              <Row key={i.id} i={i} chosen={i.id === at} onPick={() => setAt(i.id)} />
            ))}
          </ul>
          <h3 className={m.sub}>Waiting</h3>
          <ul className={t.rows}>
            {waiting.map((i) => (
              <Row key={i.id} i={i} />
            ))}
          </ul>
          <h3 className={m.sub}>Sent</h3>
          <ul className={t.rows}>
            {sent.map((i) => (
              <Row key={i.id} i={i} />
            ))}
          </ul>
        </section>
        <section className={t.glass} aria-labelledby="open">
          <h2 id="open">
            {open.who}
            <small>{open.from}</small>
          </h2>
          <label className={t.field}>
            Status
            <textarea
              className={`${t.statusText} ${m.text}`}
              defaultValue={textOf(open)}
              key={`t${open.id}`}
            />
          </label>
          <div className={t.actions}>
            <button type="button" className={t.go}>
              Send to parents
            </button>
            <button type="button" className={t.soft}>
              Copy
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

/** c: every status waiting, read in full where it sits; Send is one press from the feed. */
function Cards() {
  return (
    <div className={t.page}>
      <Top />
      <div className={m.feed}>
        {review.map((i) => (
          <article key={i.id} className={`${t.glass} ${m.card}`} aria-label={`${i.who}'s status`}>
            <header className={m.cardHead}>
              <Face name={i.who} />
              <span className={t.rowText}>
                <b>{i.who}</b>
                <span>
                  {i.when} · {i.from}
                </span>
              </span>
              {i.pill && <Pill tone={i.pill.tone}>{i.pill.word}</Pill>}
            </header>
            <b className={m.subject}>{i.subject}</b>
            {i.summary.map((p) => (
              <p key={p.slice(0, 12)} className={m.para}>
                {p}
              </p>
            ))}
            <p className={`${m.para} ${m.steps}`}>
              {i.next[0]}
              <br />
              {i.next[1]}
            </p>
            <div className={t.actions}>
              <button type="button" className={t.soft}>
                Send
              </button>
              <button type="button" className={t.soft}>
                Edit
              </button>
            </div>
          </article>
        ))}
        <section className={t.glass} aria-labelledby="later">
          <h2 id="later">Waiting and sent</h2>
          <ul className={t.rows}>
            {[...waiting, ...sent].map((i) => (
              <Row key={i.id} i={i} />
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

export default function StatusesMock({ v }: { v: "a" | "b" | "c" }) {
  // the Chat tab is drawn without the kit's tokens (Shell.tsx), so Statuses brings its own
  return (
    <div className={kitRoot}>
      {v === "b" ? <SideBySide /> : v === "c" ? <Cards /> : <Sections />}
    </div>
  );
}
