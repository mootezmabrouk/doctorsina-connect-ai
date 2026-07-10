"""
Module 3 - Export endpoints

Prefix is "/exports" (not "/api/exports") - matches the same convention as
Module 1's "/connectors" and Module 2's "/imports", since next.config.js's
rewrite strips "/api" before forwarding to FastAPI:
    frontend fetch("/api/exports")  ->  rewrite  ->  http://127.0.0.1:8000/exports
"""
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from schemas.export_job import (
    ExportJobCreate, ExportJobUpdate, ExportJobOut,
    ExportJobRunOut, TriggerExportRequest,
)
from services import export_service

router = APIRouter(prefix="/exports", tags=["Export"])


@router.post("/", response_model=ExportJobOut)
def create_export_job(payload: ExportJobCreate, db: Session = Depends(get_db)):
    try:
        return export_service.create_export_job(db, payload)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/", response_model=List[ExportJobOut])
def list_export_jobs(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return export_service.list_export_jobs(db, skip, limit)


@router.get("/{job_id}", response_model=ExportJobOut)
def get_export_job(job_id: str, db: Session = Depends(get_db)):
    job = export_service.get_export_job(db, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Export job not found")
    return job


@router.put("/{job_id}", response_model=ExportJobOut)
def update_export_job(job_id: str, payload: ExportJobUpdate, db: Session = Depends(get_db)):
    job = export_service.update_export_job(db, job_id, payload)
    if not job:
        raise HTTPException(status_code=404, detail="Export job not found")
    return job


@router.delete("/{job_id}")
def delete_export_job(job_id: str, db: Session = Depends(get_db)):
    ok = export_service.delete_export_job(db, job_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Export job not found")
    return {"detail": "Export job deleted"}


@router.post("/{job_id}/activate", response_model=ExportJobOut)
def activate_export_job(job_id: str, db: Session = Depends(get_db)):
    job = export_service.activate_export_job(db, job_id, active=True)
    if not job:
        raise HTTPException(status_code=404, detail="Export job not found")
    return job


@router.post("/{job_id}/deactivate", response_model=ExportJobOut)
def deactivate_export_job(job_id: str, db: Session = Depends(get_db)):
    job = export_service.activate_export_job(db, job_id, active=False)
    if not job:
        raise HTTPException(status_code=404, detail="Export job not found")
    return job


@router.post("/{job_id}/run", response_model=ExportJobRunOut)
def trigger_export(job_id: str, payload: TriggerExportRequest, db: Session = Depends(get_db)):
    try:
        return export_service.trigger_export_run(db, job_id, payload.triggered_by)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/{job_id}/runs", response_model=List[ExportJobRunOut])
def list_runs(job_id: str, skip: int = 0, limit: int = 50, db: Session = Depends(get_db)):
    return export_service.list_job_runs(db, job_id, skip, limit)


@router.get("/runs/{run_id}", response_model=ExportJobRunOut)
def get_run(run_id: str, db: Session = Depends(get_db)):
    run = export_service.get_job_run(db, run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")
    return run