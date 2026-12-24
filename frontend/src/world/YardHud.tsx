// The yard's HUD over the canvas (S103 plan decision 17). It only draws: the hooks and the state stay in
// WorldPage, which passes them down. A fragment, so the elements sit in <main> in this order.
import type { ComponentProps } from "react";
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
  placed: TowerReasonProps["placed"];
  where: TowerReasonProps["where"];
  slate: ComponentProps<typeof CartSlate>["slate"];
  whatChanged: ReturnType<typeof useWhatChanged>;
  onCardState: ComponentProps<typeof WhatChangedCard>["onState"];
  /** The tower or building the figure stands next to, or null. */
  nearName: string | null;
  phone: boolean;
  /** Null where a press opens nothing. */
  onKnock: (() => void) | null;
  card: TowerCardProps["card"];
  onCloseCard: () => void;
  cardExtra: TowerCardProps["extra"];
  cardWhy: TowerCardProps["why"];
  onWhy: () => void;
  fourDays: boolean;
  onCloseFourDays: () => void;
  /** The why form is open over the card. */
  formOpen: boolean;
  /** A panel from the Menu covers the yard (S905). */
  menuPanelOpen: boolean;
}

export function YardHud({ placed, where, slate, whatChanged, onCardState, nearName, phone, onKnock, card, onCloseCard, cardExtra, cardWhy, onWhy, fourDays, onCloseFourDays, formOpen, menuPanelOpen }: YardHudProps) {
  return (
    <>
      <TowerReason placed={placed} where={where} />
      <CartSlate slate={slate} />
      <WhatChangedCard words={whatChanged.words} onPick={whatChanged.pick} onClose={whatChanged.close} onState={onCardState} />
      <KnockPlate name={nearName} phone={phone} cardOpen={card !== null} onKnock={onKnock} />
      <TowerCard card={card} onClose={onCloseCard} extra={cardExtra} why={cardWhy} onWhy={onWhy} covered={fourDays || formOpen} />
      {fourDays ? <FourDaysPanel onClose={onCloseFourDays} /> : null}
      {phone && card === null && !fourDays && !formOpen && !menuPanelOpen ? <TouchStick wish={shared.stick} /> : null}
    </>
  );
}
