from __future__ import annotations

import os
import secrets
from functools import lru_cache
from pathlib import Path
from typing import List


BASE_DIR = Path(__file__).resolve().parent.parent


class Settings:
    """Centralized server configuration sourced strictly from environment variables."""

    def __init__(self) -> None:
        self.app_name: str = "Dr. Abdulrahman Musa Kudi Knowledge Platform"
        self.app_name_ar: str = "منصة الدكتور عبدالرحمن موسى كودي المعرفية العالمية"
        self.assistant_name_ar: str = "المساعد العلمي لمقارنة الأديان"
        self.assistant_name_en: str = "Islamic Comparative Religion AI Assistant"

        self.is_vercel: bool = os.environ.get("VERCEL", "").strip().lower() in {"1", "true", "yes"}
        self.app_url: str = os.environ.get("APP_URL", "").strip().rstrip("/")
        self.gemini_api_key: str = os.environ.get("GEMINI_API_KEY", "").strip()
        self.gemini_model: str = os.environ.get("GEMINI_MODEL", "gemini-4-hydrogen").strip() or "gemini-4-hydrogen"

        self.database_url: str = os.environ.get("DATABASE_URL", "").strip()
        self.blob_token: str = os.environ.get("BLOB_READ_WRITE_TOKEN", "").strip()
        self.admin_passcode: str = os.environ.get("ADMIN_PASSCODE", "").strip()

        env_secret = os.environ.get("SESSION_SECRET", "").strip()
        self.session_secret: str = env_secret if env_secret else secrets.token_hex(32)

        self.max_question_chars: int = int(os.environ.get("MAX_QUESTION_CHARS", "1500"))
        self.rate_limit_per_minute: int = int(os.environ.get("RATE_LIMIT_PER_MINUTE", "20"))
        self.max_upload_bytes: int = 10 * 1024 * 1024  # 10 MB

        # Local persistent paths (never used as durable storage on Vercel)
        data_root = Path("/tmp/kudi_data") if self.is_vercel else (BASE_DIR / "data")
        uploads_root = Path("/tmp/kudi_uploads") if self.is_vercel else (BASE_DIR / "uploads")
        self.data_dir: Path = data_root
        self.uploads_dir: Path = uploads_root
        self.sqlite_path: Path = data_root / "platform.db"

        raw_origins = os.environ.get("ALLOWED_ORIGINS", "").strip()
        self.allowed_origins: List[str] = self._build_origins(raw_origins)

    def _build_origins(self, raw_origins: str) -> List[str]:
        origins: List[str] = []
        if raw_origins:
            for item in raw_origins.split(","):
                cleaned = item.strip().rstrip("/")
                if cleaned and cleaned != "*":
                    origins.append(cleaned)
        if self.app_url and self.app_url not in origins:
            origins.append(self.app_url)
        vercel_url = os.environ.get("VERCEL_URL", "").strip()
        if vercel_url:
            https_url = f"https://{vercel_url}".rstrip("/")
            if https_url not in origins:
                origins.append(https_url)
        for local in ("http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:5173"):
            if local not in origins:
                origins.append(local)
        return origins


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


def reload_settings() -> Settings:
    """Clear cached settings (useful for tests after mutating env vars)."""
    get_settings.cache_clear()
    return get_settings()
