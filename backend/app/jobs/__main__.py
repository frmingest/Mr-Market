"""`python -m app.jobs <name>`: start one job and exit with its code (S403 plan decision 4)."""

from __future__ import annotations

import logging
import sys
from datetime import UTC, datetime

JOBS = ("world-frame", "prices-daily", "reports-weekly")

log = logging.getLogger("app.jobs")


def main(argv: list[str]) -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    if len(argv) != 1 or argv[0] not in JOBS:
        log.error("unknown job; known jobs: %s", ", ".join(JOBS))
        return 2
    from app.config import database
    from app.config.auth_settings import AuthSettings
    from app.jobs import prices_daily, reports_weekly, world_frame

    run = {
        "world-frame": world_frame.run,
        "prices-daily": prices_daily.run,
        "reports-weekly": reports_weekly.run,
    }[argv[0]]
    return run(database.SessionLocal, datetime.now(UTC), AuthSettings())


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
