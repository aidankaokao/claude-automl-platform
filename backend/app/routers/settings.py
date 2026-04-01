from fastapi import APIRouter, Depends
from sqlmodel import Session

from app.database import get_session
from app.models.app_setting import AppSetting
from app.schemas.settings import SettingsRead, SettingsUpdate

router = APIRouter(prefix="/settings", tags=["settings"])

DEFAULTS = {
    "timezone": "Asia/Taipei",
}


def _get_value(key: str, session: Session) -> str:
    row = session.get(AppSetting, key)
    if row is None:
        return DEFAULTS.get(key, "")
    return row.value


def _upsert(key: str, value: str, session: Session) -> None:
    row = session.get(AppSetting, key)
    if row is None:
        row = AppSetting(key=key, value=value)
        session.add(row)
    else:
        row.value = value
    session.commit()


@router.get("/", response_model=SettingsRead)
def get_settings(session: Session = Depends(get_session)):
    return SettingsRead(
        timezone=_get_value("timezone", session),
    )


@router.put("/", response_model=SettingsRead)
def update_settings(body: SettingsUpdate, session: Session = Depends(get_session)):
    if body.timezone is not None:
        _upsert("timezone", body.timezone, session)
    return SettingsRead(
        timezone=_get_value("timezone", session),
    )
