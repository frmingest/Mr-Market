"""Write or check `contract/openapi.json`, the fixed shape of the world answer (S401-AC2), the frames (S403),
the whys (S104), the Book (S108), the marketplace (S109), the library (S110)
and the storm (S111).
and the towers' marks (S112).

    python -m scripts.export_openapi           write the file
    python -m scripts.export_openapi --check   exit 1 if the file is not what the code gives now

The document holds the world, frame, what-changed, whys, Book, market, library and storm routes only, built from its own router: no settings, no database, no secret is read.
The document holds the world, frame, what-changed, whys, Book, market, library and marks routes only, built from its own router: no settings, no database, no secret is read.
Keys are sorted and the text ends with one newline, so the same code always gives the same bytes.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from fastapi import FastAPI

from app.api import book as book_api
from app.api import frames as frames_api
from app.api import library as library_api
from app.api import market as market_api
from app.api import market_out as market_out_api
from app.api import marks as marks_api
from app.api import storm as storm_api
from app.api import what_changed as what_changed_api
from app.api import whys as whys_api
from app.api import world as world_api

CONTRACT = Path(__file__).resolve().parents[2] / "contract" / "openapi.json"


def build_contract() -> str:
    application = FastAPI(title="Mr Market world", version="1")
    application.include_router(world_api.router)
    application.include_router(frames_api.router)
    application.include_router(what_changed_api.router)
    application.include_router(whys_api.router)
    application.include_router(book_api.router)
    application.include_router(market_api.router)
    application.include_router(market_out_api.build_router())
    application.include_router(library_api.router)
    application.include_router(storm_api.router)
    application.include_router(marks_api.router)
    return (
        json.dumps(application.openapi(), indent=2, sort_keys=True, ensure_ascii=False)
        + "\n"
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--check", action="store_true", help="fail if the committed file is stale"
    )
    args = parser.parse_args(argv)
    text = build_contract()
    if args.check:
        have = CONTRACT.read_text(encoding="utf-8") if CONTRACT.is_file() else None
        if have != text:
            print(
                "contract/openapi.json is stale: run `python -m scripts.export_openapi` in backend/ and commit it",
                file=sys.stderr,
            )
            return 1
        print("contract/openapi.json is current")
        return 0
    CONTRACT.parent.mkdir(parents=True, exist_ok=True)
    CONTRACT.write_text(text, encoding="utf-8")
    print(f"wrote {CONTRACT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
