// Mr Market's six looks (S501 spec, "The six looks"; plan decision 8). Edited in place; git is the version.
// A screen reader says the mood, then the answer's reason, else the line. Reasons come from the server.
import type { components } from "../../api/types.gen";

export type MoodValue = components["schemas"]["MoodFact"]["value"];

export const moodWords: Record<MoodValue, { label: string; line: string }> = {
  gloomy: { label: "Lots of room", line: "Price under your low guess." },
  glum: { label: "Some room", line: "Price between low and middle." },
  cheery: { label: "No room", line: "Price between middle and high." },
  giddy: { label: "Too dear", line: "Price over your high guess." },
  masked: { label: "No worth guess yet", line: "No worth guess yet." },
  asleep: { label: "Back soon", line: "No fresh price." },
};
