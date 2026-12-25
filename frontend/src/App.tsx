// The page shell. The server sends login.html when there is no session, so nothing here asks who you are (S301 plan
// decision 5). `/` is the world, loaded on its own so the Plain page pulls in no 3D; `/plain` is the Plain page.
import { lazy, Suspense } from "react";
import { routeFor } from "./app/route";
import { SoundButton } from "./hud/SoundButton";
import { PlainPage } from "./plain/PlainPage";

const WorldPage = lazy(() => import("./world/WorldPage"));

export function App() {
  const plain = routeFor(window.location.pathname) === "plain";
  // The sound button stands beside the page, so one button serves the yard, a land and the Plain view (S315-AC2).
  return (
    <>
      {plain ? (
        <PlainPage />
      ) : (
        <Suspense fallback={null}>
          <WorldPage />
        </Suspense>
      )}
      <SoundButton />
    </>
  );
}
