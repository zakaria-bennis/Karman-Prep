// Lazy quiz entry: the loader imports this module and
// mounts calculator inside CalculatorWindow. AR-35 limits it to the public API, focusBoundary()
// and the internal channels of (reflow, engine, lastFocusedRow). The math uses the system Times
// stack (--kc-font-math), so no font stylesheet is imported (AR-39, AR-40).

import { reportCalculatorError } from "@/components/calculator/report-error";
import type { TransferResult, TransferTrigger } from "@/lib/calculator-transfer/payload";
import type { CalculatorState } from "@/lib/calculator/core/api/types";
import type { ThemeChoice } from "@/lib/calculator/theme/choice";
import { KarmanCalculator, lastFocusedRow } from "../KarmanCalculator";
import type { ThemeHint } from "../theme-hint";
import { noteTyped } from "@/lib/quiz/calculator-trail";
import { nearestSkin } from "./nearest-skin";
import { KEPT_LIMIT, keptShelf, savedIdOf, savedShelf } from "./calculator-memory";
import { preferencesOf, type CalculatorPreferences } from "../calculator-window-store";
import { CALCULATOR_BUILD } from "../styles/generated";
import { applyTransfer as applyTransferPayload } from "../transfer/apply";
import { exposeEngineForTests } from "../ui/hooks/dev-hooks";

export type OpenTrigger = "mouse" | "keyboard" | "touch";

export interface QuizMountOptions {
  element: HTMLElement; // shadow host inside CalculatorWindow
  frame: HTMLElement; // CalculatorWindow frame; receives DOM focus on a touch open (OI-7)
  chromeSlot: HTMLElement;
  reducedMotion: boolean; // useShellMotion().reduced (AN-13)
  announceReset: boolean; // OI-3: true only when the window stayed open across the question change
  // The student's settings from the previous question's calculator (owner decision, 2026-10-21);
  // absent or null on the page's first calculator, which keeps the defaults.
  preferences?: CalculatorPreferences | null;
  /** The angle a blank calculator opens in while nothing is carried: the student's choice in Settings. */
  startAngle?: CalculatorPreferences["angleMode"];
  onPreferences?(preferences: CalculatorPreferences): void; // after each settings change and on destroy
  // The theme until the student picks one in Settings: absent in the quiz ("auto", the site
  // theme); "classic" on the /calculator page.
  defaultTheme?: ThemeChoice;
  // The quiz's colours (theme-hint.ts): with no defaultTheme, the default becomes the skin closest
  // to them (founder, 2026-11-08). A theme the student picked in Settings still wins, for the exam.
  themeHint?: ThemeHint | null;
  // True on the /calculator page: side by side, as desmos.com/calculator, with no layout setting.
  fixedSideBySide?: boolean;
  // Founder, 2026-12-01: every question keeps its own calculator. The loader's live props:
  // `memory` is the question's key (makeQuestionKey) and `saved` says the question is bookmarked.
  // Read at mount, the calculator kept for the key comes back, or else, on a bookmarked question,
  // the one saved with the bookmark; read again on destroy and when the page is hidden, this one
  // is kept (calculator-memory.ts). With no `memory`, every calculator starts clean (AR-58).
  live?: { readonly current: { readonly memory?: string | false; readonly saved?: boolean } };
}

export { KEPT_LIMIT };

/** The calculator kept for `key` in this tab, if any (tests and the host). */
export function keptCalculator(key: string): CalculatorState | undefined {
  return keptShelf.get(key) as CalculatorState | undefined;
}

/** True when nothing was typed: no math in any row and no table, so there is nothing to keep. */
export function isUntouched(state: CalculatorState): boolean {
  return state.expressions.every(
    (row) => (row.type ?? "expression") === "expression" && !row.latex && !row.inference
  );
}

function keepCalculator(key: string, saved: boolean, state: CalculatorState): void {
  const questionId = savedIdOf(key);
  savedShelf.refresh(); // the Mistake Log may have dropped a bookmark's calculator meanwhile
  if (isUntouched(state)) {
    // a calculator cleared by hand is a clean one on the next visit too
    keptShelf.delete(key);
    if (saved) savedShelf.delete(questionId);
    return;
  }
  keptShelf.set(key, state);
  if (saved) savedShelf.set(questionId, state);
  else savedShelf.delete(questionId); // the bookmark was taken off
}

/** A pause this long and what is typed is a line of work, kept even if it is deleted. */
const TYPED_MS = 600;

export interface QuizCalculatorHandle {
  readonly calculator: KarmanCalculator;
  focusOnOpen(trigger: OpenTrigger): void;
  focusBoundary(edge: "first" | "last"): void;
  setReducedMotion(value: boolean): void;
  reflow(): void; // AR-41, called by the loader when fonts load
  destroy(): void;
  applyTransfer(payload: unknown, trigger: TransferTrigger): TransferResult;
}

