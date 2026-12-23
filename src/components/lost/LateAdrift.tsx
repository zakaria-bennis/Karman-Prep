"use client";

// The missing-page and error screen (Adrift.tsx) for the files every route loads (app/not-found.tsx,
// app/error.tsx, app/global-error.tsx): the words are there at once, and the stars, the fox and the site's
// typefaces arrive through import() only when the screen really shows. If they can't (no connection), it
// stays a plain night with the same words.
import { useEffect, useState } from "react";
import Adrift, { type AdriftWords } from "./Adrift";

type Late = typeof import("./late");

export default function LateAdrift(words: AdriftWords) {
  const [late, setLate] = useState<Late | null>(null);
  useEffect(() => {
    let here = true;
    import("./late").then(
      (m) => here && setLate(m),
      () => {}
    );
    return () => {
      here = false;
    };
  }, []);
  return (
    <Adrift
      {...words}
      className={late?.fonts}
      still={late?.prefersStill()}
      sky={late && <late.Sky />}
      fox={late && <late.SpaceFox />}
    />
  );
}

/** Back to the page they were on, when there is one; the link's own address (home) otherwise. */
export function BackLink({ children }: { children: React.ReactNode }) {
  return (
    <a
      href="/"
      className="sp-go"
      onClick={(e) => {
        if (window.history.length < 2) return;
        e.preventDefault();
        window.history.back();
      }}
    >
      {children}
    </a>
  );
}
