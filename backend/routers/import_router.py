"""
Module 2 - Import endpoints
"""
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db  # adjust if your session dependency lives elsewhere
from schemas.import_job import (
    ImportJobCreate, ImportJobUpdate, ImportJobOut,
    ImportJobRunOut, TriggerImportRequest,
    ValidationRuleCreate, ValidationRuleOut,
)
from services import import_service
from services.import_scheduler import schedule_import_job, unschedule_import_job

router = APIRouter(prefix="/imports", tags=["Import"])


@router.post("/", response_model=ImportJobOut)
def create_import_job(payload: ImportJobCreate, db: Session = Depends(get_db)):
    try:
        return import_service.create_import_job(db, payload)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/", response_model=List[ImportJobOut])
def list_import_jobs(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return import_service.list_import_jobs(db, skip, limit)


@router.get("/{job_id}", response_model=ImportJobOut)
def get_import_job(job_id: str, db: Session = Depends(get_db)):
    job = import_service.get_import_job(db, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Import job not found")
    return job


@router.put("/{job_id}", response_model=ImportJobOut)
def update_import_job(job_id: str, payload: ImportJobUpdate, db: Session = Depends(get_db)):
    job = import_service.update_import_job(db, job_id, payload)
    if not job:
        raise HTTPException(status_code=404, detail="Import job not found")
    return job


@router.delete("/{job_id}")
def delete_import_job(job_id: str, db: Session = Depends(get_db)):
    unschedule_import_job(str(job_id))
    ok = import_service.delete_import_job(db, job_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Import job not found")
    return {"detail": "Import job deleted"}


@router.post("/{job_id}/activate", response_model=ImportJobOut)
def activate_import_job(job_id: str, db: Session = Depends(get_db)):
    job = import_service.activate_import_job(db, job_id, active=True)
    if not job:
        raise HTTPException(status_code=404, detail="Import job not found")
    from database import SessionLocal  # session factory for the scheduler's background thread
    schedule_import_job(job, SessionLocal)
    return job


@router.post("/{job_id}/deactivate", response_model=ImportJobOut)
def deactivate_import_job(job_id: str, db: Session = Depends(get_db)):
    job = import_service.activate_import_job(db, job_id, active=False)
    if not job:
        raise HTTPException(status_code=404, detail="Import job not found")
    unschedule_import_job(str(job_id))
    return job


@router.post("/{job_id}/run", response_model=ImportJobRunOut)
def trigger_import(job_id: str, payload: TriggerImportRequest, db: Session = Depends(get_db)):
    try:
        return import_service.trigger_import_run(db, job_id, payload.triggered_by)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/{job_id}/runs", response_model=List[ImportJobRunOut])
def list_runs(job_id: str, skip: int = 0, limit: int = 50, db: Session = Depends(get_db)):
    return import_service.list_job_runs(db, job_id, skip, limit)


@router.get("/runs/{run_id}", response_model=ImportJobRunOut)
def get_run(run_id: str, db: Session = Depends(get_db)):
    run = import_service.get_job_run(db, run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")
    return run


@router.post("/{job_id}/validation-rules", response_model=ValidationRuleOut)
def add_validation_rule(job_id: str, payload: ValidationRuleCreate, db: Session = Depends(get_db)):
    return import_service.add_validation_rule(db, job_id, payload)


@router.get("/{job_id}/validation-rules", response_model=List[ValidationRuleOut])
def list_validation_rules(job_id: str, db: Session = Depends(get_db)):
    return import_service.list_validation_rules(db, job_id)