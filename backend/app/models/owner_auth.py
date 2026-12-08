"""Owner login tables (S901-T2). Plan decisions 4, 6 and 7.

`owner_sessions` holds a keyed hash of the session token, never the token. `login_failures` holds a keyed hash
of the caller address, never the address. Both carry `passphrase_tag`: a row made under another passphrase
hash no longer counts, which is how recovery (AC11) clears sessions and counts at once.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import DateTime, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base
from app.models.types import GUID


class OwnerSession(Base):
    __tablename__ = "owner_sessions"

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    passphrase_tag: Mapped[str] = mapped_column(String(16), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    last_used_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )


class LoginFailure(Base):
    __tablename__ = "login_failures"
    __table_args__ = (Index("ix_login_failures_at", "at"),)

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    caller_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    passphrase_tag: Mapped[str] = mapped_column(String(16), nullable=False)
