"""S402-AC5: one sample town everywhere. The browser copy equals the server's answer, key by key."""

from __future__ import annotations

import json
from pathlib import Path

from app.world.build import build_world
from app.world.inputs import read_sample_inputs
from scripts import check_fixtures


def server_answer() -> dict[str, object]:
    return json.loads(build_world(read_sample_inputs()).model_dump_json())


def test_s402_ac5_generated_file_equals_server_answer() -> None:
    committed = json.loads(check_fixtures.FIXTURE.read_text(encoding="utf-8"))
    assert committed == {"/world": server_answer()}
    assert check_fixtures.main(["--check"]) == 0


def test_s402_ac5_one_changed_field_fails(tmp_path: Path) -> None:
    path = tmp_path / "sample-town.json"
    assert check_fixtures.main(["--write"], fixture=path) == 0
    assert check_fixtures.main(["--check"], fixture=path) == 0
    body = json.loads(path.read_text(encoding="utf-8"))
    body["/world"]["towers"][3]["name"] = "Changed Ltd"
    path.write_text(json.dumps(body), encoding="utf-8")
    assert check_fixtures.main(["--check"], fixture=path) == 1
    assert check_fixtures.main(["--check"], fixture=tmp_path / "missing.json") == 1


def test_s402_ac5_diff_names_the_key(tmp_path: Path, capsys) -> None:  # type: ignore[no-untyped-def]
    path = tmp_path / "sample-town.json"
    check_fixtures.main(["--write"], fixture=path)
    body = json.loads(path.read_text(encoding="utf-8"))
    body["/world"]["mode"] = "real"
    path.write_text(json.dumps(body), encoding="utf-8")
    capsys.readouterr()
    assert check_fixtures.main(["--check"], fixture=path) == 1
    assert "/world.mode" in capsys.readouterr().err
    assert (
        check_fixtures.first_difference({"a": [1, {"b": 2}]}, {"a": [1, {"b": 3}]})
        == "a[1].b"
    )
    assert check_fixtures.first_difference({"a": 1}, {"a": 1}) is None


def test_s402_ac3_script_refuses_a_town_that_is_not_made_up(tmp_path: Path) -> None:
    town = json.loads(check_fixtures.TOWN_FILE.read_text(encoding="utf-8"))
    town["companies"][0]["name"] = "Real Brand Inc"
    assert check_fixtures.town_problems(town)
    assert (
        check_fixtures.town_problems(
            json.loads(check_fixtures.TOWN_FILE.read_text(encoding="utf-8"))
        )
        == []
    )
