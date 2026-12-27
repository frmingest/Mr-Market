// The one button that says a company's business, on the tower card and under its Plain view line (S323-AC6, AC12).
// It only draws what it is handed.
import type { MouseEvent } from "react";
import type { BusinessButtonView } from "./businessView";
import "./business.css";

export function BusinessLine({
  line,
  of,
  onPress,
}: {
  line: BusinessButtonView;
  /** The company's name, where each tower has its own button: one name means one target. */
  of?: string;
  /** The card keeps the button, to give it focus back. */
  onPress?: (e: MouseEvent<HTMLButtonElement>) => void;
}) {
  return (
    <p className="business-line">
      <button
        type="button"
        className="knock-button business-button"
        aria-label={of === undefined ? line.spoken : `${line.spoken}: ${of}`}
        onClick={(e) => {
          onPress?.(e);
          line.press();
        }}
      >
        {line.label}
      </button>
    </p>
  );
}
