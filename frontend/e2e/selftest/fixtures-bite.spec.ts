import { spawnSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "../support/fixtures";

/**
 * S601-AC5 and S601-AC8: the browser fixtures bite. The inner tests (inner/fixtures.inner.ts) fail on purpose under
 * inner.config.ts, on a desktop and a 390 x 844 touch screen. This outer spec starts that run once, checks the exit
 * code and the failure each inner test left, and stays green. No `test.fail()`: it would also pass when a fixture
 * stopped biting for the wrong reason.
 */

type Result = { status: string; errors?: { message?: string }[]; error?: { message?: string } };
type Spec = { title: string; tests: { projectName: string; results: Result[] }[] };
type Suite = { specs?: Spec[]; suites?: Suite[] };

const FRONTEND = fileURLToPath(new URL("../../", import.meta.url));
const REPORT = fileURLToPath(new URL("../../test-results/inner/report.json", import.meta.url));
// ANSI colour codes are stripped so the checks read the plain words.
const plain = (text: string) => text.replace(new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g"), "");

function collect(suites: Suite[] | undefined, out: { title: string; project: string; status: string; text: string }[] = []) {
  for (const suite of suites ?? []) {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests) {
        const r = t.results[t.results.length - 1];
        const text = plain([...(r?.errors ?? []).map((e) => e.message ?? ""), r?.error?.message ?? ""].join("\n"));
        out.push({ title: spec.title, project: t.projectName, status: r?.status ?? "none", text });
      }
    }
    collect(suite.suites, out);
  }
  return out;
}

test.describe.configure({ mode: "serial" });

let exitCode: number | null = null;
let rows: ReturnType<typeof collect> = [];

test.beforeAll(() => {
  rmSync(REPORT, { force: true });
  const run = spawnSync("npx", ["playwright", "test", "-c", "e2e/selftest/inner.config.ts"], {
    cwd: FRONTEND,
    encoding: "utf8",
    env: { ...process.env, PW_TEST_HTML_REPORT_OPEN: "never" },
    timeout: 80_000,
    shell: process.platform === "win32",
  });
  exitCode = run.status;
  try {
    rows = collect((JSON.parse(readFileSync(REPORT, "utf8")) as { suites: Suite[] }).suites);
  } catch {
    rows = [];
  }
});

const PROJECTS = ["desktop", "phone"];

function row(title: string, project: string) {
  const found = rows.find((r) => r.title === title && r.project === project);
  expect(found, `the inner run has "${title}" on ${project}`).toBeDefined();
  return found!;
}

test("S601-AC8: the inner run fails, so its exit code is not 0", () => {
  expect(exitCode, "exit code of the inner run").toBe(1);
  expect(rows.length, "the inner run reported its tests").toBeGreaterThanOrEqual(14);
});

for (const project of PROJECTS) {
  test(`S601-AC8: three taps against two fail, each listed (${project})`, () => {
    const r = row("bites: three taps against a limit of two", project);
    expect(r.status).toBe("failed");
    expect(r.text).toContain("cold-load took 3 taps");
    for (const step of ["first", "second", "third"]) expect(r.text).toContain(step);
  });

  test(`S601-AC8: uncaught page error fails (${project})`, () => {
    const r = row("bites: an uncaught page error", project);
    expect(r.status).toBe("failed");
    expect(r.text).toContain("uncaught: selftest-uncaught");
  });

  test(`S601-AC8: unlisted console error fails (${project})`, () => {
    const r = row("bites: an unlisted console error", project);
    expect(r.status).toBe("failed");
    expect(r.text).toContain("console.error: selftest-unlisted-console-error");
  });

  test(`S601-AC8: demo-stack 5xx fails (${project})`, () => {
    const r = row("bites: a demo-stack server error", project);
    expect(r.status).toBe("failed");
    expect(r.text).toContain("500 GET http://127.0.0.1:8000/api/world");
  });

  test(`S601-AC5: a 91-second timeout with no slow tag fails naming the tag (${project})`, () => {
    const r = row("bites: a 91-second timeout with no slow tag", project);
    expect(r.status).toBe("failed");
    expect(r.text).toContain("without the @slow tag");
  });

  test(`S601-AC8: the controls stay green, so the fixtures do not fail everything (${project})`, () => {
    for (const title of [
      "control: two taps against a limit of two",
      "control: a 90-second timeout with no slow tag",
      "control: a 91-second timeout with the slow tag",
    ]) {
      const r = row(title, project);
      expect(r.status, `${title}: ${r.text}`).toBe("passed");
    }
  });
}
