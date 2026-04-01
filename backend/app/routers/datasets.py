from fastapi import APIRouter, Depends, File, Form, UploadFile, Query
from sqlmodel import Session, select

from app.database import get_session
from app.models.dataset import Dataset, DatasetColumn
from app.schemas.dataset import (
    DatasetRead,
    DatasetColumnRead,
    DatasetColumnUpdate,
    DatasetCreate,
    DatasetUpdate,
    DatasetListItem,
    DeleteRowsRequest,
)
from app.services import dataset_service

router = APIRouter(prefix="/datasets", tags=["datasets"])


@router.post("", response_model=DatasetRead)
async def upload_dataset(
    file: UploadFile = File(...),
    name: str = Form(...),
    description: str = Form(default=""),
    session: Session = Depends(get_session),
):
    dataset = await dataset_service.create_dataset_from_csv(
        file=file, name=name, description=description, session=session
    )
    columns = dataset_service.get_dataset_columns(dataset.id, session)
    return DatasetRead(
        **dataset.model_dump(),
        columns=[DatasetColumnRead(**c.model_dump()) for c in columns],
    )


@router.get("", response_model=list[DatasetListItem])
def list_datasets(session: Session = Depends(get_session)):
    datasets = session.exec(select(Dataset).order_by(Dataset.created_at.desc())).all()
    result = []
    for ds in datasets:
        col_count = session.exec(
            select(DatasetColumn).where(DatasetColumn.dataset_id == ds.id)
        ).all()
        result.append(DatasetListItem(
            **ds.model_dump(),
            column_count=len(col_count),
        ))
    return result


@router.get("/{dataset_id}", response_model=DatasetRead)
def get_dataset(dataset_id: int, session: Session = Depends(get_session)):
    dataset = dataset_service.get_dataset_or_404(dataset_id, session)
    columns = dataset_service.get_dataset_columns(dataset_id, session)
    return DatasetRead(
        **dataset.model_dump(),
        columns=[DatasetColumnRead(**c.model_dump()) for c in columns],
    )


@router.get("/{dataset_id}/preview")
def preview_dataset(
    dataset_id: int,
    page: int = Query(default=1, ge=1),
    per_page: int = Query(default=50, ge=1, le=500),
    session: Session = Depends(get_session),
):
    dataset = dataset_service.get_dataset_or_404(dataset_id, session)
    return dataset_service.get_dataset_preview(dataset, page, per_page)


@router.patch("/{dataset_id}", response_model=DatasetRead)
def update_dataset(
    dataset_id: int,
    body: DatasetUpdate,
    session: Session = Depends(get_session),
):
    from datetime import datetime
    dataset = dataset_service.get_dataset_or_404(dataset_id, session)
    if body.name is not None:
        dataset.name = body.name
    if body.description is not None:
        dataset.description = body.description
    dataset.updated_at = datetime.utcnow()
    session.add(dataset)
    session.commit()
    session.refresh(dataset)
    columns = dataset_service.get_dataset_columns(dataset_id, session)
    return DatasetRead(
        **dataset.model_dump(),
        columns=[DatasetColumnRead(**c.model_dump()) for c in columns],
    )


@router.patch("/{dataset_id}/columns/{column_id}", response_model=DatasetColumnRead)
def update_column(
    dataset_id: int,
    column_id: int,
    body: DatasetColumnUpdate,
    session: Session = Depends(get_session),
):
    from fastapi import HTTPException
    dataset_service.get_dataset_or_404(dataset_id, session)
    col = session.get(DatasetColumn, column_id)
    if not col or col.dataset_id != dataset_id:
        raise HTTPException(status_code=404, detail="Column not found")
    if body.alias is not None:
        col.alias = body.alias
    if body.description is not None:
        col.description = body.description
    session.add(col)
    session.commit()
    session.refresh(col)
    return DatasetColumnRead(**col.model_dump())


@router.post("/{dataset_id}/append", response_model=DatasetRead)
async def append_dataset(
    dataset_id: int,
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
):
    dataset = dataset_service.get_dataset_or_404(dataset_id, session)
    dataset = await dataset_service.append_csv_to_dataset(file, dataset, session)
    columns = dataset_service.get_dataset_columns(dataset_id, session)
    return DatasetRead(
        **dataset.model_dump(),
        columns=[DatasetColumnRead(**c.model_dump()) for c in columns],
    )


@router.delete("/{dataset_id}/rows", response_model=DatasetRead)
def delete_rows(
    dataset_id: int,
    body: DeleteRowsRequest,
    session: Session = Depends(get_session),
):
    dataset = dataset_service.get_dataset_or_404(dataset_id, session)
    dataset = dataset_service.delete_dataset_rows(body.row_indices, dataset, session)
    columns = dataset_service.get_dataset_columns(dataset_id, session)
    return DatasetRead(
        **dataset.model_dump(),
        columns=[DatasetColumnRead(**c.model_dump()) for c in columns],
    )


@router.delete("/{dataset_id}")
def delete_dataset(dataset_id: int, session: Session = Depends(get_session)):
    from pathlib import Path
    from sqlmodel import delete as sql_delete
    dataset = dataset_service.get_dataset_or_404(dataset_id, session)
    # Delete parquet file
    if dataset.file_path:
        p = Path(dataset.file_path)
        if p.exists():
            p.unlink()
    # Delete column records
    session.exec(sql_delete(DatasetColumn).where(DatasetColumn.dataset_id == dataset_id))
    session.delete(dataset)
    session.commit()
    return {"message": "Dataset deleted"}


@router.get("/{dataset_id}/stats")
def dataset_stats(
    dataset_id: int,
    col_name: str = Query(...),
    session: Session = Depends(get_session),
):
    dataset = dataset_service.get_dataset_or_404(dataset_id, session)
    return dataset_service.get_column_stats(dataset, col_name)
