"""
Builds sklearn ColumnTransformer from a JSON pipeline configuration.
"""
import numpy as np
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import (
    StandardScaler, MinMaxScaler, MaxAbsScaler, RobustScaler,
    LabelEncoder, OneHotEncoder, OrdinalEncoder,
    FunctionTransformer, PowerTransformer, QuantileTransformer,
    Binarizer, PolynomialFeatures,
)
from sklearn.impute import SimpleImputer, KNNImputer
from sklearn.preprocessing import KBinsDiscretizer


def _make_transform(transform_key: str, params: dict):
    """Map a transform key + params to a sklearn transformer."""
    match transform_key:
        case "standard_scaler":
            return StandardScaler(**params)
        case "min_max_scaler":
            return MinMaxScaler(**params)
        case "max_abs_scaler":
            return MaxAbsScaler()
        case "robust_scaler":
            return RobustScaler(**params)
        case "log_transform":
            base = params.get("base", "natural")
            if base == "log2":
                fn = np.log2
            elif base == "log10":
                fn = np.log10
            else:
                fn = np.log1p
            return FunctionTransformer(fn, validate=True)
        case "power_transform":
            return PowerTransformer(**params)
        case "quantile_transform":
            return QuantileTransformer(**params, random_state=42)
        case "binarizer":
            return Binarizer(**params)
        case "kbins_discretizer":
            return KBinsDiscretizer(**params)
        case "polynomial_features":
            return PolynomialFeatures(**params)
        case "one_hot_encoding":
            drop = params.get("drop", None)
            max_categories = params.get("max_categories", None)
            return OneHotEncoder(
                drop=drop,
                max_categories=max_categories,
                sparse_output=False,
                handle_unknown="ignore",
            )
        case "label_encoding":
            order = params.get("order", None)
            if order:
                return OrdinalEncoder(
                    categories=[order],
                    handle_unknown="use_encoded_value",
                    unknown_value=-1,
                )
            return OrdinalEncoder(handle_unknown="use_encoded_value", unknown_value=-1)
        case "target_encoding":
            # sklearn does not have TargetEncoder in older versions;
            # use OrdinalEncoder as safe fallback and note the limitation
            try:
                from sklearn.preprocessing import TargetEncoder
                return TargetEncoder(smooth=params.get("smooth", "auto"))
            except ImportError:
                return OrdinalEncoder(handle_unknown="use_encoded_value", unknown_value=-1)
        case "impute_simple":
            return SimpleImputer(**params)
        case "impute_knn":
            return KNNImputer(**params)
        case "drop_column":
            return "drop"
        case "passthrough" | _:
            return "passthrough"


def build_column_transformer(steps: list[dict]) -> ColumnTransformer:
    """
    Build a ColumnTransformer from a list of step dicts.
    Each step: {column_name, transform_key, params}
    Returns a ColumnTransformer ready for fit/transform.
    """
    transformers = []
    seen_columns: dict[str, list] = {}

    for step in steps:
        col = step["column_name"]
        key = step["transform_key"]
        params = step.get("params", {})

        transformer = _make_transform(key, params)

        if col not in seen_columns:
            seen_columns[col] = []
        seen_columns[col].append(transformer)

    # For each column, chain transforms in a Pipeline if multiple
    for col, transforms in seen_columns.items():
        passthrough_only = all(t == "passthrough" for t in transforms)
        drop_only = any(t == "drop" for t in transforms)

        if drop_only:
            transformers.append((f"drop_{col}", "drop", [col]))
        elif passthrough_only:
            transformers.append((f"pass_{col}", "passthrough", [col]))
        elif len(transforms) == 1:
            transformers.append((f"transform_{col}", transforms[0], [col]))
        else:
            # Chain real transforms (skip passthrough markers)
            real = [(f"step_{i}", t) for i, t in enumerate(transforms) if t not in ("passthrough", "drop")]
            if real:
                chained = Pipeline(real) if len(real) > 1 else real[0][1]
                transformers.append((f"transform_{col}", chained, [col]))
            else:
                transformers.append((f"pass_{col}", "passthrough", [col]))

    if not transformers:
        return ColumnTransformer(transformers=[], remainder="passthrough")

    return ColumnTransformer(transformers=transformers, remainder="passthrough")


def get_feature_names(column_transformer: ColumnTransformer) -> list[str]:
    """Extract feature names from a fitted ColumnTransformer."""
    try:
        return list(column_transformer.get_feature_names_out())
    except Exception:
        return []
