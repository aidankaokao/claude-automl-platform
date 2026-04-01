from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.database import create_db_and_tables


def ensure_storage_dirs() -> None:
    for d in [
        settings.STORAGE_DIR,
        settings.DATASETS_DIR,
        settings.MODELS_DIR,
        settings.EXPORTS_DIR,
        settings.UPLOADS_DIR,
        settings.CUSTOM_MODELS_DIR,
    ]:
        d.mkdir(parents=True, exist_ok=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    ensure_storage_dirs()
    create_db_and_tables()
    yield


app = FastAPI(
    title=settings.APP_TITLE,
    version=settings.APP_VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "version": settings.APP_VERSION}


from app.routers import datasets, features, models, training, export, tutorial
from app.routers import settings as settings_router

app.include_router(datasets.router, prefix="/api")
app.include_router(features.router, prefix="/api")
app.include_router(models.router, prefix="/api")
app.include_router(training.router, prefix="/api")
app.include_router(export.router, prefix="/api")
app.include_router(tutorial.router, prefix="/api")
app.include_router(settings_router.router, prefix="/api")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
