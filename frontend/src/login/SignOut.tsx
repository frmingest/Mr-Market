import { logout } from "../api/auth";
import { loginWords } from "../data/words/login";

/** End the server session, and only then go to "/", where the server shows the login screen (S901-AC6). */
export async function signOut(logoutFn: () => Promise<void>, go: (path: string) => void): Promise<void> {
  await logoutFn();
  go("/");
}

/** Sign-out for the world shell (S901-AC6). */
export function SignOut() {
  return (
    <button type="button" className="login-out" onClick={() => void signOut(logout, (p) => window.location.replace(p))}>
      {loginWords.signOut}
    </button>
  );
}
