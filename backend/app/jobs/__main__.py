"""`python -m app.jobs <name>`: start one job and exit with its code (S403 plan decision 4)."""

from __future__ import annotations

import logging
import sys
from datetime import UTC, datetime

JOBS = ("world-frame",)

log = logging.getLogger("app.jobs")


def main(argv: list[str]) -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    if len(argv) != 1 or argv[0] not in JOBS:
        log.error("unknown job; known jobs: %s", ", ".join(JOBS))
        return 2
    from app.config import database
    from app.config.auth_settings import AuthSettings
    from app.jobs import world_frame

    return world_frame.run(database.SessionLocal, datetime.now(UTC), AuthSettings())


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
