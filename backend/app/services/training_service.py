"""
Orchestrates the full ML training cycle.
"""
import json
import time
import importlib
from datetime import datetime
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from fastapi import HTTPException
from sklearn.model_selection import train_test_split, StratifiedKFold, KFold
from sklearn.pipeline import Pipeline as SKPipeline
from sqlmodel import Session, select

from app.models.training_run import TrainingRun
from app.models.dataset import Dataset
from app.models.ml_model import MLModelRegistry
from app.models.feature_pipeline import FeaturePipeline, FeatureStep
from app.ml.pipeline_builder import build_column_transformer
from app.ml.metrics import (
    compute_classification_metrics,
    compute_regression_metrics,
    compute_confusion_matrix,
    compute_roc_curve,
    compute_learning_curves,
    compute_feature_importance,
    compute_residual_data,
)
from app.ml.custom_loader import load_custom_model
from app.utils.file_storage import get_model_artifact_path
from app.database import engine


def _load_model_instance(model_reg: MLModelRegistry, hyperparams: dict):
    """Instantiate the model class with given hyperparameters."""
    if model_reg.is_custom and model_reg.custom_file_path:
        return load_custom_model(model_reg.custom_file_path, model_reg.class_path.split(".")[-1], hyperparams)

    # Pre-built model: dynamic import
    parts = model_reg.class_path.rsplit(".", 1)
    if len(parts) != 2:
        raise HTTPException(status_code=500, detail=f"Invalid class path: {model_reg.class_path}")
    module_path, class_name = parts
    try:
        module = importlib.import_module(module_path)
        cls = getattr(module, class_name)
    except (ImportError, AttributeError) as e:
        raise HTTPException(status_code=500, detail=f"Cannot load model class: {e}")

    # Filter out params not accepted by this model
    try:
        return cls(**hyperparams)
    except TypeError:
        # Try with only default_params
        return cls()


def _build_feature_pipeline(pipeline_id: int | None, session: Session, feature_cols: list[str]):
    """Build a ColumnTransformer from the saved pipeline config or return None."""
    if pipeline_id is None:
        return None

    fp = session.get(FeaturePipeline, pipeline_id)
    if not fp:
        return None

    steps_db = list(session.exec(
        select(FeatureStep)
        .where(FeatureStep.pipeline_id == pipeline_id)
        .order_by(FeatureStep.step_order)
    ).all())

    if not steps_db:
        # Fall back to JSON config in the pipeline record
        config = json.loads(fp.config)
        steps_db_dicts = config
    else:
        steps_db_dicts = [
            {
                "column_name": s.column_name,
                "transform_key": s.transform_key,
                "params": json.loads(s.params),
            }
            for s in steps_db
        ]

    # Only include steps for columns that are in feature_cols
    steps = [s for s in steps_db_dicts if s["column_name"] in feature_cols]
    if not steps:
        return None

    return build_column_transformer(steps)


def run_training(run_id: int) -> None:
    """
    Execute a training run in a background thread with its own DB session.
    Updates the TrainingRun record with results.
    """
    with Session(engine) as session:
        _run_training_inner(run_id, session)


