"""Each company's business, apart from `companies.sector` (S323-T1, plan decisions 1 and 5).

One row a company. What was looked up and what he picked stand side by side, so a pick can be taken back. Nothing
that feeds a wall, a price or a size reads this table (S323-AC4).
"""

from __future__ import annotations

import uuid
from datetime import date

from sqlalchemy import CheckConstraint, Date, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base
from app.models.types import GUID

# The two rules the database keeps, here and in migration 0012_businesses.
WHOLE_LOOKUP = (
    "(looked_up IS NULL AND source IS NULL AND looked_up_on IS NULL) OR "
    "(looked_up IS NOT NULL AND source IS NOT NULL AND looked_up_on IS NOT NULL)"
)
WHOLE_PICK = "(picked IS NULL) = (picked_on IS NULL)"


class Business(Base):
    __tablename__ = "businesses"
    __table_args__ = (
        UniqueConstraint("company_id", name="uq_businesses_company"),
        CheckConstraint(WHOLE_LOOKUP, name="ck_businesses_lookup"),
        CheckConstraint(WHOLE_PICK, name="ck_businesses_pick"),
    )

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    company_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("companies.id"), nullable=False
    )
    looked_up: Mapped[str | None] = mapped_column(String(30))
    source: Mapped[str | None] = mapped_column(String(40))
    looked_up_on: Mapped[date | None] = mapped_column(Date)  # the Oslo day
    picked: Mapped[str | None] = mapped_column(String(30))
    picked_on: Mapped[date | None] = mapped_column(Date)  # the Oslo day

    def __repr__(self) -> str:
        return f"<Business {self.id}>"  # never the name: it says what he owns
