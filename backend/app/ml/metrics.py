"""
Compute ML metrics and visualization data.
"""
import json
import numpy as np
import pandas as pd
from sklearn.metrics import (
    # Classification
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
    log_loss,
    confusion_matrix,
    roc_curve,
    # Regression
    mean_squared_error,
    mean_absolute_error,
    r2_score,
    explained_variance_score,
    max_error,
)
from sklearn.model_selection import learning_curve
from sklearn.inspection import permutation_importance


def _safe_float(val) -> float | None:
    try:
        v = float(val)
        return None if np.isnan(v) or np.isinf(v) else v
    except Exception:
        return None


def compute_classification_metrics(
    y_true, y_pred, y_proba=None, labels=None
) -> dict:
    metrics = {
        "accuracy": _safe_float(accuracy_score(y_true, y_pred)),
        "precision_macro": _safe_float(precision_score(y_true, y_pred, average="macro", zero_division=0)),
        "recall_macro": _safe_float(recall_score(y_true, y_pred, average="macro", zero_division=0)),
        "f1_macro": _safe_float(f1_score(y_true, y_pred, average="macro", zero_division=0)),
        "precision_weighted": _safe_float(precision_score(y_true, y_pred, average="weighted", zero_division=0)),
        "recall_weighted": _safe_float(recall_score(y_true, y_pred, average="weighted", zero_division=0)),
        "f1_weighted": _safe_float(f1_score(y_true, y_pred, average="weighted", zero_division=0)),
    }
    if y_proba is not None:
        try:
            n_classes = len(np.unique(y_true))
            if n_classes == 2:
                metrics["roc_auc"] = _safe_float(roc_auc_score(y_true, y_proba[:, 1]))
            else:
                metrics["roc_auc"] = _safe_float(
                    roc_auc_score(y_true, y_proba, multi_class="ovr", average="macro")
                )
            metrics["log_loss"] = _safe_float(log_loss(y_true, y_proba))
        except Exception:
            pass
    return metrics


def compute_regression_metrics(y_true, y_pred) -> dict:
    mse = mean_squared_error(y_true, y_pred)
    return {
        "mse": _safe_float(mse),
        "rmse": _safe_float(np.sqrt(mse)),
        "mae": _safe_float(mean_absolute_error(y_true, y_pred)),
        "r2": _safe_float(r2_score(y_true, y_pred)),
        "explained_variance": _safe_float(explained_variance_score(y_true, y_pred)),
        "max_error": _safe_float(max_error(y_true, y_pred)),
    }


def compute_confusion_matrix(y_true, y_pred) -> dict:
    labels = sorted(list(set(np.unique(y_true)) | set(np.unique(y_pred))))
    cm = confusion_matrix(y_true, y_pred, labels=labels)
    return {
        "matrix": cm.tolist(),
        "labels": [str(l) for l in labels],
    }


def compute_roc_curve(y_true, y_proba, class_labels=None) -> dict:
    """Returns ROC curve data for binary or multiclass (one-vs-rest)."""
    classes = np.unique(y_true)

    if len(classes) == 2:
        fpr, tpr, thresholds = roc_curve(y_true, y_proba[:, 1])
        return {
            "curves": [{
                "label": str(classes[1]),
                "fpr": [round(float(x), 4) for x in fpr],
                "tpr": [round(float(x), 4) for x in tpr],
            }]
        }
    else:
        # One-vs-rest
        curves = []
        le_classes = list(classes)
        for i, cls in enumerate(le_classes):
            binary_true = (np.array(y_true) == cls).astype(int)
            try:
                fpr, tpr, _ = roc_curve(binary_true, y_proba[:, i])
                curves.append({
                    "label": str(cls),
                    "fpr": [round(float(x), 4) for x in fpr],
                    "tpr": [round(float(x), 4) for x in tpr],
                })
            except Exception:
                pass
        return {"curves": curves}


def compute_learning_curves(pipeline, X, y, cv: int = 5, n_points: int = 5) -> dict:
    """Compute learning curve data (fits multiple times - can be slow)."""
    try:
        train_sizes_abs, train_scores, val_scores = learning_curve(
            pipeline, X, y,
            cv=cv,
            n_jobs=-1,
            train_sizes=np.linspace(0.1, 1.0, n_points),
            scoring=None,  # use estimator default
        )
        return {
            "train_sizes": train_sizes_abs.tolist(),
            "train_scores_mean": np.mean(train_scores, axis=1).tolist(),
            "train_scores_std": np.std(train_scores, axis=1).tolist(),
            "val_scores_mean": np.mean(val_scores, axis=1).tolist(),
            "val_scores_std": np.std(val_scores, axis=1).tolist(),
        }
    except Exception as e:
        return {"error": str(e)}


def compute_feature_importance(model, feature_names: list[str], X_test=None, y_test=None) -> dict:
    """Extract feature importance from model, fallback to permutation importance."""
    importances = None
    method = None

    # Try direct attribute
    if hasattr(model, "feature_importances_"):
        importances = model.feature_importances_
        method = "feature_importances"
    elif hasattr(model, "coef_"):
        coef = model.coef_
        if coef.ndim > 1:
            importances = np.abs(coef).mean(axis=0)
        else:
            importances = np.abs(coef)
        method = "coef"

    # Fallback: permutation importance
    if importances is None and X_test is not None and y_test is not None:
        try:
            result = permutation_importance(model, X_test, y_test, n_repeats=5, random_state=42, n_jobs=-1)
            importances = result.importances_mean
            method = "permutation"
        except Exception:
            pass

    if importances is None:
        return {"feature_names": [], "importances": [], "method": "none"}

    # Align with feature_names
    n = min(len(importances), len(feature_names))
    pairs = sorted(
        zip(feature_names[:n], importances[:n].tolist()),
        key=lambda x: abs(x[1]),
        reverse=True,
    )
    top20 = pairs[:20]

    return {
        "feature_names": [p[0] for p in top20],
        "importances": [round(p[1], 6) for p in top20],
        "method": method,
    }


def compute_residual_data(y_true, y_pred, max_points: int = 500) -> dict:
    """Return predicted vs actual data for residual plot."""
    y_true_arr = np.array(y_true, dtype=float)
    y_pred_arr = np.array(y_pred, dtype=float)

    if len(y_true_arr) > max_points:
        idx = np.random.choice(len(y_true_arr), max_points, replace=False)
        y_true_arr = y_true_arr[idx]
        y_pred_arr = y_pred_arr[idx]

    return {
        "y_true": [round(float(x), 4) for x in y_true_arr],
        "y_pred": [round(float(x), 4) for x in y_pred_arr],
    }
