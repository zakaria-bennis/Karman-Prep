// The list of designs and the moments each can be opened at.
import Link from "next/link";
import s from "./shared.module.css";

const SETUP = {
  zoom: "The start",
  checking: "Checking Zoom",
  fix: "A setting is off",
  calendar: "Calendar",
  done: "Done",
};
const LINKS = {
  new: "Nothing connected",
  good: "All working",
  fix: "Something broke",
  unsure: "Couldn't check",
};
const NAME = {
  a: { setup: "One at a time", connections: "One list" },
  b: { setup: "Two checklists", connections: "Open one" },
  c: { setup: "The picture", connections: "The picture" },
} as const;

export default function Choices() {
  return (
    <main className={s.choices}>
      <h1>Tutor setup and connections</h1>
      {(["a", "b", "c"] as const).map((d) => (
        <section key={d}>
          <h2>
            Design {d.toUpperCase()}: {NAME[d].setup.toLowerCase()},{" "}
            {NAME[d].connections.toLowerCase()}
          </h2>
          {(["setup", "connections"] as const).map((part) => (
            <p key={part}>
              <b>{part === "setup" ? "Setup" : "Connections"}</b>
              {Object.entries(part === "setup" ? SETUP : LINKS).map(([at, name]) => (
                <span key={at}>
                  {(["day", "night"] as const).map((mode) => (
                    <Link
                      key={mode}
                      href={`/dev/tutor-setup?design=${d}&part=${part}&${part === "setup" ? "at" : "state"}=${at}&page=account${mode === "day" ? "&night=0" : "&night=1"}`}
                    >
                      {name}, {mode}
                    </Link>
                  ))}
                </span>
              ))}
            </p>
          ))}
        </section>
      ))}
    </main>
  );
}
