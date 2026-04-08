from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Database
    database_url: str = "postgresql://finance_user:finance_pass@localhost:5432/finance_tracker"

    # Service auth (shared secret with Next.js proxy)
    service_secret: str = "change_this_in_production"

    # Anthropic
    anthropic_api_key: str = ""

    # App
    environment: str = "development"
    upload_dir: str = "/app/uploads"
    max_upload_size_mb: int = 20

    @property
    def is_production(self) -> bool:
        return self.environment == "production"


settings = Settings()
