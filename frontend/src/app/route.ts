// Which page the shell draws (S301 plan decision 5). Pure. No login routing here: the server sends login.html
// when there is no session, so the client only picks between the world and the Plain page.

export type Route = "world" | "plain";

/** `/` is the world, `/plain` the Plain page; any other path, or no path, draws the world. */
export function routeFor(pathname: string | null | undefined): Route {
  if (typeof pathname !== "string") return "world";
  return pathname === "/plain" || pathname === "/plain/" ? "plain" : "world";
}
