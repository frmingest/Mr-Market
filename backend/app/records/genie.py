"""The Genie's queue and store (S408-T4; plan decisions 11, 13 to 15). The routes of T5 and T6 call this.

The caller owns the transaction: these functions never commit. A wish locks its company's row, so two asks
store one; a fetch is a conditional update, so two helpers never take one. A reading is checked again on every
read. A read writes nothing. Nothing here logs.
"""

from __future__ import annotations

import re
import uuid
from collections.abc import Sequence
from dataclasses import asdict, dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Any, Final, Literal

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.brain.answer_v1 import SCHEMA, Answer, parse_answer
from app.brain.banned import lint_string, load_banned
from app.brain.facts_load import load_facts_for
from app.brain.facts_v1 import Fact, facts_text, fingerprint
from app.brain.lines_v1 import (
    LINES_VERSION,
    PROMPT_VERSION,
    MessagesTooLong,
    build_messages,
    check_answer,
)
from app.models.genie import REASONS, WAITING, GenieReading, Reason, State
from app.models.world_facts import Company
from app.records.library import Shelf
from app.records.library_read import Place, read_places

GIVE_UP_AFTER: Final = timedelta(minutes=30)
# What a helper may say went wrong. "restored" is only ever written by a bring back.
HELPER_REASONS: Final[tuple[Reason, ...]] = tuple(r for r in REASONS if r != "restored")

# A short name such as "qwen3:14b". No slash, and no dot before two letters: never an address.
_PART = r"[A-Za-z0-9](?:[A-Za-z0-9_-]|\.(?![A-Za-z]{2}))"
_MODEL = re.compile(_PART + r"{0,39}(?::" + _PART + r"{0,38})?")

Asked = Literal["asked", "waiting", "nothing_new", "cannot", "not_held"]
Finished = Literal["ready", "bad_shape", "refused"]


class BadModel(ValueError):
    """Not a model's name. The message never repeats it."""


@dataclass(frozen=True)
class Wish:
    """What the helper is given."""

    id: uuid.UUID
    messages: list[dict[str, str]]
    schema: dict[str, Any]


@dataclass(frozen=True)
class Reading:
    """The newest answer, as it may be shown today."""

    asked_at: datetime
    made_at: datetime
    model: str
    left_out: int  # on arrival and by today's check together
    answer: Answer  # only the lines that pass today
    facts: tuple[Fact, ...]  # as they were sent
    older: bool  # from other facts or another question, or the report is past 18 months
    current: bool  # not older, with a Strong or Weak line


@dataclass(frozen=True)
class Study:
    """One held company."""

    company: Company
    shelf: Shelf  # S110-AC3's state, and whether the report is past 18 months
    studiable: bool
    state: State | None  # of the newest wish; None: never asked
    reason: Reason | None  # only with "failed"
    reading: Reading | None

    @property
    def current(self) -> bool:
        return self.reading is not None and self.reading.current


def fits_model(name: str) -> bool:
    """A short name with no banned word, read split at signs: a stolen key cannot show "sell-now".
    Raises if the banned-words list is missing."""
    if _MODEL.fullmatch(name) is None:
        return False
    allow, banned = load_banned()
    split = " ".join(re.findall(r"[^\W\d_]+", name))
    return not any(lint_string(said, allow, banned) for said in (name, split))


def can_be_studied(shelf: Shelf) -> bool:
    """A read report not past 18 months (S407's rule, as the shelf says it)."""
    return shelf.state == "read" and not shelf.too_old


def _utc(at: datetime) -> datetime:
    return at.replace(tzinfo=UTC) if at.tzinfo is None else at.astimezone(UTC)


def shown_state(
    state: State, reason: Reason | None, started_at: datetime | None, now: datetime
) -> tuple[State, Reason | None]:
    """A wish at work for over 30 minutes has failed, written down or not."""
    late = started_at is not None and _utc(now) - _utc(started_at) > GIVE_UP_AFTER
    if state == "running" and late:
        return "failed", "timeout"
    return state, reason


def _change(db: Session, *where: Any, **values: Any) -> int:
    done = db.execute(
        update(GenieReading)
        .where(*where)
        .values(**values)
        .execution_options(synchronize_session=False)
    )
    return int(done.rowcount)


def _expire(db: Session, now: datetime) -> None:
    """Write down every wish that has run out of time, so it blocks nothing and takes no answer."""
    _change(
        db,
        GenieReading.state == "running",
        GenieReading.started_at < _utc(now) - GIVE_UP_AFTER,
        state="failed",
        reason="timeout",
        finished_at=_utc(now),
    )


