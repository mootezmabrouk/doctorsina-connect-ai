"""
Module 3 - Export service layer

Two export paths, chosen by whether ExportJob.connector_id is set:

1. connector_id set -> push structured records through the Module 1
   connector's push_data() (e.g. POST to a partner REST API, INSERT into
   a partner's SQL table).
2. connector_id null -> serialize records to the job's `format`
   (CSV/Excel/XML/JSON/FHIR) and write them to target_config['output_path'].
   This covers "DOCTORSINA" exports and any ad-hoc file drop.

Source data itself is read via a raw query against DoctorSina's own
database (the same session/engine as everything else) - source_config
must include either 'query' or 'table', same convention as Module 2's
SQL connector.
"""
import os
from datetime import datetime
from typing import Optional, List, Dict, Any

from sqlalchemy import text
from sqlalchemy.orm import Session

from models.export_job import (
    ExportJob, ExportJobRun, ExportJobStatus, RunStatus, DestinationType
)
from models.connector import Connector, gen_uuid
from schemas.export_job import ExportJobCreate, ExportJobUpdate
from services.export_serializers import serialize

try:
    from plugins.registry import get_connector_instance
except ImportError:
    get_connector_instance = None


# ---------------------- CRUD ----------------------

def create_export_job(db: Session, payload: ExportJobCreate, created_by: Optional[str] = None) -> ExportJob:
    if payload.connector_id:
        connector = db.query(Connector).filter(Connector.id == payload.connector_id).first()
        if not connector:
            raise ValueError("Connector not found")
    elif payload.destination_type != DestinationType.DOCTORSINA and not payload.target_config.get("output_path"):
        # External destination with no connector must at least know where the file goes
        raise ValueError("Either connector_id or target_config['output_path'] must be provided")

    job = ExportJob(
        id=gen_uuid(),
        name=payload.name,
        description=payload.description,
        destination_type=payload.destination_type,
        format=payload.format,
        connector_id=payload.connector_id,
        source_config=payload.source_config or {},
        target_config=payload.target_config or {},
        status=ExportJobStatus.DRAFT,
        created_by=created_by,
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    return job


def get_export_job(db: Session, job_id: str) -> Optional[ExportJob]:
    return db.query(ExportJob).filter(ExportJob.id == job_id).first()


def list_export_jobs(db: Session, skip: int = 0, limit: int = 100) -> List[ExportJob]:
    return db.query(ExportJob).offset(skip).limit(limit).all()


def update_export_job(db: Session, job_id: str, payload: ExportJobUpdate) -> Optional[ExportJob]:
    job = get_export_job(db, job_id)
    if not job:
        return None
    for field, value in payload.dict(exclude_unset=True).items():
        setattr(job, field, value)
    job.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(job)
    return job


def delete_export_job(db: Session, job_id: str) -> bool:
    job = get_export_job(db, job_id)
    if not job:
        return False
    db.delete(job)
    db.commit()
    return True


def activate_export_job(db: Session, job_id: str, active: bool) -> Optional[ExportJob]:
    job = get_export_job(db, job_id)
    if not job:
        return None
    job.status = ExportJobStatus.ACTIVE if active else ExportJobStatus.DISABLED
    db.commit()
    db.refresh(job)
    return job


# ---------------------- Source data ----------------------

def _read_source_records(db: Session, source_config: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Reads records straight out of DoctorSina's own DB via the existing session."""
    query = source_config.get("query")
    table = source_config.get("table")

    if not query and not table:
        raise ValueError("source_config must include either 'query' or 'table'")
    if not query:
        query = f"SELECT * FROM {table}"

    result = db.execute(text(query))
    columns = list(result.keys())
    return [dict(zip(columns, row)) for row in result]


# ---------------------- Run execution ----------------------

def trigger_export_run(db: Session, job_id: str, triggered_by: str = "manual") -> ExportJobRun:
    job = get_export_job(db, job_id)
    if not job:
        raise ValueError("Export job not found")

    run = ExportJobRun(
        id=gen_uuid(),
        export_job_id=job.id,
        status=RunStatus.RUNNING,
        triggered_by=triggered_by,
        started_at=datetime.utcnow(),
    )
    db.add(run)
    db.commit()
    db.refresh(run)

    error_log: List[Dict[str, Any]] = []
    read_count = exported_count = failed_count = 0
    output_location = None

    try:
        records = _read_source_records(db, job.source_config or {})
        read_count = len(records)

        if job.connector_id:
            if get_connector_instance is None:
                raise RuntimeError(
                    "plugins.registry.get_connector_instance not found - "
                    "wire this up to your Module 1 plugin registry."
                )
            connector = db.query(Connector).filter(Connector.id == job.connector_id).first()
            if not connector:
                raise ValueError("Associated connector not found")

            instance = get_connector_instance(connector.type, connector.config)
            result = instance.push_data(records, job.target_config or {})
            exported_count = result.get("written", 0)
            failed_count = read_count - exported_count

        else:
            output_path = (job.target_config or {}).get("output_path")
            if not output_path:
                raise ValueError("target_config['output_path'] is required for file-based exports")

            content = serialize(records, job.format.value if hasattr(job.format, "value") else job.format)
            os.makedirs(os.path.dirname(output_path) or ".", exist_ok=True)
            with open(output_path, "wb") as f:
                f.write(content)

            output_location = output_path
            exported_count = read_count
            failed_count = 0

        run.status = RunStatus.SUCCESS if failed_count == 0 else RunStatus.PARTIAL

    except Exception as exc:
        run.status = RunStatus.FAILED
        error_log.append({"error": str(exc)})
        failed_count = read_count - exported_count

    run.finished_at = datetime.utcnow()
    run.records_read = read_count
    run.records_exported = exported_count
    run.records_failed = max(failed_count, 0)
    run.output_location = output_location
    run.error_log = error_log
    db.commit()
    db.refresh(run)

    return run


def list_job_runs(db: Session, job_id: str, skip: int = 0, limit: int = 50) -> List[ExportJobRun]:
    return (
        db.query(ExportJobRun)
        .filter(ExportJobRun.export_job_id == job_id)
        .order_by(ExportJobRun.started_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )


def get_job_run(db: Session, run_id: str) -> Optional[ExportJobRun]:
    return db.query(ExportJobRun).filter(ExportJobRun.id == run_id).first()