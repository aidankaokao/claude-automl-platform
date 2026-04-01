from pydantic import BaseModel


class SettingsRead(BaseModel):
    timezone: str


class SettingsUpdate(BaseModel):
    timezone: str | None = None
