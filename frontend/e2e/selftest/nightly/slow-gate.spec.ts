import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { NO_SLOW } from "../../support/slowGate";
import { expect, test } from "../../support/fixtures";

/**
 * S601-AC12: the slow-step gate bites. Two inner runs of inner/plain.inner.ts under inner.config.ts, with the nightly
 * slow step's flags: one selects no @slow test and must fail naming the cause; one selects the @slow test and must pass,
 * so the gate is not simply always red. No `test.fail()`: the exit code and the message are read directly.
 */

const FRONTEND = fileURLToPath(new URL("../../../", import.meta.url));
const plain = (text: string) => text.replace(new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g"), "");

function inner(grep: string) {
  const run = spawnSync(
    "npx",
    ["playwright", "test", "-c", "e2e/selftest/nightly/inner.config.ts", "--pass-with-no-tests", "--grep", grep],
    { cwd: FRONTEND, encoding: "utf8", env: { ...process.env, CI: "" }, timeout: 60_000, shell: process.platform === "win32" },
  );
  return { code: run.status, out: plain(`${run.stdout}\n${run.stderr}`) };
}

test("S601-AC12: no @slow test fails the slow step, naming it", () => {
  const run = inner("@no-such-tag");
  expect(run.code, "exit code of the inner run with no @slow test").toBe(1);
  expect(run.out).toContain(NO_SLOW);
  expect(run.out).not.toContain("No tests found");
});

test("S601-AC12: one @slow test lets the slow step pass", () => {
  const run = inner("@slow");
  expect(run.code, "exit code of the inner run with one @slow test").toBe(0);
  expect(run.out).not.toContain(NO_SLOW);
});
