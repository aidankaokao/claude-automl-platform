import json
import threading
import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from app.database import get_session
from app.models.training_run import TrainingRun
from app.schemas.training import TrainingRunCreate, TrainingRunRead, CompareRunsRequest, TrainingRunBatchCreate
from app.services.training_service import run_training
from app.utils.file_storage import cleanup_run_artifacts

router = APIRouter(prefix="/training", tags=["training"])


@router.post("/runs", response_model=TrainingRunRead)
def create_training_run(
    body: TrainingRunCreate,
    session: Session = Depends(get_session),
):
    run = TrainingRun(
        name=body.name,
        dataset_id=body.dataset_id,
        model_id=body.model_id,
        pipeline_id=body.pipeline_id,
        target_column=body.target_column,
        task_type=body.task_type,
        hyperparameters=json.dumps(body.hyperparameters),
        split_strategy=body.split_strategy,
        split_params=json.dumps(body.split_params),
        status="pending",
    )
    session.add(run)
    session.commit()
    session.refresh(run)

    result = TrainingRunRead(**run.model_dump())

    # Run training in a background thread so the API returns immediately
    t = threading.Thread(target=run_training, args=(run.id,), daemon=True)
    t.start()

    return result


@router.get("/runs", response_model=list[TrainingRunRead])
def list_runs(
    dataset_id: int | None = None,
    model_id: int | None = None,
    status: str | None = None,
    session: Session = Depends(get_session),
):
    query = select(TrainingRun)
    if dataset_id:
        query = query.where(TrainingRun.dataset_id == dataset_id)
    if model_id:
        query = query.where(TrainingRun.model_id == model_id)
    if status:
        query = query.where(TrainingRun.status == status)
    runs = session.exec(query.order_by(TrainingRun.created_at.desc())).all()
    return [TrainingRunRead(**r.model_dump()) for r in runs]


@router.post("/runs/batch")
def create_batch_runs(body: TrainingRunBatchCreate, session: Session = Depends(get_session)):
    batch_id = str(uuid.uuid4())
    created_ids = []
    for item in body.runs:
        run = TrainingRun(
            name=item.name,
            dataset_id=body.dataset_id,
            model_id=item.model_id,
            pipeline_id=body.pipeline_id,
            target_column=body.target_column,
            task_type=body.task_type,
            hyperparameters=json.dumps(item.hyperparameters),
            split_strategy=body.split_strategy,
            split_params=json.dumps(body.split_params),
            batch_id=batch_id,
            status="pending",
        )
        session.add(run)
        session.commit()
        session.refresh(run)
        created_ids.append(run.id)
        t = threading.Thread(target=run_training, args=(run.id,), daemon=True)
        t.start()
    return {"count": len(created_ids), "run_ids": created_ids, "batch_id": batch_id}


@router.get("/runs/batches")
def list_batches(session: Session = Depends(get_session)):
    """List all batches with summary info."""
    runs = session.exec(
        select(TrainingRun)
        .where(TrainingRun.batch_id != "")
        .order_by(TrainingRun.created_at.desc())
    ).all()

    batches: dict[str, list] = {}
    for r in runs:
        batches.setdefault(r.batch_id, []).append(r)

    result = []
    for bid, batch_runs in batches.items():
        total = len(batch_runs)
        done = sum(1 for r in batch_runs if r.status in ("completed", "failed"))
        name = batch_runs[0].name.split(" — ")[0] if " — " in batch_runs[0].name else batch_runs[0].name
        task_type = batch_runs[0].task_type
        created_at = batch_runs[0].created_at

        best_metric = None
        primary_key = "accuracy" if task_type == "classification" else "r2"
        is_lower_better = primary_key in ("log_loss", "mse", "rmse", "mae")
        for r in batch_runs:
            if r.status == "completed" and r.metrics:
                try:
                    metrics = json.loads(r.metrics)
                    val = metrics.get(primary_key)
                    if val is not None:
                        if best_metric is None:
                            best_metric = val
                        elif is_lower_better and val < best_metric:
                            best_metric = val
                        elif not is_lower_better and val > best_metric:
                            best_metric = val
                except (json.JSONDecodeError, TypeError):
                    pass

        result.append({
            "batch_id": bid,
            "name": name,
            "task_type": task_type,
            "total": total,
            "completed": done,
            "all_done": done == total,
            "best_metric": best_metric,
            "primary_key": primary_key,
            "created_at": str(created_at),
        })

    result.sort(key=lambda x: x["created_at"], reverse=True)
    return result


@router.get("/runs/batch/{batch_id}")
def get_batch_runs(batch_id: str, session: Session = Depends(get_session)):
    runs = session.exec(
        select(TrainingRun)
        .where(TrainingRun.batch_id == batch_id)
        .order_by(TrainingRun.created_at)
    ).all()
    if not runs:
        raise HTTPException(status_code=404, detail="Batch not found")
    results = [TrainingRunRead(**r.model_dump()) for r in runs]
    total = len(results)
    completed = sum(1 for r in results if r.status in ("completed", "failed"))
    return {
        "batch_id": batch_id,
        "total": total,
        "completed": completed,
        "all_done": completed == total,
        "runs": results,
    }


@router.post("/runs/compare")
def compare_runs(body: CompareRunsRequest, session: Session = Depends(get_session)):
    runs = []
    for rid in body.run_ids:
        run = session.get(TrainingRun, rid)
        if run:
            try:
                metrics = json.loads(run.metrics) if run.metrics else {}
            except (json.JSONDecodeError, TypeError):
                metrics = {}
            try:
                roc_data = json.loads(run.roc_curve_data) if run.roc_curve_data else None
            except (json.JSONDecodeError, TypeError):
                roc_data = None
            runs.append({
                "id": run.id,
                "name": run.name,
                "model_id": run.model_id,
                "task_type": run.task_type,
                "status": run.status,
                "metrics": metrics,
                "training_duration_sec": run.training_duration_sec,
                "roc_curve_data": roc_data,
            })
    return {"runs": runs}


@router.get("/runs/{run_id}", response_model=TrainingRunRead)
def get_run(run_id: int, session: Session = Depends(get_session)):
    run = session.get(TrainingRun, run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Training run not found")
    return TrainingRunRead(**run.model_dump())


@router.delete("/runs/{run_id}")
def delete_run(run_id: int, session: Session = Depends(get_session)):
    run = session.get(TrainingRun, run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Training run not found")
    cleanup_run_artifacts(run_id)
    session.delete(run)
    session.commit()
    return {"message": "Training run deleted"}
