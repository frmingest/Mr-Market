// A land whose scene cannot be fetched or drawn leads home (S103-AC9; plan decision 15), and a courtyard's gives way to
// the yard (S319-AC11). Inside the canvas, round the
// lazy scene only, so the start guard, which ends in the Plain view, never hears of it.
import { Component, type ReactNode } from "react";

export class LandGuard extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    this.props.onFail();
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}
