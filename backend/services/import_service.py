"""
Module 2 - Import service layer

Assumes (matching the Module 1 plugin registry pattern):
    from plugins.registry import get_connector_instance
    connector_instance = get_connector_instance(connector.type, connector.config)
    rows = connector_instance.fetch_data(source_config: dict) -> Iterable[dict]

If your BaseConnector method is named differently (e.g. `read`, `extract`),
just rename the one call in `_read_from_connector` below.
"""
from datetime import datetime
from typing import Optional, List, Dict, Any

from sqlalchemy.orm import Session

from models.import_job import (
    ImportJob, ImportJobRun, ImportValidationRule,
    ImportJobStatus, RunStatus, ImportMode,
)
from models.connector import Connector, gen_uuid  # Module 1 model + shared id helper
from schemas.import_job import ImportJobCreate, ImportJobUpdate, ValidationRuleCreate
from services.import_validation import validate_row

try:
    from plugins.registry import get_connector_instance
except ImportError:
    get_connector_instance = None  # will raise clearly at runtime if not wired yet


# ---------------------- CRUD ----------------------

def create_import_job(db: Session, payload: ImportJobCreate, created_by: Optional[str] = None) -> ImportJob:
    connector = db.query(Connector).filter(Connector.id == payload.connector_id).first()
    if not connector:
        raise ValueError("Connector not found")

    job = ImportJob(
        id=gen_uuid(),
        name=payload.name,
        description=payload.description,
        connector_id=payload.connector_id,
        mode=payload.mode,
        status=ImportJobStatus.DRAFT,
        target_table=payload.target_table,
        source_config=payload.source_config or {},
        schedule_cron=payload.schedule_cron,
        incremental_field=payload.incremental_field,
        created_by=created_by,
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    return job


def get_import_job(db: Session, job_id: str) -> Optional[ImportJob]:
    return db.query(ImportJob).filter(ImportJob.id == job_id).first()


def list_import_jobs(db: Session, skip: int = 0, limit: int = 100) -> List[ImportJob]:
    return db.query(ImportJob).offset(skip).limit(limit).all()


def update_import_job(db: Session, job_id: str, payload: ImportJobUpdate) -> Optional[ImportJob]:
    job = get_import_job(db, job_id)
    if not job:
        return None
    for field, value in payload.dict(exclude_unset=True).items():
        setattr(job, field, value)
    job.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(job)
    return job


def delete_import_job(db: Session, job_id: str) -> bool:
    job = get_import_job(db, job_id)
    if not job:
        return False
    db.delete(job)
    db.commit()
    return True


def activate_import_job(db: Session, job_id: str, active: bool) -> Optional[ImportJob]:
    job = get_import_job(db, job_id)
    if not job:
        return None
    job.status = ImportJobStatus.ACTIVE if active else ImportJobStatus.DISABLED
    db.commit()
    db.refresh(job)
    return job


# ---------------------- Validation rules ----------------------

def add_validation_rule(db: Session, job_id: str, payload: ValidationRuleCreate) -> ImportValidationRule:
    rule = ImportValidationRule(
        id=gen_uuid(),
        import_job_id=job_id,
        field=payload.field,
        rule_type=payload.rule_type,
        rule_config=payload.rule_config or {},
        is_active=payload.is_active,
    )
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return rule


def list_validation_rules(db: Session, job_id: str) -> List[ImportValidationRule]:
    return db.query(ImportValidationRule).filter(ImportValidationRule.import_job_id == job_id).all()


# ---------------------- Run execution ----------------------

def _read_from_connector(connector: Connector, source_config: Dict[str, Any], cursor: Optional[str], cursor_field: Optional[str]):
    """
    Pulls rows from the Module 1 connector. Applies the incremental cursor
    filter if present by injecting it into the source_config that gets
    passed down to the connector plugin (each connector type interprets
    filters in its own way - SQL uses a WHERE clause, API uses a query
    param, CSV/Excel would need a full re-read + in-memory filter).
    """
    if get_connector_instance is None:
        raise RuntimeError(
            "plugins.registry.get_connector_instance not found - "
            "wire this up to your Module 1 plugin registry."
        )

    config = dict(source_config or {})
    if cursor and cursor_field:
        config["incremental_field"] = cursor_field
        config["incremental_cursor"] = cursor

    instance = get_connector_instance(connector.type, connector.config)
    return instance.fetch_data(config)


def trigger_import_run(db: Session, job_id: str, triggered_by: str = "manual") -> ImportJobRun:
    job = get_import_job(db, job_id)
    if not job:
        raise ValueError("Import job not found")

    connector = db.query(Connector).filter(Connector.id == job.connector_id).first()
    if not connector:
        raise ValueError("Associated connector not found")

    run = ImportJobRun(
        id=gen_uuid(),
        import_job_id=job.id,
        status=RunStatus.RUNNING,
        triggered_by=triggered_by,
        started_at=datetime.utcnow(),
    )
    db.add(run)
    db.commit()
    db.refresh(run)

    rules = list_validation_rules(db, job.id)
    error_log: List[Dict[str, Any]] = []
    read_count = imported_count = failed_count = skipped_count = 0
    last_cursor_value = job.incremental_cursor

    try:
        rows = _read_from_connector(
            connector,
            job.source_config,
            job.incremental_cursor if job.mode == ImportMode.INCREMENTAL else None,
            job.incremental_field,
        )

        for row in rows:
            read_count += 1
            is_valid, errors = validate_row(row, rules)

            if not is_valid:
                failed_count += 1
                error_log.append({"row": read_count, "errors": errors})
                continue

            # NOTE: actual persistence into `job.target_table` depends on your
            # target data models (e.g. Patient, Prescription...). Hook the
            # insert/upsert call in here once those models exist:
            #
            #   upsert_into_target(db, job.target_table, row)
            #
            imported_count += 1

            if job.mode == ImportMode.INCREMENTAL and job.incremental_field:
                candidate = row.get(job.incremental_field)
                if candidate is not None:
                    last_cursor_value = str(candidate)

        run.status = RunStatus.SUCCESS if failed_count == 0 else RunStatus.PARTIAL

    except Exception as exc:  # keep the run record even if the source read fails
        run.status = RunStatus.FAILED
        error_log.append({"row": None, "errors": [str(exc)]})

    run.finished_at = datetime.utcnow()
    run.records_read = read_count
    run.records_imported = imported_count
    run.records_failed = failed_count
    run.records_skipped = skipped_count
    run.error_log = error_log
    db.commit()
    db.refresh(run)

    if job.mode == ImportMode.INCREMENTAL and last_cursor_value:
        job.incremental_cursor = last_cursor_value
        db.commit()

    return run


def list_job_runs(db: Session, job_id: str, skip: int = 0, limit: int = 50) -> List[ImportJobRun]:
    return (
        db.query(ImportJobRun)
        .filter(ImportJobRun.import_job_id == job_id)
        .order_by(ImportJobRun.started_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )


def get_job_run(db: Session, run_id: str) -> Optional[ImportJobRun]:
    return db.query(ImportJobRun).filter(ImportJobRun.id == run_id).first()