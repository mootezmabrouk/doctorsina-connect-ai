from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import Base, engine, SessionLocal
from routers import connectors
from routers import import_router
from routers import export_router
from routers import sync_router
from routers import mapping_router
from routers import patients
from routers import duplicates
from routers import quality 
from routers import ocr
from routers import consent
from routers import audit
from services.import_scheduler import start_scheduler, load_all_scheduled_jobs, shutdown_scheduler
from services.sync_worker import start_sync_worker, stop_sync_worker
import models  # noqa: F401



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
app.include_router(export_router.router)
app.include_router(sync_router.router)
app.include_router(mapping_router.router)
app.include_router(patients.router)
app.include_router(duplicates.router)
app.include_router(quality.router)
app.include_router(ocr.router)
app.include_router(consent.router)
app.include_router(audit.router)
@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)

    start_scheduler()
    db = SessionLocal()
    try:
        load_all_scheduled_jobs(db, SessionLocal)
    finally:
        db.close()

    start_sync_worker(SessionLocal)


@app.on_event("shutdown")
def on_shutdown():
    shutdown_scheduler()
    stop_sync_worker()


@app.get("/health")
def health():
    return {"status": "ok"}