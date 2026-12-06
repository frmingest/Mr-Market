"""S901-T1: auth settings, passphrase hash, startup check. Criterion: S901-AC4."""

from __future__ import annotations

import pytest

from app.auth import make_hash
from app.auth.passphrase import (
    PRODUCTION_N,
    can_verify,
    hash_passphrase,
    meets_production_floor,
    parse_hash,
    verify_passphrase,
)
from app.auth.startup_check import (
    AuthStartupError,
    check_auth_settings,
    enforce_auth_settings,
)
from app.config.auth_settings import AuthSettings

LOW = {"n": 16, "r": 8, "p": 1}
GOOD_SECRET = "ab" * 18  # 36 chars, no placeholder word; low entropy, plainly not a real key
PASSPHRASE = "a long enough passphrase"


def prod_hash() -> str:
    # Real production cost, once per module run (about 0.3 s).
    return hash_passphrase(PASSPHRASE, n=PRODUCTION_N, r=8, p=1)


@pytest.fixture(scope="module")
def good_hash() -> str:
    return prod_hash()


def make(good_hash: str, **over: object) -> AuthSettings:
    base: dict[str, object] = {
        "app_env": "production",
        "session_secret": GOOD_SECRET,
        "owner_passphrase_hash": good_hash,
    }
    base.update(over)
    return AuthSettings(_env_file=None, **base)  # type: ignore[arg-type]


# ---- hash helper -------------------------------------------------------


def test_s901_ac4_hash_roundtrip_and_format() -> None:
    stored = hash_passphrase(PASSPHRASE, **LOW)
    parts = stored.split("$")
    assert parts[:4] == ["scrypt", "16", "8", "1"]
    assert len(bytes.fromhex(parts[4])) == 16
    assert verify_passphrase(PASSPHRASE, stored) is True
    assert verify_passphrase("wrong", stored) is False
    assert verify_passphrase("", stored) is False


def test_s901_ac4_salt_differs_each_time() -> None:
    assert hash_passphrase(PASSPHRASE, **LOW) != hash_passphrase(PASSPHRASE, **LOW)


@pytest.mark.parametrize(
    "bad",
    [
        "",
        "nope",
        "scrypt$x$8$1$aa$bb",
        "scrypt$16$8$1$zz$bb",
        "bcrypt$16$8$1$aa$bb",
        "scrypt$15$8$1$aa$bb",
    ],
)
def test_s901_ac4_garbage_hash_never_verifies_and_never_raises(bad: str) -> None:
    assert parse_hash(bad) is None
    assert verify_passphrase(PASSPHRASE, bad) is False


def test_s901_ac4_floor_rules() -> None:
    assert (
        meets_production_floor(parse_hash(hash_passphrase(PASSPHRASE, **LOW))) is False
    )
    assert meets_production_floor(None) is False
    assert meets_production_floor(parse_hash(prod_hash())) is True
    assert (
        meets_production_floor(
            parse_hash(hash_passphrase(PASSPHRASE, n=PRODUCTION_N, r=8, p=5))
        )
        is False
    )


def test_s901_ac4_make_hash_refuses_short_and_mismatch() -> None:
    with pytest.raises(make_hash.PassphraseRefused):
        make_hash.build_hash("short", "short", **LOW)
    with pytest.raises(make_hash.PassphraseRefused):
        make_hash.build_hash(PASSPHRASE, PASSPHRASE + "x", **LOW)
    stored = make_hash.build_hash(PASSPHRASE, PASSPHRASE, **LOW)
    assert verify_passphrase(PASSPHRASE, stored)


def test_s901_ac4_make_hash_main_prints_only_the_hash(
    capsys: pytest.CaptureFixture[str],
) -> None:
    answers = iter([PASSPHRASE, PASSPHRASE])
    code = make_hash.main(prompt=lambda _p: next(answers), cost=LOW)
    out = capsys.readouterr().out.strip()
    assert code == 0
    assert out.startswith("scrypt$") and PASSPHRASE not in out


# ---- settings ----------------------------------------------------------


def test_s901_ac4_defaults_and_unset_env_is_production() -> None:
    s = AuthSettings(_env_file=None)
    assert s.is_production is True
    assert s.sample_mode is False
    assert s.session_max_age_hours == 720
    assert s.session_idle_hours == 168
    assert s.login_limit_per_caller == 5
    assert s.login_limit_all == 20
    assert s.login_window_minutes == 15
    assert s.trusted_proxy_hops == 1
    assert s.test_owner_passphrase is None