export function mountQuizCalculator(options: QuizMountOptions): QuizCalculatorHandle {
  // An attempt the server has not named yet ("pending") shares its key with the next one: no memory.
  const memoryKey = () => {
    const key = options.live?.current.memory;
    return key && !key.startsWith("pending:") ? key : undefined;
  };
  const memory = memoryKey();
  savedShelf.refresh();
  const back = (
    memory
      ? (keptShelf.get(memory) ??
        (options.live?.current.saved ? savedShelf.get(savedIdOf(memory)) : undefined))
      : undefined
  ) as CalculatorState | undefined;
  const calculator = new KarmanCalculator(
    options.element,
    {
      reducedMotion: options.reducedMotion,
      onError: (error) => reportCalculatorError(error, CALCULATOR_BUILD),
    },
    {
      chromeSlot: options.chromeSlot,
      // a kept calculator coming back is not a cleared one (OI-3)
      announceResetOnMount: options.announceReset && back === undefined,
      defaultTheme:
        options.defaultTheme ?? (options.themeHint ? nearestSkin(options.themeHint) : undefined),
      fixedSideBySide: options.fixedSideBySide,
    }
  );
  // A question's kept calculator comes back as it was left; a first visit starts blank
  // (AR-58). The carried settings are applied after it, before the first frame, so the
  // student's latest angle mode and the rest win over the ones kept with the question.
  // A kept state that no longer loads opens blank; that blank is not "cleared by hand", so it
  // must not delete the kept work on leaving.
  let restoreFailed = false;
  if (back !== undefined) {
    try {
      calculator.setState(back);
    } catch (error) {
      restoreFailed = true;
      reportCalculatorError(error, CALCULATOR_BUILD); // a state that no longer loads starts clean
    }
  }
  if (options.preferences) {
    try {
      // a kept calculator keeps its own axis labels and steps: they describe its graph
      const kept = back?.settings;
      calculator.updateSettings(
        kept
          ? {
              ...options.preferences,
              xAxis: { ...kept.xAxis, show: options.preferences.xAxis.show },
              yAxis: { ...kept.yAxis, show: options.preferences.yAxis.show },
            }
          : options.preferences
      );
    } catch (error) {
      reportCalculatorError(error, CALCULATOR_BUILD); // a malformed carry keeps the defaults
    }
  }
  if (!options.preferences && back === undefined && options.startAngle)
    calculator.updateSettings({ angleMode: options.startAngle });
  const report = () => options.onPreferences?.(preferencesOf(calculator.settings));
  const unobserve = calculator.observe("settings", report);
  const unexpose = exposeEngineForTests(calculator.engine);
  let destroyed = false;
  // Kept on leaving the question and whenever the page is hidden (a reload, a closed tab), since
  // a reload never runs destroy.
  const keep = () => {
    const key = memoryKey();
    if (!key) return;
    try {
      const state = calculator.getState();
      if (restoreFailed && isUntouched(state)) return; // keep the old work rather than wipe it
      keepCalculator(key, options.live?.current.saved === true, state);
    } catch (error) {
      reportCalculatorError(error, CALCULATOR_BUILD);
    }
  };
  window.addEventListener("pagehide", keep);
  let typing: ReturnType<typeof setTimeout> | undefined;
  const noteRows = () => {
    clearTimeout(typing);
    typing = undefined;
    const key = memoryKey();
    if (!key) return;
    noteTyped(
      key,
      calculator.getExpressions().flatMap((row) => {
        const latex = "latex" in row && typeof row.latex === "string" ? row.latex : "";
        return [{ id: row.id, latex }];
      })
    );
  };
  const unwatch = calculator.observeEvent("change", () => {
    clearTimeout(typing);
    typing = setTimeout(noteRows, TYPED_MS);
  });

  return {
    calculator,
    // KB-4: the last focused row, else row 1. A touch or pen open only activates that row and
    // focuses the frame, so neither the keypad nor the system keyboard opens (OI-7, K-2).
    focusOnOpen(trigger) {
      const id = lastFocusedRow(calculator) ?? calculator.getExpressions()[0].id;
      if (trigger === "touch") {
        calculator.activateExpression(id);
        options.frame.focus({ preventScroll: true });
        return;
      }
      calculator.focusExpression(id);
    },
    // AR-28: Tab past the window's end wraps to its title bar while the bar shows; the quiz hides it
    // docked and full screen (founder, 2026-11-17), so then to the calculator's first element.
    focusBoundary(edge) {
      const bar = [
        ...options.frame.querySelectorAll<HTMLElement>(
          '[data-calculator-titlebar] :is(button:not([disabled]), [tabindex="0"])'
        ),
      ].find((el) => el.getClientRects().length > 0);
      if (edge === "first" && bar) bar.focus();
      else calculator.focusBoundary(edge);
    },
    setReducedMotion(value) {
      calculator.updateSettings({ reducedMotion: value });
    },
    reflow() {
      calculator.reflow();
    },
    // TR-71: the bridge's payload goes through the lazy apply step with this calculator as target.
    applyTransfer: (payload, trigger) => applyTransferPayload(calculator, payload, trigger),
    // AR-60: idempotent; clears the test global before tearing the calculator down.
    destroy() {
      if (destroyed) return;
      destroyed = true;
      // The settings observer runs once a frame, so a change in the frame of a question change is
      // reported here, before the next question's calculator reads it.
      try {
        report();
      } catch (error) {
        reportCalculatorError(error, CALCULATOR_BUILD);
      }
      window.removeEventListener("pagehide", keep);
      keep();
      if (typing) noteRows();
      unwatch();
      unobserve();
      unexpose();
      calculator.destroy();
    },
  };
}
