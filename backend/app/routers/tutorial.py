import json
from pathlib import Path
from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/tutorial", tags=["tutorial"])

TUTORIAL_FILE = Path(__file__).parent.parent / "data" / "tutorial.json"


@router.get("")
def get_tutorial():
    if not TUTORIAL_FILE.exists():
        raise HTTPException(status_code=404, detail="Tutorial file not found")
    with open(TUTORIAL_FILE, "r", encoding="utf-8") as f:
        return json.load(f)
