// The panel of the building he looks in at: the marketplace's (S109) or the library's (S110).
import { LibraryPanel } from "../hud/LibraryPanel";
import { MarketPanel } from "../hud/MarketPanel";
import type { useBuildings } from "./useBuildings";
import type { Building } from "./useNear";

export function BuildingPanel({ building, panels, phone, onClose }: { building: Building; panels: ReturnType<typeof useBuildings>["panels"]; phone: boolean; onClose: () => void }) {
  if (building === "market") return <MarketPanel {...panels.market} phone={phone} onClose={onClose} />;
  return <LibraryPanel phone={phone} companies={panels.library.companies} onReread={panels.library.reread} onClose={onClose} />;
}
