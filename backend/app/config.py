"""Application configuration loaded from environment variables / .env."""
from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BACKEND_DIR / "data"
UPLOAD_DIR = DATA_DIR / "uploads"

_DEFAULT_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "VendorIQ"
    environment: str = "development"

    database_url: str = f"sqlite:///{(DATA_DIR / 'vendoriq.db').as_posix()}"

    gemini_api_key: str | None = None
    gemini_model: str = "gemini-3.7-flash"

    # Raw CORS_ORIGINS env value (comma-separated origins), e.g.
    # "https://your-app.vercel.app,https://staging.vercel.app". Kept as a
    # plain string field -- not list[str] -- so it never goes through
    # pydantic-settings' JSON decoding for complex env values; `cors_origins`
    # below does the comma-splitting explicitly instead.
    cors_origins_env: str | None = Field(default=None, alias="CORS_ORIGINS")

    @property
    def cors_origins(self) -> list[str]:
        if not self.cors_origins_env:
            return _DEFAULT_CORS_ORIGINS
        origins = [origin.strip() for origin in self.cors_origins_env.split(",") if origin.strip()]
        return origins or _DEFAULT_CORS_ORIGINS

    @property
    def ai_configured(self) -> bool:
        return bool(self.gemini_api_key)


@lru_cache
def get_settings() -> Settings:
    """Cached settings instance so we parse the environment only once."""
    return Settings()
