// A polite live region that says the place's name once on each arrival (S301-AC14, S103-AC15; player-experience rule 27).
// It stays mounted when the view switches, so the name is not said again.
import { useEffect, useRef, useState } from "react";
import { newPlaceAnnouncer } from "./accessLogic";

export function LiveName({ name, place = "" }: { name: string; place?: string }) {
  const announcer = useRef<ReturnType<typeof newPlaceAnnouncer> | null>(null);
  if (!announcer.current) announcer.current = newPlaceAnnouncer();
  const [text, setText] = useState("");
  useEffect(() => {
    const t = announcer.current!.say(place, name);
    if (t !== null) setText(t);
  }, [place, name]);
  return (
    <div className="sr-only" role="status" aria-live="polite" data-testid="live-region">
      {text}
    </div>
  );
}
