// The panel of what he looks in at or talks with: the marketplace's (S109), the library's (S110) or an advisor's (S314).
import { peopleWords } from "../data/words/people";
import { LibraryPanel } from "../hud/LibraryPanel";
import { MarketPanel } from "../hud/MarketPanel";
import { TalkPanel } from "../hud/TalkPanel";
import { FIRST_LINE, nextLine } from "./talkLogic";
import type { useBuildings } from "./useBuildings";
import type { Inside } from "./useNear";

export function BuildingPanel({ building, panels, phone, onClose }: { building: Inside; panels: ReturnType<typeof useBuildings>["panels"]; phone: boolean; onClose: () => void }) {
  if (building === "market") return <MarketPanel {...panels.market} phone={phone} onClose={onClose} />;
  if (building === "library") return <LibraryPanel phone={phone} companies={panels.library.companies} onReread={panels.library.reread} onClose={onClose} />;
  if (building === "bell") return null; // its panel is S111-T4
  return <TalkPanel key={building} name={peopleWords.names[building]} lines={peopleWords.lines[building]} first={FIRST_LINE} next={nextLine} onClose={onClose} />;
}
