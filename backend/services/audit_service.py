"""
services/audit_service.py

Business logic for Module 10 — Audit et Journalisation.

log_event() is the primitive other modules would eventually call after an
import/export/sync/error/modification happens. Wiring it INTO those other
modules is a separate, explicit follow-up — same "build the primitive,
don't silently wire it everywhere" boundary used for Module 9's
is_consent_active().

log_event() follows the same non-blocking-failure discipline established
in Modules 7-9: if writing the audit row itself fails for some reason
(DB hiccup, bad metadata, etc.), it must never be allowed to crash the
caller's primary action. It catches, logs to stdout/stderr via `logging`,
and returns None rather than propagating.
"""

import logging
from datetime import datetime
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from models.audit_log_model import AuditLog, AuditEventType

logger = logging.getLogger(__name__)


def log_event(
    db: Session,
    event_type: AuditEventType,
    entity_type: str,
    action: str,
    entity_id: Optional[str] = None,
    performed_by: Optional[str] = None,
    description: Optional[str] = None,
    metadata_json: Optional[Dict[str, Any]] = None,
    success: bool = True,
) -> Optional[AuditLog]:
    """
    Write a single audit log row. Never raises — failures are caught and
    logged locally so a broken audit write can't take down whatever
    primary action triggered it.

    Returns the created AuditLog, or None if the write failed.
    """
    try:
        entry = AuditLog(
            event_type=event_type,
            entity_type=entity_type,
            entity_id=entity_id,
            action=action,
            performed_by=performed_by,
            description=description,
            metadata_json=metadata_json,
            success=success,
        )
        db.add(entry)
        db.commit()
        db.refresh(entry)
        return entry
    except Exception:
        db.rollback()
        logger.exception(
            "audit_service.log_event failed for event_type=%s entity_type=%s entity_id=%s action=%s",
            event_type, entity_type, entity_id, action,
        )
        return None


def get_audit_log(db: Session, audit_id: str) -> Optional[AuditLog]:
    """Fetch a single audit log row by id."""
    return db.query(AuditLog).filter(AuditLog.id == audit_id).first()


def list_audit_logs(
    db: Session,
    event_type: Optional[AuditEventType] = None,
    entity_type: Optional[str] = None,
    entity_id: Optional[str] = None,
    performed_by: Optional[str] = None,
    success: Optional[bool] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    skip: int = 0,
    limit: int = 100,
) -> List[AuditLog]:
    """
    General-purpose filtered, paginated query over the audit log.
    All filters are optional and combine with AND. Most recent first.
    """
    query = db.query(AuditLog)

    if event_type is not None:
        query = query.filter(AuditLog.event_type == event_type)
    if entity_type is not None:
        query = query.filter(AuditLog.entity_type == entity_type)
    if entity_id is not None:
        query = query.filter(AuditLog.entity_id == entity_id)
    if performed_by is not None:
        query = query.filter(AuditLog.performed_by == performed_by)
    if success is not None:
        query = query.filter(AuditLog.success == success)
    if start_date is not None:
        query = query.filter(AuditLog.created_at >= start_date)
    if end_date is not None:
        query = query.filter(AuditLog.created_at <= end_date)

    return (
        query.order_by(AuditLog.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )


def count_audit_logs(
    db: Session,
    event_type: Optional[AuditEventType] = None,
    entity_type: Optional[str] = None,
    entity_id: Optional[str] = None,
    performed_by: Optional[str] = None,
    success: Optional[bool] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
) -> int:
    """Count matching audit logs for the same filter set as list_audit_logs (for pagination totals)."""
    query = db.query(AuditLog)

    if event_type is not None:
        query = query.filter(AuditLog.event_type == event_type)
    if entity_type is not None:
        query = query.filter(AuditLog.entity_type == entity_type)
    if entity_id is not None:
        query = query.filter(AuditLog.entity_id == entity_id)
    if performed_by is not None:
        query = query.filter(AuditLog.performed_by == performed_by)
    if success is not None:
        query = query.filter(AuditLog.success == success)
    if start_date is not None:
        query = query.filter(AuditLog.created_at >= start_date)
    if end_date is not None:
        query = query.filter(AuditLog.created_at <= end_date)

    return query.count()


def list_logs_for_entity(db: Session, entity_type: str, entity_id: str) -> List[AuditLog]:
    """Convenience wrapper: full history for one specific entity, most recent first."""
    return (
        db.query(AuditLog)
        .filter(AuditLog.entity_type == entity_type, AuditLog.entity_id == entity_id)
        .order_by(AuditLog.created_at.desc())
        .all()
    )