"""
routers/audit.py

API endpoints for Module 10 — Audit et Journalisation.

Read-heavy on purpose: audit logs are written by log_event() calls from
other services (once that wiring is done as a follow-up task), not
primarily through this router. The one POST endpoint exists as a manual
utility (e.g. recording a modification an admin made outside the app)
and for testing, same convenience-endpoint reasoning as Module 9's
/consents/expire-check.

There is no PUT/PATCH/DELETE here — audit rows are immutable by design.
"""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from database import get_db
from models.audit_log_model import AuditEventType
from schemas.audit_log_schema import AuditLogCreate, AuditLogOut
from services import audit_service

router = APIRouter(prefix="/audit-logs", tags=["audit"])


@router.post("", response_model=AuditLogOut)
def create_audit_log(payload: AuditLogCreate, db: Session = Depends(get_db)):
    """
    Manually record an audit event. Primarily a utility/testing endpoint —
    most audit rows are expected to come from log_event() calls made by
    other services once that integration is wired in as a follow-up.
    """
    entry = audit_service.log_event(
        db,
        event_type=payload.event_type,
        entity_type=payload.entity_type,
        entity_id=payload.entity_id,
        action=payload.action,
        performed_by=payload.performed_by,
        description=payload.description,
        metadata_json=payload.metadata_json,
        success=payload.success,
    )
    if entry is None:
        raise HTTPException(status_code=500, detail="Failed to write audit log entry.")
    return entry


@router.get("", response_model=list[AuditLogOut])
def get_audit_logs(
    event_type: Optional[AuditEventType] = None,
    entity_type: Optional[str] = None,
    entity_id: Optional[str] = None,
    performed_by: Optional[str] = None,
    success: Optional[bool] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    """General-purpose filtered, paginated audit log query."""
    return audit_service.list_audit_logs(
        db,
        event_type=event_type,
        entity_type=entity_type,
        entity_id=entity_id,
        performed_by=performed_by,
        success=success,
        start_date=start_date,
        end_date=end_date,
        skip=skip,
        limit=limit,
    )


@router.get("/{audit_id}", response_model=AuditLogOut)
def get_audit_log(audit_id: str, db: Session = Depends(get_db)):
    """Fetch a single audit log entry by id."""
    entry = audit_service.get_audit_log(db, audit_id)
    if entry is None:
        raise HTTPException(status_code=404, detail="Audit log entry not found.")
    return entry


@router.get("/entity/{entity_type}/{entity_id}", response_model=list[AuditLogOut])
def get_entity_audit_history(entity_type: str, entity_id: str, db: Session = Depends(get_db)):
    """Full audit history for one specific entity (e.g. one Patient, one Connector)."""
    return audit_service.list_logs_for_entity(db, entity_type, entity_id)