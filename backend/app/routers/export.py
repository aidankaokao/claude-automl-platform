from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlmodel import Session

from app.database import get_session
from app.services.export_service import (
    export_joblib,
    export_onnx,
    generate_model_card,
    get_run_or_404,
)

router = APIRouter(prefix="/export", tags=["export"])


# --- Batch endpoints (before /{run_id} to avoid path conflict) ---

@router.get("/batch/{batch_id}/pdf")
def download_batch_pdf(batch_id: str, session: Session = Depends(get_session)):
    from app.services.pdf_service import generate_batch_pdf
    path = generate_batch_pdf(batch_id, session)
    return FileResponse(
        path=str(path),
        media_type="application/pdf",
        filename=f"batch_report_{batch_id[:8]}.pdf",
    )


# --- Single run endpoints ---

@router.post("/{run_id}/joblib")
def trigger_joblib_export(run_id: int, session: Session = Depends(get_session)):
    path = export_joblib(run_id, session)
    return {"path": str(path), "filename": path.name}


@router.post("/{run_id}/onnx")
def trigger_onnx_export(run_id: int, session: Session = Depends(get_session)):
    path = export_onnx(run_id, session)
    return {"path": str(path), "filename": path.name}


@router.get("/{run_id}/model-card")
def get_model_card(run_id: int, session: Session = Depends(get_session)):
    markdown = generate_model_card(run_id, session)
    return {"markdown": markdown}


@router.get("/{run_id}/download/{fmt}")
def download_export(run_id: int, fmt: str, session: Session = Depends(get_session)):
    run = get_run_or_404(run_id, session)

    if fmt == "joblib":
        path = export_joblib(run_id, session)
        media_type = "application/octet-stream"
    elif fmt == "onnx":
        from app.utils.file_storage import get_export_path
        path = get_export_path(run_id, "onnx")
        if not path.exists():
            path = export_onnx(run_id, session)
        media_type = "application/octet-stream"
    elif fmt == "model-card":
        from app.utils.file_storage import get_export_path
        markdown = generate_model_card(run_id, session)
        md_path = get_export_path(run_id, "md")
        md_path.parent.mkdir(parents=True, exist_ok=True)
        md_path.write_text(markdown, encoding="utf-8")
        path = md_path
        media_type = "text/markdown"
    else:
        raise HTTPException(status_code=400, detail=f"Unknown format: {fmt}")

    return FileResponse(
        path=str(path),
        media_type=media_type,
        filename=f"run_{run_id}_{run.name.replace(' ', '_')}.{fmt}",
    )
