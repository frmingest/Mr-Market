"""ORM models kept so far. Import every model here so `Base.metadata` sees them (alembic/env.py needs it).
New models are added by their spec; the rest of Aladdin's models wait in reuse-parts/backend/app/models/."""

from app.models import (  # noqa: F401
    book,
    businesses,
    filings,
    followed,
    owner_auth,
    prices,
    storm_drill,
    whys,
    world_facts,
    world_frames,
)
from app.models.base import Base

__all__ = ["Base"]
