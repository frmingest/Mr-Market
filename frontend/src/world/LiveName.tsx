// A polite live region that says the place's name once (S301-AC7; player-experience rule 27). It stays mounted when the
// view switches, so the name is not said again.
import { useEffect, useRef, useState } from "react";
import { newAnnouncer, type Announcer } from "./accessLogic";

export function LiveName({ name }: { name: string }) {
  const announcer = useRef<Announcer | null>(null);
  if (!announcer.current) announcer.current = newAnnouncer();
  const [text, setText] = useState("");
  useEffect(() => {
    const t = announcer.current!.say(name);
    if (t !== null) setText(t);
  }, [name]);
  return (
    <div className="sr-only" role="status" aria-live="polite" data-testid="live-region">
      {text}
    </div>
  );
}