def _run_training_inner(run_id: int, session: Session) -> None:
    run = session.get(TrainingRun, run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Training run not found")

    run.status = "running"
    run.updated_at = datetime.utcnow()
    session.add(run)
    session.commit()

    start_time = time.time()

    try:
        # 1. Load dataset
        dataset = session.get(Dataset, run.dataset_id)
        if not dataset:
            raise ValueError("Dataset not found")

        df = pd.read_parquet(Path(dataset.file_path))
        if run.target_column not in df.columns:
            raise ValueError(f"Target column '{run.target_column}' not found in dataset")

        X = df.drop(columns=[run.target_column])
        y = df[run.target_column]
        feature_cols = list(X.columns)

        # 2. Load model registry entry
        model_reg = session.get(MLModelRegistry, run.model_id)
        if not model_reg:
            raise ValueError("Model not found in registry")

        hyperparams = json.loads(run.hyperparameters)

        # 3. Build feature pipeline (ColumnTransformer)
        col_transformer = _build_feature_pipeline(run.pipeline_id, session, feature_cols)

        # 4. Instantiate model
        estimator = _load_model_instance(model_reg, hyperparams)

        # 5. Compose full sklearn Pipeline
        if col_transformer is not None:
            full_pipeline = SKPipeline([
                ("features", col_transformer),
                ("model", estimator),
            ])
        else:
            full_pipeline = SKPipeline([("model", estimator)])

        # 6. Split data
        split_params = json.loads(run.split_params)
        task_type = run.task_type

        y_arr = np.array(y)

        if run.split_strategy == "holdout":
            test_size = split_params.get("test_size", 0.2)
            stratify = y_arr if task_type == "classification" else None
            X_train, X_test, y_train, y_test = train_test_split(
                X, y_arr, test_size=test_size, random_state=42, stratify=stratify
            )
        else:
            # For k-fold, use last fold as held-out set for visualization metrics
            n_splits = split_params.get("n_splits", 5)
            if task_type == "classification" and run.split_strategy == "stratified_kfold":
                cv = StratifiedKFold(n_splits=n_splits, shuffle=True, random_state=42)
            else:
                cv = KFold(n_splits=n_splits, shuffle=True, random_state=42)

            splits = list(cv.split(X, y_arr))
            train_idx, test_idx = splits[-1]
            X_train, X_test = X.iloc[train_idx], X.iloc[test_idx]
            y_train, y_test = y_arr[train_idx], y_arr[test_idx]

        # 7. Train
        full_pipeline.fit(X_train, y_train)

        # 8. Predict
        y_pred = full_pipeline.predict(X_test)
        y_proba = None
        if task_type == "classification" and hasattr(full_pipeline, "predict_proba"):
            try:
                y_proba = full_pipeline.predict_proba(X_test)
            except Exception:
                pass

        # 9. Compute metrics
        if task_type == "classification":
            metrics = compute_classification_metrics(y_test, y_pred, y_proba)
            cm_data = compute_confusion_matrix(y_test, y_pred)
            run.confusion_matrix = json.dumps(cm_data)

            if y_proba is not None:
                roc_data = compute_roc_curve(y_test, y_proba)
                run.roc_curve_data = json.dumps(roc_data)
        else:
            metrics = compute_regression_metrics(y_test, y_pred)
            residual = compute_residual_data(y_test, y_pred)
            run.residual_data = json.dumps(residual)

        run.metrics = json.dumps(metrics)

        # 10. Learning curves (optional, uses full data)
        try:
            lc_data = compute_learning_curves(full_pipeline, X, y_arr)
            run.learning_curve_data = json.dumps(lc_data)
        except Exception:
            pass

        # 11. Feature importance
        estimator_step = full_pipeline.named_steps.get("model", full_pipeline)
        try:
            feature_names_out = (
                full_pipeline.named_steps["features"].get_feature_names_out().tolist()
                if "features" in full_pipeline.named_steps
                else feature_cols
            )
        except Exception:
            feature_names_out = feature_cols

        fi = compute_feature_importance(estimator_step, feature_names_out, X_test, y_test)
        run.feature_importance = json.dumps(fi)

        # 12. Save model artifact
        artifact_path = get_model_artifact_path(run_id)
        artifact_path.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(full_pipeline, str(artifact_path))
        run.model_artifact_path = str(artifact_path)

        # 13. Mark complete
        run.status = "completed"

    except Exception as e:
        run.status = "failed"
        run.error_message = str(e)

    finally:
        run.training_duration_sec = round(time.time() - start_time, 2)
        run.updated_at = datetime.utcnow()
        session.add(run)
        session.commit()
