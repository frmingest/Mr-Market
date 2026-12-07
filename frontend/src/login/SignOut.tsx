import { logout } from "../api/auth";
import { loginWords } from "../data/words/login";

/** Sign-out for the world shell (S901-AC6): end the server session, then the server shows the login screen. */
export function SignOut() {
  return (
    <button
      type="button"
      className="login-out"
      onClick={async () => {
        await logout();
        window.location.replace("/");
      }}
    >
      {loginWords.signOut}
    </button>
  );
}
