import { useReducer, useRef } from "react";
import { login } from "../api/auth";
import { loginWords } from "../data/words/login";
import { initialLogin, loginMessage, loginStep, type LoginState } from "./loginFlow";

/** What the screen draws for one state. Pure: the tests render it to markup. */
export function LoginView({ state, onSubmit }: { state: LoginState; onSubmit?: (passphrase: string) => void }) {
  const message = loginMessage(state, loginWords);
  const busy = state.phase === "submitting";
  return (
    <main className="login">
      <h1>{loginWords.title}</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const field = e.currentTarget.elements.namedItem("passphrase") as HTMLInputElement;
          onSubmit?.(field.value);
        }}
      >
        <input type="text" name="username" autoComplete="username" value="" readOnly hidden tabIndex={-1} aria-hidden="true" />
        <label htmlFor="passphrase">{loginWords.label}</label>
        <input id="passphrase" name="passphrase" type="password" autoComplete="current-password" autoFocus />
        <button type="submit" aria-disabled={busy}>
          {busy ? loginWords.working : loginWords.submit}
        </button>
        <p role="alert">{message}</p>
      </form>
    </main>
  );
}

export function LoginPage() {
  const [state, dispatch] = useReducer(loginStep, initialLogin);
  const inFlight = useRef(false);
  const submit = async (passphrase: string) => {
    if (inFlight.current) return; // a double tap sends one request (S901-AC1)
    inFlight.current = true;
    dispatch({ type: "submit" });
    const result = await login(passphrase);
    inFlight.current = false;
    if (result.kind === "ok") {
      dispatch({ type: "ok" });
      window.location.replace("/"); // the server now sees the cookie and serves the world
    } else if (result.kind === "locked") dispatch({ type: "locked", seconds: result.seconds });
    else dispatch({ type: "wrong" });
  };
  return <LoginView state={state} onSubmit={submit} />;
}
