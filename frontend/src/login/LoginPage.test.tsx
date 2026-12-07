import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { loginWords } from "../data/words/login";
import { LoginView } from "./LoginPage";
import { SignOut, signOut } from "./SignOut";

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");

describe("login screen", () => {
  const idle = renderToStaticMarkup(<LoginView state={{ phase: "idle" }} />);
  it("S901-AC1: a labelled password field a password manager can fill, with a hidden username", () => {
    expect(idle).toContain('<label for="passphrase">Passphrase</label>');
    expect(idle).toContain('id="passphrase"');
    expect(idle).toContain('type="password"');
    expect(idle).toMatch(/autocomplete="current-password"/i); // React 18 server markup spells it autoComplete; the browser reads it the same
    expect(idle).toMatch(/<input[^>]*name="username"[^>]*hidden/);
  });
  it("S901-AC1: the error shows in role=alert with the one line, and idle has an empty alert", () => {
    expect(idle).toMatch(/<p role="alert"><\/p>/);
    const err = renderToStaticMarkup(<LoginView state={{ phase: "error" }} />);
    expect(err).toContain('<p role="alert">That did not work</p>');
  });
  it("S901-AC5: a lockout shows about N minutes in role=alert", () => {
    const html = renderToStaticMarkup(<LoginView state={{ phase: "locked", minutes: 4 }} />);
    expect(html).toContain('<p role="alert">Too many tries. Wait about 4 minutes.</p>');
  });
  it("S901-AC1: while a submit is out the button says so and is marked disabled", () => {
    const html = renderToStaticMarkup(<LoginView state={{ phase: "submitting" }} />);
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain(loginWords.working);
  });
  it("S901-AC3: no style attribute and no inline style in the login page or its markup (CSP)", () => {
    const page = read("../../login.html");
    for (const text of [page, idle, renderToStaticMarkup(<SignOut />)]) {
      expect(text).not.toMatch(/\sstyle\s*=/i);
      expect(text).not.toMatch(/<style/i);
    }
    expect(page).toContain("/src/login/main.tsx");
  });
  it("S901-AC6: the world shell has a Sign out button", () => {
    expect(renderToStaticMarkup(<SignOut />)).toContain(">Sign out</button>");
  });
  it("S901-AC6: main.tsx imports and renders SignOut", () => {
    const main = read("../main.tsx");
    expect(main).toMatch(/import \{ SignOut \} from "\.\/login\/SignOut"/);
    expect(main).toContain("<SignOut />");
  });
  it("S901-AC6: Sign out calls logout first and only then goes to /", async () => {
    const order: string[] = [];
    let finish: () => void = () => {};
    const logoutFn = () => new Promise<void>((r) => { order.push("logout"); finish = r; });
    const done = signOut(logoutFn, (p) => order.push(`go ${p}`));
    await Promise.resolve();
    expect(order).toEqual(["logout"]); // not redirected while logout is pending
    finish();
    await done;
    expect(order).toEqual(["logout", "go /"]);
  });
  it("S901-AC1: the css uses no hex colour", () => {
    expect(read("./login.css")).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
