"""Owner-login settings (S901). Kept apart from settings.py, which is already over its size budget.

APP_ENV fails closed: only exactly "test" or "development" turns production checks off.
Secrets are never printed: the repr hides them and the startup check names settings, not values.
"""

from __future__ import annotations

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

_NON_PRODUCTION = frozenset({"test", "development"})


class AuthSettings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = ""
    session_secret: str | None = Field(default=None, repr=False)
    owner_passphrase_hash: str | None = Field(default=None, repr=False)
    test_owner_passphrase: str | None = Field(default=None, repr=False)
    sample_mode: bool = False
    # S408: the Genie helper's key. Unset or under 32 characters: its door is shut.
    genie_helper_key: str | None = Field(default=None, repr=False)

    session_max_age_hours: int = 720
    session_idle_hours: int = 168
    login_limit_per_caller: int = 5
    login_limit_all: int = 20
    login_window_minutes: int = 15
    trusted_proxy_hops: int = 1
    frontend_dist_dir: str = "frontend/dist"

    @property
    def is_production(self) -> bool:
        return self.app_env not in _NON_PRODUCTION
