// The yard's HUD over the canvas (S103 plan decision 17). It only draws: the hooks and the state stay in
// WorldPage, which passes them down. A fragment, so the elements sit in <main> in this order.
import { useEffect, type ComponentProps, type ReactNode } from "react";
import { CartSlate } from "../hud/CartSlate";
import { FourDaysPanel } from "../hud/FourDaysPanel";
import { KnockPlate } from "../hud/KnockPlate";
import { TouchStick } from "../hud/TouchStick";
import { TowerCard } from "../hud/TowerCard";
import { WhatChangedCard } from "../hud/WhatChangedCard";
import { shared } from "./hookBridge";
import { TowerReason } from "./TowerReason";
import type { useWhatChanged } from "./useWhatChanged";

type TowerReasonProps = ComponentProps<typeof TowerReason>;
type TowerCardProps = ComponentProps<typeof TowerCard>;

interface YardHudProps {
  /** On a company's land the yard's watchers, slate and day's card are not mounted (S103 plan decision 17). */
  onLand: boolean;
  /** A move is under way: no plate, card or stick. */
  busy: boolean;
  /** A land's own plates and cards (S103). */
  spots: ReactNode;
  /** One of those cards is open: the phone's stick steps aside. */
  spotOpen: boolean;
  /** Focus the Knock button, back from a land. */
  takeFocus: boolean;
  onFocused: () => void;
  placed: TowerReasonProps["placed"];
  where: TowerReasonProps["where"];
  slate: ComponentProps<typeof CartSlate>["slate"];
  whatChanged: ReturnType<typeof useWhatChanged>;
  onCardState: ComponentProps<typeof WhatChangedCard>["onState"];
  /** The tower, building or person the figure stands next to, or null. */
  nearName: string | null;
  /** What the name is: a tower, a building or a person. */
  nearKind: ComponentProps<typeof KnockPlate>["kind"];
  phone: boolean;
  onKnock: () => void;
  card: TowerCardProps["card"];
  onCloseCard: () => void;
  cardExtra: TowerCardProps["extra"];
  cardWhy: TowerCardProps["why"];
  cardMarks: TowerCardProps["marks"];
  cardBusiness: TowerCardProps["business"];
  onWhy: () => void;
  fourDays: boolean;
  onCloseFourDays: () => void;
  onLookBack: TowerCardProps["onLookBack"];
  /** The why form or the look back is open over the card. */
  covered: boolean;
  /** The why form, the look back, the Book, "Your data" or a building's panel is open over the yard: K rests and the phone's stick steps aside. */
  modal: boolean;
  /** A building's or a talk's panel is open (S109, S110, S314): the plate steps aside. */
  lookingIn: boolean;
}

export function YardHud({ onLand, busy, spots, spotOpen, takeFocus, onFocused, placed, where, slate, whatChanged, onCardState, nearName, nearKind, phone, onKnock, card, onCloseCard, cardExtra, cardWhy, cardMarks, cardBusiness, onWhy, fourDays, onCloseFourDays, onLookBack, covered, modal, lookingIn }: YardHudProps) {
  // The day's card is put away on a land, so it is not "open" there.
  useEffect(() => {
    if (onLand) onCardState("none");
  }, [onLand, onCardState]);
  return (
    <>
      {onLand ? null : (
        <>
          <CartSlate slate={slate} />
          <WhatChangedCard words={whatChanged.words} onPick={whatChanged.pick} onClose={whatChanged.close} onState={onCardState} />
        </>
      )}
      {/* One stack, so a long reason never lies under the plate, the stick or the slate (bug 474). */}
      <div className="near-stack">
        {onLand ? null : <TowerReason placed={placed} where={where} />}
        <KnockPlate name={busy ? null : nearName} kind={nearKind} phone={phone} cardOpen={card !== null || lookingIn} onKnock={onKnock} keysOff={modal} takeFocus={takeFocus} onFocused={onFocused} />
      </div>
      {busy ? null : spots}
      <TowerCard card={card} onClose={onCloseCard} extra={cardExtra} why={cardWhy} marks={cardMarks} business={cardBusiness} onWhy={onWhy} onLookBack={onLookBack} covered={fourDays || covered} />
      {fourDays ? <FourDaysPanel onClose={onCloseFourDays} /> : null}
      {phone && card === null && !busy && !fourDays && !spotOpen && !modal ? <TouchStick wish={shared.stick} /> : null}
    </>
  );
}
