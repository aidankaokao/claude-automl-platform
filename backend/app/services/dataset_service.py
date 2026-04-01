import json
from datetime import datetime
from pathlib import Path
import pandas as pd
import pyarrow as pa
import pyarrow.parquet as pq
from sqlmodel import Session, select
from fastapi import UploadFile, HTTPException

from app.models.dataset import Dataset, DatasetColumn
from app.utils.csv_parser import parse_csv, compute_column_stats
from app.utils.file_storage import get_dataset_path


async def create_dataset_from_csv(
    file: UploadFile,
    name: str,
    description: str,
    session: Session,
) -> Dataset:
    df, columns_meta = await parse_csv(file)

    dataset = Dataset(
        name=name,
        description=description,
        row_count=len(df),
    )
    session.add(dataset)
    session.flush()  # get dataset.id

    # Save as parquet
    path = get_dataset_path(dataset.id)
    path.parent.mkdir(parents=True, exist_ok=True)
    df.to_parquet(path, index=True)
    dataset.file_path = str(path)

    # Create column records
    for meta in columns_meta:
        col = DatasetColumn(
            dataset_id=dataset.id,
            **meta,
        )
        session.add(col)

    session.commit()
    session.refresh(dataset)
    return dataset


def get_dataset_or_404(dataset_id: int, session: Session) -> Dataset:
    dataset = session.get(Dataset, dataset_id)
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    return dataset


def get_dataset_columns(dataset_id: int, session: Session) -> list[DatasetColumn]:
    return list(session.exec(
        select(DatasetColumn)
        .where(DatasetColumn.dataset_id == dataset_id)
        .order_by(DatasetColumn.col_index)
    ).all())


def load_dataframe(dataset: Dataset) -> pd.DataFrame:
    path = Path(dataset.file_path)
    if not path.exists():
        raise HTTPException(status_code=500, detail="Dataset file not found on disk")
    return pd.read_parquet(path)


def get_dataset_preview(dataset: Dataset, page: int = 1, per_page: int = 50) -> dict:
    df = load_dataframe(dataset)
    total = len(df)
    start = (page - 1) * per_page
    end = start + per_page
    slice_df = df.iloc[start:end]
    records = slice_df.reset_index().rename(columns={"index": "__row_index__"}).to_dict("records")
    return {
        "data": records,
        "total": total,
        "page": page,
        "per_page": per_page,
    }


async def append_csv_to_dataset(
    file: UploadFile,
    dataset: Dataset,
    session: Session,
) -> Dataset:
    new_df, _ = await parse_csv(file)
    existing_df = load_dataframe(dataset)

    # Align columns
    combined = pd.concat([existing_df, new_df], ignore_index=True)
    path = Path(dataset.file_path)
    combined.to_parquet(path, index=True)

    dataset.row_count = len(combined)
    dataset.updated_at = datetime.utcnow()
    session.add(dataset)
    session.commit()
    session.refresh(dataset)
    return dataset


def delete_dataset_rows(
    row_indices: list[int],
    dataset: Dataset,
    session: Session,
) -> Dataset:
    df = load_dataframe(dataset)
    valid = [i for i in row_indices if 0 <= i < len(df)]
    df = df.drop(index=valid).reset_index(drop=True)

    path = Path(dataset.file_path)
    df.to_parquet(path, index=True)

    dataset.row_count = len(df)
    dataset.updated_at = datetime.utcnow()
    session.add(dataset)
    session.commit()
    session.refresh(dataset)
    return dataset


def get_column_stats(dataset: Dataset, col_name: str) -> dict:
    df = load_dataframe(dataset)
    if col_name not in df.columns:
        raise HTTPException(status_code=404, detail=f"Column '{col_name}' not found")
    return compute_column_stats(df, col_name)
