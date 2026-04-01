import json
from datetime import datetime
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlmodel import Session, select

from app.database import get_session
from app.models.ml_model import MLModelRegistry
from app.schemas.model import MLModelRead, CustomModelCreate
from app.ml.prebuilt_models import PREBUILT_MODELS
from app.ml.custom_loader import validate_custom_model_file
from app.utils.file_storage import get_custom_model_path

router = APIRouter(prefix="/models", tags=["models"])


def seed_prebuilt_models(session: Session) -> None:
    """Insert pre-built models if they don't exist yet."""
    for m in PREBUILT_MODELS:
        existing = session.exec(
            select(MLModelRegistry).where(MLModelRegistry.name == m["name"])
        ).first()
        if not existing:
            reg = MLModelRegistry(
                name=m["name"],
                display_name=m["display_name"],
                task_type=m["task_type"],
                library=m["library"],
                class_path=m["class_path"],
                description=m["description"],
                hyperparameters=json.dumps(m["hyperparameters"]),
                default_params=json.dumps(m["default_params"]),
            )
            session.add(reg)
    session.commit()


@router.get("", response_model=list[MLModelRead])
def list_models(
    task_type: str | None = None,
    session: Session = Depends(get_session),
):
    seed_prebuilt_models(session)
    query = select(MLModelRegistry)
    if task_type:
        query = query.where(MLModelRegistry.task_type == task_type)
    models = session.exec(query.order_by(MLModelRegistry.is_custom, MLModelRegistry.display_name)).all()
    return [MLModelRead(**m.model_dump()) for m in models]


@router.get("/{model_id}", response_model=MLModelRead)
def get_model(model_id: int, session: Session = Depends(get_session)):
    m = session.get(MLModelRegistry, model_id)
    if not m:
        raise HTTPException(status_code=404, detail="Model not found")
    return MLModelRead(**m.model_dump())


@router.post("/custom", response_model=MLModelRead)
async def register_custom_model(
    file: UploadFile = File(...),
    name: str = Form(...),
    display_name: str = Form(...),
    task_type: str = Form(...),
    class_name: str = Form(...),
    description: str = Form(default=""),
    hyperparameters: str = Form(default="{}"),
    default_params: str = Form(default="{}"),
    session: Session = Depends(get_session),
):
    # Check name unique
    existing = session.exec(
        select(MLModelRegistry).where(MLModelRegistry.name == name)
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Model name '{name}' already exists")

    content = await file.read()
    validate_custom_model_file(content, class_name)

    # Create DB record to get ID
    reg = MLModelRegistry(
        name=name,
        display_name=display_name,
        task_type=task_type,
        library="custom",
        class_path=class_name,
        description=description,
        is_custom=True,
        hyperparameters=hyperparameters,
        default_params=default_params,
    )
    session.add(reg)
    session.flush()

    # Save file
    path = get_custom_model_path(reg.id)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(content)
    reg.custom_file_path = str(path)

    session.add(reg)
    session.commit()
    session.refresh(reg)
    return MLModelRead(**reg.model_dump())


@router.delete("/custom/{model_id}")
def delete_custom_model(model_id: int, session: Session = Depends(get_session)):
    m = session.get(MLModelRegistry, model_id)
    if not m or not m.is_custom:
        raise HTTPException(status_code=404, detail="Custom model not found")

    if m.custom_file_path:
        from pathlib import Path
        p = Path(m.custom_file_path)
        if p.exists():
            p.unlink()

    session.delete(m)
    session.commit()
    return {"message": "Custom model deleted"}
