"""S501-T3: every mood in S401's test town answer is versioned, sourced or reasoned (S501-AC21).

Same set-up as `test_world_api.py`: S402's 30 made-up companies stored as rows, judged on 2026-12-01.
"""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.engine.tables.mood_v1 import MOOD_VALUES
from tests.integration import test_world_api as world_api

# The same fixtures as `test_world_api.py`: the stored town, a fixed clock, a signed-in client.
no_outside_call = world_api.no_outside_call
factory = world_api.factory
cfg = world_api.cfg
app = world_api.app
client = world_api.client
signed_in = world_api.signed_in

FOUR = {"gloomy", "glum", "cheery", "giddy"}


def test_s501_ac21_every_mood_versioned_sourced_or_reasoned(
    signed_in: TestClient,
) -> None:
    r = signed_in.get("/api/world")
    assert r.status_code == 200
    body = r.json()
    assert body["rules_version"]["mood"] == "mood_v1"
    seen = set()
    for tower in body["towers"]:
        mood = tower["mood"]
        seen.add(mood["value"])
        assert mood["value"] in MOOD_VALUES
        if mood["value"] in FOUR:
            rng, price = tower["worth_range"], tower["price"]
            assert "worth range" in mood["source"] and "price" in mood["source"]
            assert (
                mood["source"].split(":")[0]
                == rng["source"].split(":")[0]
                == price["source"].split(":")[0]
            )
            assert mood["as_of"] == min(rng["as_of"], price["as_of"])
            assert mood["reason"] is None
        else:
            assert mood["reason"]
            assert mood["source"] is None and mood["as_of"] is None
    assert seen == set(MOOD_VALUES)
