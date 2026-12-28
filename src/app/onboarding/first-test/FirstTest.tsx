"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useLevelCheckAhead } from "@/components/level-check/ahead";
import { track } from "@/lib/analytics/client";
import { examPath, PLACEMENT_FORM } from "@/lib/exams/placement";
import { FREE_TEST } from "@/lib/marketing/free-test-copy";
import {
  FIRST_TEST,
  isTest,
  TEST_PICTURE,
  TESTS,
  type Test,
} from "@/components/site/free-test/paths";
import { Guide } from "../_steps/Guide";
import { StepFrame } from "../_steps/StepFrame";

const W = FREE_TEST.choice;

export function FirstTest() {
  const router = useRouter();
  const asked = useSearchParams().get("test");
  /** Chosen already, on the free test page: it opens by itself. */
  const [chosen, setChosen] = useState<Test | null>(isTest(asked) ? asked : null);
  const [picked, setPicked] = useState<Test | null>(null);
  // made only when it is chosen: most students here came for the full test
  const level = useLevelCheckAhead(false);
  const pick = (test: Test) => {
    if (picked) return;
    setPicked(test);
    track("form_step", { form: "free_test", step: "first-test", kind: "choice", value: test });
    if (test === "short") void level.go();
    else router.push(examPath(PLACEMENT_FORM));
  };
  const opened = useRef(false);
  useEffect(() => {
    // Back from the test can bring this page back as it was left, on "Opening your practice test". The
    // address no longer names a test by then, so it asks which one.
    if (chosen && !isTest(new URLSearchParams(window.location.search).get("test"))) {
      setChosen(null);
      setPicked(null);
      return;
    }
    if (opened.current) return;
    opened.current = true;
    track("signup");
    track("form_step", { form: "free_test", step: "first-test", kind: "view" });
    router.prefetch(examPath(PLACEMENT_FORM));
    if (!chosen) return;
    // Back from the test lands on the choice here, and never opens the test again. The entry keeps its own
    // state: with null, the router saved the test's page under this address, and Back showed that instead.
    window.history.replaceState(window.history.state, "", FIRST_TEST);
    pick(chosen);
    // on arrival only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // a page brought back whole by the browser's Back asks which one
  useEffect(() => {
    const back = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setChosen(null);
      setPicked(null);
    };
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);
  if (chosen)
    return (
      <StepFrame role="status">
        <Guide say={W.opening[chosen]} big />
      </StepFrame>
    );
  return (
    <StepFrame>
      <Guide say={W.say} big>
        <div className="ob-roles ob-tests">
          {TESTS.map((choice) => (
            <button
              type="button"
              key={choice}
              aria-busy={picked === choice || undefined}
              onClick={() => pick(choice)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={TEST_PICTURE[choice]} alt="" width={1080} height={675} />
              <span className="ob-test">
                <b>{W[choice][0]}</b>
                <strong>{picked === choice ? W.busy : W[choice][1]}</strong>
                <span>{W[choice][2]}</span>
              </span>
            </button>
          ))}
        </div>
      </Guide>
    </StepFrame>
  );
}
