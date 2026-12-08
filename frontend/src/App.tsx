// The page shell. The server sends login.html when there is no session, so nothing here asks who you are (S301 plan
// decision 5). `/` is the world, loaded on its own so the Plain page pulls in no 3D; `/plain` is the Plain page.
import { lazy, Suspense } from "react";
import { routeFor } from "./app/route";
import { PlainPage } from "./plain/PlainPage";

const WorldPage = lazy(() => import("./world/WorldPage"));

export function App() {
  if (routeFor(window.location.pathname) === "plain") return <PlainPage />;
  return (
    <Suspense fallback={null}>
      <WorldPage />
    </Suspense>
  );
}
