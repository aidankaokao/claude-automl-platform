import io
import json
import pandas as pd
import numpy as np
from fastapi import UploadFile


def infer_role(series: pd.Series) -> str:
    """Infer the semantic role of a column."""
    dtype = series.dtype
    n = len(series)
    unique = series.nunique()

    if pd.api.types.is_datetime64_any_dtype(dtype):
        return "datetime"
    if pd.api.types.is_bool_dtype(dtype):
        return "categorical"
    if pd.api.types.is_numeric_dtype(dtype):
        # Low cardinality numeric -> categorical
        if unique <= 20 and n >= 100:
            return "categorical"
        # Column name hints it's an identifier
        name_lower = series.name.lower()
        if any(kw in name_lower for kw in ["id", "index", "key", "code"]) and unique == n:
            return "id"
        return "numeric"
    if pd.api.types.is_object_dtype(dtype):
        # Try parsing as datetime
        try:
            pd.to_datetime(series.dropna().head(5))
            return "datetime"
        except Exception:
            pass
        # High cardinality string -> text
        if unique / max(n, 1) > 0.8:
            return "text"
        return "categorical"
    return "categorical"


def get_dtype_str(dtype) -> str:
    """Convert pandas dtype to string name."""
    if pd.api.types.is_integer_dtype(dtype):
        return "int64"
    if pd.api.types.is_float_dtype(dtype):
        return "float64"
    if pd.api.types.is_bool_dtype(dtype):
        return "bool"
    if pd.api.types.is_datetime64_any_dtype(dtype):
        return "datetime64"
    return "object"


async def parse_csv(file: UploadFile) -> tuple[pd.DataFrame, list[dict]]:
    """
    Parse uploaded CSV file.
    Returns (dataframe, list of column metadata dicts).
    """
    content = await file.read()
    df = pd.read_csv(
        io.BytesIO(content),
        low_memory=False,
    )

    columns = []
    for idx, col_name in enumerate(df.columns):
        series = df[col_name]
        null_count = int(series.isna().sum())
        unique_count = int(series.nunique())

        # Sample values (non-null)
        sample = series.dropna().head(5).tolist()
        try:
            sample_json = json.dumps([str(v) for v in sample])
        except Exception:
            sample_json = "[]"

        columns.append({
            "name": col_name,
            "dtype": get_dtype_str(series.dtype),
            "inferred_role": infer_role(series),
            "null_count": null_count,
            "unique_count": unique_count,
            "sample_values": sample_json,
            "col_index": idx,
        })

    return df, columns


def compute_column_stats(df: pd.DataFrame, col_name: str) -> dict:
    """Compute descriptive statistics for a column."""
    series = df[col_name]
    stats: dict = {
        "name": col_name,
        "dtype": get_dtype_str(series.dtype),
        "null_count": int(series.isna().sum()),
        "unique_count": int(series.nunique()),
        "total_count": len(series),
    }

    if pd.api.types.is_numeric_dtype(series.dtype):
        desc = series.describe()
        stats.update({
            "min": float(desc["min"]) if not np.isnan(desc["min"]) else None,
            "max": float(desc["max"]) if not np.isnan(desc["max"]) else None,
            "mean": float(desc["mean"]) if not np.isnan(desc["mean"]) else None,
            "std": float(desc["std"]) if not np.isnan(desc["std"]) else None,
            "q25": float(desc["25%"]) if not np.isnan(desc["25%"]) else None,
            "median": float(desc["50%"]) if not np.isnan(desc["50%"]) else None,
            "q75": float(desc["75%"]) if not np.isnan(desc["75%"]) else None,
        })
    else:
        top_values = series.value_counts().head(10).to_dict()
        stats["top_values"] = {str(k): int(v) for k, v in top_values.items()}

    return stats
