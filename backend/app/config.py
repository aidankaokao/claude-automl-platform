from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_ignore_empty=True)

    # App
    APP_TITLE: str = "AutoML Platform"
    APP_VERSION: str = "0.1.0"
    DEBUG: bool = False

    # CORS
    CORS_ORIGINS: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]

    # Storage
    STORAGE_DIR: Path = Path(__file__).parent.parent / "storage"

    @property
    def DATABASE_URL(self) -> str:
        return f"sqlite:///{self.STORAGE_DIR}/automl.db"

    @property
    def DATASETS_DIR(self) -> Path:
        return self.STORAGE_DIR / "datasets"

    @property
    def MODELS_DIR(self) -> Path:
        return self.STORAGE_DIR / "models"

    @property
    def EXPORTS_DIR(self) -> Path:
        return self.STORAGE_DIR / "exports"

    @property
    def UPLOADS_DIR(self) -> Path:
        return self.STORAGE_DIR / "uploads"

    @property
    def CUSTOM_MODELS_DIR(self) -> Path:
        return self.STORAGE_DIR / "models" / "custom"


settings = Settings()
