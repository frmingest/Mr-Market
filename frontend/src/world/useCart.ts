// Mr Market's cart for the page: today's tower and look, its slate, the "What changed?" card and the Plain view's lines.
import { useCallback, useMemo } from "react";
import type { CardState } from "../hud/WhatChangedCard";
import { cartPlain, slateFor } from "../plain/cartLines";
import { cartLook, cartTower } from "./cartLogic";
import { shared } from "./hookBridge";
import { useWhatChanged } from "./useWhatChanged";
import type { WorldLoad } from "./worldLoad";

export function useCart(load: WorldLoad) {
  // Mr Market's tower and look (S101-AC28): one tower a day, from the answer's own date; the browser judges no amount.
  const cart = useMemo(() => {
    const tower = load.kind === "ready" ? cartTower(load.world.towers, load.world.as_of) : null;
    return { tower, look: cartLook(load.kind, tower) };
  }, [load]);
  const slate = useMemo(() => slateFor(cart.look, cart.tower), [cart]);
  // S105: one card for the cart's tower when its mood change counts since the last look; the server judges.
  const whatChanged = useWhatChanged(load, cart.tower?.id ?? null);
  const cardShown = useCallback((s: CardState) => void (shared.card = s), []);
  const plainCart = useMemo(() => cartPlain(slate), [slate]);
  return { cart, slate, whatChanged, cardShown, plainCart };
}
