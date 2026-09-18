"""
GEO Tool — Configuration
Loads environment variables and provides app-wide settings.
"""

import os
from pathlib import Path
from pydantic_settings import BaseSettings

# Find the .env file relative to project root
PROJECT_ROOT = Path(__file__).resolve().parent.parent
ENV_FILE = PROJECT_ROOT / ".env"


class Settings(BaseSettings):
    # API Keys
    gemini_api_key: str = ""
    perplexity_api_key: str = ""
    openai_api_key: str = ""

    # Auth
    jwt_secret: str = "dev_secret_change_me"
    jwt_algorithm: str = "HS256"
    jwt_expiration_minutes: int = 1440  # 24 hours

    # Database
    database_url: str = "sqlite:///./geo_tool.db"

    # Scraping
    playwright_headless: bool = True
    playwright_channel: str = "chrome"
    scraping_timeout_seconds: int = 60
    max_concurrent_browsers: int = 3
    human_delay_min_ms: int = 500
    human_delay_max_ms: int = 2000

    # Prompt Generation
    prompts_per_campaign: int = 12

    model_config = {
        "env_file": str(ENV_FILE),
        "env_file_encoding": "utf-8",
        "extra": "ignore",
    }


settings = Settings()
