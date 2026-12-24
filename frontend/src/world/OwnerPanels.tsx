// The owner's panels over the yard and the Plain view alike: the Book, the look back and the why form (S104, S108).
// It only draws what useOwnerPanels holds.
import { BookPanel } from "../hud/BookPanel";
import { LookBack } from "../hud/LookBack";
import { WhyForm } from "../hud/WhyForm";
import type { OwnerPanelsState } from "./useOwnerPanels";

export function OwnerPanels({ panels }: { panels: OwnerPanelsState }) {
  const { why, book, look, lookView, newWhyFromLook } = panels;
  const { formFor } = why;
  return (
    <>
      {book.isOpen ? <BookPanel book={book.book} save={book.save} onClean={book.openMoods} onSeen={book.seen} onClose={book.close} /> : null}
      {lookView !== null ? <LookBack view={lookView} save={look.save} onPick={look.pick} onNewWhy={newWhyFromLook} onClose={look.close} /> : null}
      {formFor !== null ? (
        <WhyForm key={formFor.id} name={formFor.name} draft={why.draftOf(formFor.id)} onDraft={(d) => why.keepDraft(formFor.id, d)} save={why.save} onPin={(d) => void why.pin(formFor.id, d)} onClose={why.close} />
      ) : null}
    </>
  );
}
