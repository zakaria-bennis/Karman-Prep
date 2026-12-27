"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useLevelCheckAhead } from "@/components/level-check/ahead";
import { track } from "@/lib/analytics/client";
import { examPath, PLACEMENT_FORM } from "@/lib/exams/placement";
import { FREE_TEST } from "@/lib/marketing/free-test-copy";
import { Guide } from "../_steps/Guide";

const W = FREE_TEST.choice;
type Choice = "full" | "short";
/** Two scenes built and lit in 3D for these cards (scripts/site/test-cards). */
const PICTURE = {
  full: "/site/free-test/desk.webp",
  short: "/site/free-test/stopwatch.webp",
} as const;

export function FirstTest() {
  const router = useRouter();
  const [picked, setPicked] = useState<Choice | null>(null);
  // made only when it is chosen: most students here came for the full test
  const level = useLevelCheckAhead(false);
  useEffect(() => {
    track("signup");
    track("form_step", { form: "free_test", step: "first-test", kind: "view" });
    router.prefetch(examPath(PLACEMENT_FORM));
  }, [router]);
  const pick = (choice: Choice) => {
    if (picked) return;
    setPicked(choice);
    track("form_step", { form: "free_test", step: "first-test", kind: "choice", value: choice });
    if (choice === "short") void level.go();
    else router.push(examPath(PLACEMENT_FORM));
  };
  return (
    <div className="ob">
      <div className="ob-in">
        <Guide say={W.say} big>
          <div className="ob-roles ob-tests">
            {(["full", "short"] as const).map((choice) => (
              <button
                type="button"
                key={choice}
                aria-busy={picked === choice || undefined}
                onClick={() => pick(choice)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={PICTURE[choice]} alt="" width={1080} height={675} />
                <span className="ob-test">
                  <b>{W[choice][0]}</b>
                  <strong>{picked === choice ? W.busy : W[choice][1]}</strong>
                  <span>{W[choice][2]}</span>
                </span>
              </button>
            ))}
          </div>
        </Guide>
      </div>
    </div>
  );
}
