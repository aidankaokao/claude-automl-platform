from datetime import datetime
from pydantic import BaseModel


class FeatureStepConfig(BaseModel):
    column_name: str
    transform_key: str
    params: dict = {}
    step_order: int = 0


class FeaturePipelineCreate(BaseModel):
    name: str
    dataset_id: int
    description: str = ""
    steps: list[FeatureStepConfig] = []


class FeaturePipelineUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    steps: list[FeatureStepConfig] | None = None


class FeaturePipelineRead(BaseModel):
    id: int
    name: str
    dataset_id: int
    description: str
    config: str  # JSON
    created_at: datetime
    updated_at: datetime


class PreviewRequest(BaseModel):
    n_rows: int = 5


TRANSFORM_CATALOG = [
    {"key": "standard_scaler", "name": "Standardization (Z-score)", "applies_to": ["numeric"],
     "description": "Scale to zero mean and unit variance.",
     "params": [
         {"name": "with_mean", "type": "bool", "default": True},
         {"name": "with_std", "type": "bool", "default": True},
     ]},
    {"key": "min_max_scaler", "name": "Min-Max Normalization", "applies_to": ["numeric"],
     "description": "Scale to [0, 1] range (or custom range).",
     "params": [
         {"name": "feature_range_min", "type": "float", "default": 0.0},
         {"name": "feature_range_max", "type": "float", "default": 1.0},
     ]},
    {"key": "max_abs_scaler", "name": "Max Absolute Scaling", "applies_to": ["numeric"],
     "description": "Scale by maximum absolute value. Does not shift data.",
     "params": []},
    {"key": "robust_scaler", "name": "Robust Scaler (IQR)", "applies_to": ["numeric"],
     "description": "Scale using median and IQR. Robust to outliers.",
     "params": [
         {"name": "quantile_range_low", "type": "float", "default": 25.0},
         {"name": "quantile_range_high", "type": "float", "default": 75.0},
     ]},
    {"key": "log_transform", "name": "Log Transform", "applies_to": ["numeric"],
     "description": "Apply log transform. Best for right-skewed distributions.",
     "params": [
         {"name": "base", "type": "select", "default": "natural", "options": ["natural", "log2", "log10"]},
     ]},
    {"key": "power_transform", "name": "Power Transform (Yeo-Johnson)", "applies_to": ["numeric"],
     "description": "Make data more Gaussian-like.",
     "params": [
         {"name": "method", "type": "select", "default": "yeo-johnson", "options": ["yeo-johnson", "box-cox"]},
     ]},
    {"key": "quantile_transform", "name": "Quantile Transform", "applies_to": ["numeric"],
     "description": "Map to uniform or normal distribution.",
     "params": [
         {"name": "output_distribution", "type": "select", "default": "uniform", "options": ["uniform", "normal"]},
         {"name": "n_quantiles", "type": "int", "default": 1000, "min": 10, "max": 10000},
     ]},
    {"key": "binarizer", "name": "Binarize", "applies_to": ["numeric"],
     "description": "Threshold feature values to 0 or 1.",
     "params": [
         {"name": "threshold", "type": "float", "default": 0.0},
     ]},
    {"key": "kbins_discretizer", "name": "Binning / Discretization", "applies_to": ["numeric"],
     "description": "Discretize continuous feature into bins.",
     "params": [
         {"name": "n_bins", "type": "int", "default": 5, "min": 2, "max": 100},
         {"name": "strategy", "type": "select", "default": "quantile", "options": ["uniform", "quantile", "kmeans"]},
         {"name": "encode", "type": "select", "default": "ordinal", "options": ["ordinal", "onehot"]},
     ]},
    {"key": "polynomial_features", "name": "Polynomial Features", "applies_to": ["numeric"],
     "description": "Generate polynomial and interaction features.",
     "params": [
         {"name": "degree", "type": "int", "default": 2, "min": 2, "max": 5},
         {"name": "interaction_only", "type": "bool", "default": False},
     ]},
    {"key": "one_hot_encoding", "name": "One-Hot Encoding", "applies_to": ["categorical"],
     "description": "Create binary columns for each category.",
     "params": [
         {"name": "drop", "type": "select", "default": "none", "options": ["none", "first"]},
         {"name": "max_categories", "type": "int_or_null", "default": None},
     ]},
    {"key": "label_encoding", "name": "Label / Ordinal Encoding", "applies_to": ["categorical"],
     "description": "Encode categories as integers.",
     "params": []},
    {"key": "target_encoding", "name": "Target Encoding", "applies_to": ["categorical"],
     "description": "Encode categories using target mean.",
     "params": [
         {"name": "smooth", "type": "float", "default": "auto"},
     ]},
    {"key": "impute_simple", "name": "Simple Imputation", "applies_to": ["numeric", "categorical"],
     "description": "Fill missing values with mean/median/mode/constant.",
     "params": [
         {"name": "strategy", "type": "select", "default": "mean", "options": ["mean", "median", "most_frequent", "constant"]},
         {"name": "fill_value", "type": "str", "default": ""},
     ]},
    {"key": "impute_knn", "name": "KNN Imputation", "applies_to": ["numeric"],
     "description": "Fill missing values using k nearest neighbors.",
     "params": [
         {"name": "n_neighbors", "type": "int", "default": 5, "min": 1, "max": 50},
     ]},
    {"key": "drop_column", "name": "Drop Column", "applies_to": ["numeric", "categorical", "datetime", "text", "id"],
     "description": "Exclude this column from training.",
     "params": []},
    {"key": "passthrough", "name": "Keep As-Is", "applies_to": ["numeric", "categorical", "datetime", "text", "id"],
     "description": "Pass column through without transformation.",
     "params": []},
]
