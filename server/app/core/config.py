from pathlib import Path
from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    app_name: str = "DocMind AI API"
    app_env: str = "development"
    api_v1_prefix: str = "/api/v1"
    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:3000"])
    auth_secret_key: str = "change-me-before-production"
    auth_algorithm: str = "HS256"
    auth_access_token_expire_minutes: int = 60 * 24 * 7

    llm_provider: str = "ollama"
    openai_api_key: str = ""
    openai_chat_model: str = "gpt-4.1-mini"
    ollama_base_url: str = "http://127.0.0.1:11434"
    ollama_model: str = "gemma:2b"
    ollama_request_timeout_seconds: int = 120

    embedding_provider: str = "sentence-transformers"
    embedding_model: str = "sentence-transformers/all-MiniLM-L6-v2"

    qdrant_url: str = "http://localhost:6333"
    qdrant_api_key: str = ""
    qdrant_collection: str = "docmind_chunks"

    storage_dir: Path = Path("storage")
    upload_dir: Path = Path("storage/uploads")
    max_file_size_mb: int = 25

    @property
    def is_production(self) -> bool:
        return self.app_env.lower() == "production"

    def validate_runtime_settings(self) -> None:
        if self.is_production and self.auth_secret_key == "change-me-before-production":
            raise ValueError("AUTH_SECRET_KEY must be set to a strong unique value in production.")


@lru_cache
def get_settings() -> Settings:
    resolved = Settings()
    resolved.validate_runtime_settings()
    return resolved


settings = get_settings()