@pytest.mark.parametrize(
    ("value", "production"),
    [
        ("test", False),
        ("development", False),
        ("Test", True),
        ("TEST", True),
        (" test", True),
        ("test ", True),
        ("dev", True),
        ("prod", True),
        ("production", True),
        ("", True),
    ],
)
def test_s901_ac4_app_env_exact(value: str, production: bool) -> None:
    assert AuthSettings(_env_file=None, app_env=value).is_production is production


def test_s901_ac4_env_names_are_the_plan_names(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.setenv("SAMPLE_MODE", "true")
    monkeypatch.setenv("TRUSTED_PROXY_HOPS", "2")
    s = AuthSettings(_env_file=None)
    assert (s.is_production, s.sample_mode, s.trusted_proxy_hops) == (False, True, 2)


# ---- startup check -----------------------------------------------------


def test_s901_ac4_good_production_settings_pass(good_hash: str) -> None:
    assert check_auth_settings(make(good_hash)) == []
    enforce_auth_settings(make(good_hash))  # does not exit


@pytest.mark.parametrize("env", ["test", "development"])
def test_s901_ac4_checks_off_outside_production(env: str) -> None:
    s = AuthSettings(
        _env_file=None, app_env=env, sample_mode=True, test_owner_passphrase="x"
    )
    assert check_auth_settings(s) == []


@pytest.mark.parametrize(
    ("over", "name"),
    [
        ({"session_secret": None}, "SESSION_SECRET"),
        ({"session_secret": ""}, "SESSION_SECRET"),
        ({"session_secret": GOOD_SECRET[:31]}, "SESSION_SECRET"),
        ({"session_secret": "x" * 40}, "SESSION_SECRET"),
        (
            {"session_secret": "please-change-this-to-something-long-1234"},
            "SESSION_SECRET",
        ),
        (
            {"session_secret": "My-Example-Value-That-Is-Quite-Long-0123456"},
            "SESSION_SECRET",
        ),
        (
            {"session_secret": "PLACEHOLDER-aaaaaaaaaaaaaaaaaaaaaaaaaaaaa"},
            "SESSION_SECRET",
        ),
        (
            {"session_secret": "Secret-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"},
            "SESSION_SECRET",
        ),
        ({"owner_passphrase_hash": None}, "OWNER_PASSPHRASE_HASH"),
        ({"owner_passphrase_hash": ""}, "OWNER_PASSPHRASE_HASH"),
        ({"owner_passphrase_hash": "change-me"}, "OWNER_PASSPHRASE_HASH"),
        (
            {"owner_passphrase_hash": hash_passphrase(PASSPHRASE, **LOW)},
            "OWNER_PASSPHRASE_HASH",
        ),
        ({"test_owner_passphrase": "anything"}, "TEST_OWNER_PASSPHRASE"),
        ({"sample_mode": True}, "SAMPLE_MODE"),
    ],
)
def test_s901_ac4_bad_setting_named(
    good_hash: str, over: dict[str, object], name: str
) -> None:
    assert check_auth_settings(make(good_hash, **over)) == [name]


def test_s901_ac4_bad_setting_exits_naming_it(
    good_hash: str, capsys: pytest.CaptureFixture[str]
) -> None:
    secret = "x" * 40
    with pytest.raises(SystemExit) as exc:
        enforce_auth_settings(
            make(
                good_hash, session_secret=secret, test_owner_passphrase="hunter2-value"
            )
        )
    assert exc.value.code != 0
    text = capsys.readouterr().err + str(exc.value)
    assert "SESSION_SECRET" in text and "TEST_OWNER_PASSPHRASE" in text
    assert secret not in text and "hunter2-value" not in text and good_hash not in text


def test_s901_ac4_error_type_carries_names_only() -> None:
    err = AuthStartupError(["SAMPLE_MODE"])
    assert "SAMPLE_MODE" in str(err)


def _fake_hash(n: int, r: int, p: int = 1) -> str:
    return f"scrypt${n}${r}${p}${'ab' * 16}${'cd' * 32}"


def test_s901_ac4_hash_that_cannot_verify_is_named(good_hash: str) -> None:
    too_big = _fake_hash(2**18, 8)
    assert (
        meets_production_floor(parse_hash(too_big)) is True
    )  # floor alone would accept it
    assert check_auth_settings(make(good_hash, owner_passphrase_hash=too_big)) == [
        "OWNER_PASSPHRASE_HASH"
    ]


def test_s901_ac4_hash_with_odd_r_over_memory_is_named(good_hash: str) -> None:
    odd_r = _fake_hash(2**17, 33)
    assert check_auth_settings(make(good_hash, owner_passphrase_hash=odd_r)) == [
        "OWNER_PASSPHRASE_HASH"
    ]
    assert can_verify(parse_hash(odd_r)) is False
    assert can_verify(None) is False
    assert can_verify(parse_hash(good_hash)) is True
