import json
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select, delete as sql_delete

from app.database import get_session
from app.models.feature_pipeline import FeaturePipeline, FeatureStep
from app.schemas.feature import (
    FeaturePipelineCreate,
    FeaturePipelineRead,
    FeaturePipelineUpdate,
    TRANSFORM_CATALOG,
)
from app.services.dataset_service import get_dataset_or_404, load_dataframe
from app.ml.pipeline_builder import build_column_transformer

router = APIRouter(prefix="/features", tags=["features"])


@router.get("/transforms")
def list_transforms():
    return TRANSFORM_CATALOG


@router.post("/pipelines", response_model=FeaturePipelineRead)
def create_pipeline(
    body: FeaturePipelineCreate,
    session: Session = Depends(get_session),
):
    get_dataset_or_404(body.dataset_id, session)

    steps_dicts = [s.model_dump() for s in body.steps]
    pipeline = FeaturePipeline(
        name=body.name,
        dataset_id=body.dataset_id,
        description=body.description,
        config=json.dumps(steps_dicts),
    )
    session.add(pipeline)
    session.flush()

    for s in body.steps:
        step = FeatureStep(
            pipeline_id=pipeline.id,
            column_name=s.column_name,
            transform_key=s.transform_key,
            params=json.dumps(s.params),
            step_order=s.step_order,
        )
        session.add(step)

    session.commit()
    session.refresh(pipeline)
    return FeaturePipelineRead(**pipeline.model_dump())


@router.get("/pipelines", response_model=list[FeaturePipelineRead])
def list_pipelines(
    dataset_id: int | None = None,
    session: Session = Depends(get_session),
):
    query = select(FeaturePipeline)
    if dataset_id:
        query = query.where(FeaturePipeline.dataset_id == dataset_id)
    pipelines = session.exec(query.order_by(FeaturePipeline.created_at.desc())).all()
    return [FeaturePipelineRead(**p.model_dump()) for p in pipelines]


@router.get("/pipelines/{pipeline_id}", response_model=FeaturePipelineRead)
def get_pipeline(pipeline_id: int, session: Session = Depends(get_session)):
    p = session.get(FeaturePipeline, pipeline_id)
    if not p:
        raise HTTPException(status_code=404, detail="Pipeline not found")
    return FeaturePipelineRead(**p.model_dump())


@router.put("/pipelines/{pipeline_id}", response_model=FeaturePipelineRead)
def update_pipeline(
    pipeline_id: int,
    body: FeaturePipelineUpdate,
    session: Session = Depends(get_session),
):
    p = session.get(FeaturePipeline, pipeline_id)
    if not p:
        raise HTTPException(status_code=404, detail="Pipeline not found")

    if body.name is not None:
        p.name = body.name
    if body.description is not None:
        p.description = body.description
    if body.steps is not None:
        # Delete old steps
        session.exec(sql_delete(FeatureStep).where(FeatureStep.pipeline_id == pipeline_id))
        steps_dicts = [s.model_dump() for s in body.steps]
        p.config = json.dumps(steps_dicts)
        for s in body.steps:
            step = FeatureStep(
                pipeline_id=pipeline_id,
                column_name=s.column_name,
                transform_key=s.transform_key,
                params=json.dumps(s.params),
                step_order=s.step_order,
            )
            session.add(step)

    p.updated_at = datetime.utcnow()
    session.add(p)
    session.commit()
    session.refresh(p)
    return FeaturePipelineRead(**p.model_dump())


@router.delete("/pipelines/{pipeline_id}")
def delete_pipeline(pipeline_id: int, session: Session = Depends(get_session)):
    p = session.get(FeaturePipeline, pipeline_id)
    if not p:
        raise HTTPException(status_code=404, detail="Pipeline not found")
    session.exec(sql_delete(FeatureStep).where(FeatureStep.pipeline_id == pipeline_id))
    session.delete(p)
    session.commit()
    return {"message": "Pipeline deleted"}


@router.post("/pipelines/{pipeline_id}/preview")
def preview_pipeline(
    pipeline_id: int,
    n_rows: int = 5,
    session: Session = Depends(get_session),
):
    p = session.get(FeaturePipeline, pipeline_id)
    if not p:
        raise HTTPException(status_code=404, detail="Pipeline not found")

    dataset = get_dataset_or_404(p.dataset_id, session)
    df = load_dataframe(dataset)
    sample = df.head(max(n_rows * 2, 20))  # Extra rows in case transform drops some

    steps = json.loads(p.config)
    if not steps:
        return {"before": sample.head(n_rows).to_dict("records"), "after": sample.head(n_rows).to_dict("records")}

    before = sample.head(n_rows).to_dict("records")

    try:
        ct = build_column_transformer(steps)
        transformed = ct.fit_transform(sample)

        # Attempt to get feature names
        try:
            feature_names = ct.get_feature_names_out().tolist()
        except Exception:
            feature_names = [f"feature_{i}" for i in range(transformed.shape[1])]

        import pandas as pd
        after_df = pd.DataFrame(transformed[:n_rows], columns=feature_names)
        after = after_df.to_dict("records")
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Transform preview failed: {e}")

    return {"before": before, "after": after}
