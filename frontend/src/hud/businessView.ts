// What the business button and its panel are handed (S323-AC6). Types only: world/businessLogic.ts writes the words.
import type { BusinessName } from "../api/businesses";

export interface BusinessButtonView {
  /** The business, "Business unknown", or "Business not read". */
  readonly label: string;
  readonly spoken: string;
  readonly press: () => void;
}

export interface BusinessPanelView {
  readonly title: string;
  /** The business shown now; null when unknown or not read. */
  readonly current: string | null;
  /** "your pick" or "Yahoo Finance" with the day, or why there is neither. */
  readonly source: string | null;
  /** What the press that takes a pick back says; null with no pick. */
  readonly takeBack: string | null;
  readonly sending: boolean;
  /** "Not saved. Try again." after a failed save. */
  readonly problem: string | null;
  /** A business to store as his pick, or null for the looked-up one. */
  readonly pick: (name: BusinessName | null) => void;
  readonly close: () => void;
}
