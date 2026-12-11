import type { FullConfig, FullResult, Reporter, Suite } from "@playwright/test/reporter";

/**
 * S601-AC12 (plan decision 8): the nightly slow step fails when it holds no @slow test. The step runs with
 * `--pass-with-no-tests`, so Playwright's own "No tests found" never stands in for this message: the reason is named.
 * Used as an extra reporter on that step only; its own test is the inner run in e2e/selftest/nightly/.
 */
export const NO_SLOW = "No @slow journeys: the nightly slow step needs at least one";

export default class SlowGate implements Reporter {
  private slow = 0;

  onBegin(_config: FullConfig, suite: Suite): void {
    this.slow = suite.allTests().filter((t) => t.tags.includes("@slow")).length;
  }

  async onEnd(): Promise<{ status: FullResult["status"] } | undefined> {
    if (this.slow > 0) return undefined;
    console.error(NO_SLOW);
    return { status: "failed" };
  }

  printsToStdio(): boolean {
    return false;
  }
}
