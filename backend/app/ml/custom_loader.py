"""
Load and validate user-uploaded custom model files.
Uses AST inspection only - no code execution during validation.
"""
import ast
import importlib.util
from pathlib import Path
from fastapi import HTTPException


def validate_custom_model_file(file_content: bytes, class_name: str) -> None:
    """
    Validate that the uploaded file:
    1. Is valid Python syntax
    2. Contains the declared class
    3. That class has fit() and predict() methods
    Raises HTTPException if validation fails.
    """
    try:
        tree = ast.parse(file_content)
    except SyntaxError as e:
        raise HTTPException(status_code=400, detail=f"Python syntax error: {e}")

    class_nodes = {
        node.name: node
        for node in ast.walk(tree)
        if isinstance(node, ast.ClassDef)
    }

    if class_name not in class_nodes:
        available = list(class_nodes.keys())
        raise HTTPException(
            status_code=400,
            detail=f"Class '{class_name}' not found in file. Available classes: {available}",
        )

    cls_node = class_nodes[class_name]
    methods = {
        node.name
        for node in ast.walk(cls_node)
        if isinstance(node, ast.FunctionDef)
    }

    missing = {"fit", "predict"} - methods
    if missing:
        raise HTTPException(
            status_code=400,
            detail=f"Class '{class_name}' is missing required methods: {missing}",
        )


def load_custom_model(file_path: str | Path, class_name: str, params: dict):
    """
    Dynamically import and instantiate a custom model class.
    """
    path = Path(file_path)
    if not path.exists():
        raise HTTPException(status_code=404, detail=f"Custom model file not found: {path}")

    spec = importlib.util.spec_from_file_location("custom_model_module", str(path))
    if spec is None or spec.loader is None:
        raise HTTPException(status_code=500, detail="Could not load custom model module")

    module = importlib.util.module_from_spec(spec)
    try:
        spec.loader.exec_module(module)  # type: ignore[union-attr]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error loading custom model: {e}")

    if not hasattr(module, class_name):
        raise HTTPException(status_code=500, detail=f"Class '{class_name}' not found in loaded module")

    model_class = getattr(module, class_name)
    try:
        return model_class(**params)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error instantiating model with params: {e}")
