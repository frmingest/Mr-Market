// The Plain page: the yard's facts as words, with no 3D. S301-T8 grows it (Plain view button, V key, live region).
// This is the floor: the place's name and what is in it, from the registry's Plain view.
import { placeById } from "../places/registry";

export function PlainPage({ placeId = "practice-yard" }: { placeId?: string }) {
  const place = placeById(placeId);
  return (
    <main>
      <h1>{place ? place.plainView.title : "?"}</h1>
      <p>{place ? place.plainView.empty : "?"}</p>
    </main>
  );
}
