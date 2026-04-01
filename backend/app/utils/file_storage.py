from pathlib import Path
from app.config import settings


def get_dataset_path(dataset_id: int) -> Path:
    return settings.DATASETS_DIR / f"{dataset_id}.parquet"


def get_model_artifact_path(run_id: int) -> Path:
    return settings.MODELS_DIR / f"run_{run_id}.joblib"


def get_export_path(run_id: int, fmt: str) -> Path:
    return settings.EXPORTS_DIR / f"run_{run_id}.{fmt}"


def get_custom_model_path(model_id: int) -> Path:
    return settings.CUSTOM_MODELS_DIR / f"{model_id}.py"


def cleanup_run_artifacts(run_id: int) -> None:
    for path in [
        get_model_artifact_path(run_id),
        get_export_path(run_id, "onnx"),
        get_export_path(run_id, "joblib"),
    ]:
        if path.exists():
            path.unlink()
