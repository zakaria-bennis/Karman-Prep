// The moments the setup can be opened at.
import Link from "next/link";
import s from "./choices.module.css";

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
export default function Choices() {
  return (
    <main className={s.choices}>
      <h1>Tutor setup</h1>
      <p>
        {Object.entries(SETUP).map(([at, name]) => (
          <span key={at}>
            {(["day", "night"] as const).map((mode) => (
              <Link
                key={mode}
                href={`/dev/tutor-setup?${at}&page=account&night=${mode === "day" ? 0 : 1}`}
              >
                {name}, {mode}
              </Link>
            ))}
          </span>
        ))}
      </p>
    </main>
  );
}