def _facts(stored: Sequence[dict[str, Any]]) -> tuple[Fact, ...]:
    return tuple(Fact(**f) for f in stored)


def _hash(facts: Sequence[Fact]) -> str:
    return fingerprint(
        facts_text(facts),
        prompt_version=PROMPT_VERSION,
        lines_version=LINES_VERSION,
    )


def _newest(db: Session, company_id: uuid.UUID, *where: Any) -> GenieReading | None:
    return db.scalars(
        select(GenieReading)
        .where(GenieReading.company_id == company_id, *where)
        .order_by(GenieReading.asked_at.desc(), GenieReading.id)
        .limit(1)
        .execution_options(populate_existing=True)
    ).first()


def _reading(row: GenieReading, today_facts: Sequence[Fact] | None) -> Reading:
    """`today_facts`: what would be sent now; None if the company cannot be studied."""
    # The table and the copy reader hold a ready row to all of these.
    assert row.finished_at is not None and row.model is not None
    assert row.left_out is not None
    facts = _facts(row.facts)
    checked = check_answer(parse_answer(row.lines), facts)
    older = today_facts is None or _hash(today_facts) != row.facts_hash
    return Reading(
        asked_at=_utc(row.asked_at),
        made_at=_utc(row.finished_at),
        model=row.model,
        left_out=row.left_out + checked.left_out,
        answer=checked.answer,
        facts=facts,
        older=older,
        current=not older and bool(checked.answer.strong or checked.answer.weak),
    )


def _readings(
    db: Session,
    rows: dict[uuid.UUID, GenieReading],
    places: Sequence[Place],
    today: date,
) -> dict[uuid.UUID, Reading]:
    studiable = [p for p in places if p.company.id in rows and can_be_studied(p.shelf)]
    facts = load_facts_for(db, studiable, today) if studiable else {}
    return {cid: _reading(row, facts.get(cid)) for cid, row in rows.items()}


def newest_reading(db: Session, company_id: uuid.UUID, today: date) -> Reading | None:
    """None: no answer is stored. Raises if the banned-words list or the question is missing."""
    row = _newest(db, company_id, GenieReading.state == "ready")
    if row is None:
        return None
    places = [p for p in read_places(db, today) if p.company.id == company_id]
    return _readings(db, {company_id: row}, places, today)[company_id]


def one_reading(
    db: Session, company_id: uuid.UUID, today: date
) -> Reading | Literal["not_held"] | None:
    """`newest_reading`, of a company held now."""
    places = [p for p in read_places(db, today) if p.company.id == company_id]
    if not places:
        return "not_held"
    row = _newest(db, company_id, GenieReading.state == "ready")
    if row is None:
        return None
    return _readings(db, {company_id: row}, places, today)[company_id]


def studies(db: Session, today: date, now: datetime) -> tuple[Study, ...]:
    """Every held company, in name order. The panel polls this, so the number of queries does not grow
    with the companies or their readings."""
    places = read_places(db, today)
    newest: dict[uuid.UUID, tuple[State, Reason | None, datetime | None]] = {}
    ready: dict[uuid.UUID, uuid.UUID] = {}  # company to its newest answered row
    for row in db.execute(
        select(
            GenieReading.id,
            GenieReading.company_id,
            GenieReading.state,
            GenieReading.reason,
            GenieReading.started_at,
        )
        .where(GenieReading.company_id.in_([p.company.id for p in places]))
        .order_by(GenieReading.asked_at.desc(), GenieReading.id)
    ):
        newest.setdefault(row.company_id, (row.state, row.reason, row.started_at))
        if row.state == "ready":
            ready.setdefault(row.company_id, row.id)
    answered = {
        r.company_id: r
        for r in db.scalars(
            select(GenieReading)
            .where(GenieReading.id.in_(list(ready.values())))
            .execution_options(populate_existing=True)
        )
    }
    readings = _readings(db, answered, places, today)
    found = []
    for place in places:
        state: State | None = None
        reason: Reason | None = None
        if place.company.id in newest:
            state, reason = shown_state(*newest[place.company.id], now)
        found.append(
            Study(
                company=place.company,
                shelf=place.shelf,
                studiable=can_be_studied(place.shelf),
                state=state,
                reason=reason,
                reading=readings.get(place.company.id),
            )
        )
    return tuple(found)


