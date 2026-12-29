// The setup and the Connections designs, and the moments each can be opened at.
import Link from "next/link";
import s from "./shared.module.css";

const SETUP = {
  "at=zoom": "The start",
  "at=checking": "Half way",
  "at=fix&off=plan": "No paid plan",
  "at=fix&off=cloud": "Cloud Recording is off",
  "at=fix&off=transcript": "Audio transcript is off",
  "at=fix&off=auto": "Automatic recording is off",
  "at=calendar": "Calendar",
  "at=google": "Google",
  "at=microsoft": "Outlook",
  "at=apple": "Apple",
  "at=done": "Done",
};
const LINKS = {
  "state=new": "Nothing connected",
  "state=good": "All working",
  "state=fix": "Something broke",
  "state=unsure": "Couldn't check",
};
const ROWS = [
  { name: "Setup", part: "part=setup", at: SETUP },
  { name: "Connections A, one list", part: "part=connections&design=a", at: LINKS },
  { name: "Connections B, open one", part: "part=connections&design=b", at: LINKS },
  { name: "Connections C, the picture", part: "part=connections&design=c", at: LINKS },
];

export default function Choices() {
  return (
    <main className={s.choices}>
      <h1>Tutor setup and connections</h1>
      {ROWS.map((row) => (
        <section key={row.name}>
          <h2>{row.name}</h2>
          <p>
            {Object.entries(row.at).map(([at, name]) => (
              <span key={at}>
                {(["day", "night"] as const).map((mode) => (
                  <Link
                    key={mode}
                    href={`/dev/tutor-setup?${row.part}&${at}&page=account&night=${mode === "day" ? 0 : 1}`}
                  >
                    {name}, {mode}
                  </Link>
                ))}
              </span>
            ))}
          </p>
        </section>
      ))}
    </main>
  );
}
