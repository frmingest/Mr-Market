// The panel of what he looks in at, talks with or rings: the marketplace's (S109), the library's (S110), an advisor's
// (S314) or the storm bell's (S111).
import { peopleWords } from "../data/words/people";
import { LibraryPanel } from "../hud/LibraryPanel";
import { MarketPanel } from "../hud/MarketPanel";
import { StormPanel } from "../hud/StormPanel";
import { TalkPanel } from "../hud/TalkPanel";
import { FIRST_LINE, nextLine } from "./talkLogic";
import type { useBuildings } from "./useBuildings";
import type { Inside } from "./useNear";
import type { useStorm } from "./useStorm";

export function BuildingPanel({
  building,
  panels,
  storm,
  phone,
  onClose,
}: {
  building: Inside;
  panels: ReturnType<typeof useBuildings>["panels"];
  storm: ReturnType<typeof useStorm>;
  phone: boolean;
  onClose: () => void;
}) {
  if (building === "market") return <MarketPanel {...panels.market} phone={phone} onClose={onClose} />;
  if (building === "library") return <LibraryPanel phone={phone} companies={panels.library.companies} onReread={panels.library.reread} onClose={onClose} />;
  if (building === "bell") return <StormPanel view={storm.view} onFall={storm.choose} onClose={onClose} />;
  return <TalkPanel key={building} name={peopleWords.names[building]} lines={peopleWords.lines[building]} first={FIRST_LINE} next={nextLine} onClose={onClose} />;
}
