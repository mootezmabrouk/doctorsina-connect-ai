from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import Base, engine, SessionLocal
from routers import connectors
from routers import import_router
from services.import_scheduler import start_scheduler, load_all_scheduled_jobs, shutdown_scheduler
import models  # noqa: F401
from routers import export_router



app = FastAPI(
    title="DoctorSina Connect AI - Module 1: Gestion des Connecteurs",
    version="0.1.0",
    description="Create, configure, test, activate/deactivate, version, and supervise data connectors.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(connectors.router)
app.include_router(import_router.router)


@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)

    start_scheduler()
    db = SessionLocal()
    try:
        load_all_scheduled_jobs(db, SessionLocal)
    finally:
        db.close()


@app.on_event("shutdown")
def on_shutdown():
    shutdown_scheduler()


@app.get("/health")
def health():
    return {"status": "ok"}

app.include_router(export_router.router)