def _lock(db: Session, *company_ids: uuid.UUID) -> None:
    """In id order, so two presses cannot wait on each other. SQLite (tests only) has one writer."""
    db.execute(
        select(Company.id)
        .where(Company.id.in_(company_ids))
        .order_by(Company.id)
        .with_for_update(key_share=True)
    )


def _ask(db: Session, place: Place, today: date, now: datetime) -> Asked:
    """The company's row is locked."""
    company_id = place.company.id
    if _newest(db, company_id, GenieReading.state.in_(WAITING)) is not None:
        return "waiting"
    if not can_be_studied(place.shelf):
        return "cannot"
    facts = load_facts_for(db, [place], today).get(company_id)
    if facts is None:
        return "cannot"
    row = _newest(db, company_id, GenieReading.state == "ready")
    if row is not None and _reading(row, facts).current:
        return "nothing_new"
    try:
        build_messages(facts)  # nothing is stored that could not be sent
    except MessagesTooLong:
        return "cannot"
    db.add(
        GenieReading(
            company_id=company_id,
            asked_at=_utc(now),
            state="asked",
            facts_hash=_hash(facts),
            facts=[asdict(f) for f in facts],
            prompt_version=PROMPT_VERSION,
            lines_version=LINES_VERSION,
        )
    )
    db.flush()
    return "asked"


def ask_one(db: Session, company_id: uuid.UUID, today: date, now: datetime) -> Asked:
    _lock(db, company_id)
    _expire(db, now)
    place = next(
        (p for p in read_places(db, today) if p.company.id == company_id), None
    )
    return "not_held" if place is None else _ask(db, place, today, now)


def ask_all(db: Session, today: date, now: datetime) -> int:
    """Every company that can be studied, is not current and is not waiting. Returns how many were asked."""
    _lock(db, *(p.company.id for p in read_places(db, today)))
    _expire(db, now)
    # Read again under the locks.
    return sum(_ask(db, p, today, now) == "asked" for p in read_places(db, today))


def next_wish(db: Session, model: str, now: datetime) -> Wish | None:
    """The oldest asked wish, now running. None: nothing waits. Commit before handing it out."""
    if not fits_model(model):
        raise BadModel("not a model's name")
    _expire(db, now)
    while True:
        row = db.execute(
            select(GenieReading.id, GenieReading.facts)
            .where(GenieReading.state == "asked")
            .order_by(GenieReading.asked_at, GenieReading.id)
            .limit(1)
        ).first()
        if row is None:
            return None
        facts = _facts(row.facts)
        mine = (GenieReading.id == row.id, GenieReading.state == "asked")
        try:
            messages = build_messages(facts)
        except MessagesTooLong:  # the question grew since: Ollama would cut it
            _change(db, *mine, state="failed", reason="cut_short", finished_at=now)
            continue
        taken = _change(
            db,
            *mine,
            state="running",
            started_at=_utc(now),
            model=model,
            # What is sent now, should the question have changed since the press.
            facts_hash=_hash(facts),
            prompt_version=PROMPT_VERSION,
            lines_version=LINES_VERSION,
        )
        if taken:
            return Wish(row.id, messages, SCHEMA)


def _end(db: Session, reading_id: uuid.UUID, now: datetime, **values: Any) -> bool:
    """Only a running wish can end, and only once."""
    return bool(
        _change(
            db,
            GenieReading.id == reading_id,
            GenieReading.state == "running",
            finished_at=_utc(now),
            **values,
        )
    )


def fail(db: Session, reading_id: uuid.UUID, reason: str, now: datetime) -> bool:
    """False: not a helper's code, or no such running wish."""
    _expire(db, now)
    return reason in HELPER_REASONS and _end(
        db, reading_id, now, state="failed", reason=reason
    )


def finish(db: Session, reading_id: uuid.UUID, said: object, now: datetime) -> Finished:
    """Parse, check and keep the answer. "refused": deleted, unknown, not running or too late."""
    _expire(db, now)
    row = db.execute(
        select(GenieReading.facts).where(
            GenieReading.id == reading_id, GenieReading.state == "running"
        )
    ).first()
    if row is None:
        return "refused"
    try:
        answer = parse_answer(said)
    except ValueError:  # its message quotes the answer, so it goes no further
        ended = _end(db, reading_id, now, state="failed", reason="bad_shape")
        return "bad_shape" if ended else "refused"
    checked = check_answer(answer, _facts(row.facts))
    ended = _end(
        db,
        reading_id,
        now,
        state="ready",
        lines=checked.answer.model_dump(),
        left_out=checked.left_out,
    )
    return "ready" if ended else "refused"
