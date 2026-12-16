// Prints one line as each test starts, with the seconds since the run began. The list reporter writes
// a test's line only once it ends, so a run that GitHub stopped at its time limit (e2e.yml) left no
// word of the test it was stuck in (PR 603, 2026-12-09). With this beside it, the last "started" line
// names that test. CI only (playwright.config.ts).
import type { Reporter, TestCase } from "@playwright/test/reporter";

export default class Started implements Reporter {
  private readonly t0 = Date.now();

  onTestBegin(test: TestCase) {
    const s = Math.round((Date.now() - this.t0) / 1000);
    console.log(`▶ started at ${s} s: ${test.titlePath().filter(Boolean).join(" › ")}`);
  }

  printsToStdio() {
    return true;
  }
}
