"""
services/consent_service.py

Business logic for Module 9 — Gestion des Consentements.

Two tables involved:
- Consent: current-state row per (patient_id, scope) grant/revoke cycle.
- ConsentLog: append-only audit trail, one row per state-change action.

Design notes (see implementation plan for full rationale):
- Granting consent for a (patient, scope) that was previously revoked creates
  a NEW Consent row rather than reactivating the old one.
- Expiration is computed lazily at read time in `is_consent_active`; it is
  only persisted to the DB when `mark_expired_consents` is explicitly called.
- Every grant/revoke/expire action writes exactly one ConsentLog row.
"""

from datetime import datetime
from typing import List, Optional

from sqlalchemy.orm import Session

from models.consent import Consent, ConsentLog, ConsentStatus
from schemas.consent import ConsentCreate


def _write_log(
    db: Session,
    consent: Consent,
    action: str,
    performed_by: Optional[str],
) -> ConsentLog:
    """Create and persist a single append-only ConsentLog row for `consent`."""
    log = ConsentLog(
        consent_id=consent.id,
        patient_id=consent.patient_id,
        action=action,
        performed_by=performed_by,
        scope=consent.scope,
    )
    db.add(log)
    return log


def grant_consent(db: Session, payload: ConsentCreate) -> Consent:
    """
    Create a new Consent row with status=GRANTED and write the corresponding
    "granted" ConsentLog row.

    If a Consent already exists for this (patient_id, scope) — granted,
    revoked, or expired — this still creates a brand new row. Each
    grant/revoke cycle is its own distinct, permanent record.
    """
    consent = Consent(
        patient_id=payload.patient_id,
        scope=payload.scope,
        status=ConsentStatus.GRANTED,
        granted_at=datetime.utcnow(),
        granted_by=payload.granted_by,
        expires_at=payload.expires_at,
        notes=payload.notes,
    )
    db.add(consent)
    db.flush()  # populate consent.id before it's referenced by the log row

    _write_log(db, consent, action="granted", performed_by=payload.granted_by)

    db.commit()
    db.refresh(consent)
    return consent


def revoke_consent(
    db: Session, consent_id: str, revoked_by: Optional[str] = None
) -> Optional[Consent]:
    """
    Revoke a Consent row by id.

    Returns:
        - The updated Consent on success.
        - None if no Consent with this id exists (router maps this to 404).

    Raises:
        - ValueError if the Consent exists but is not currently active
          (already REVOKED, or GRANTED-but-expired) — router maps this to 400.
          Revoking an already-inactive consent is a no-op error, not a
          silent success.
    """
    consent = db.query(Consent).filter(Consent.id == consent_id).first()
    if consent is None:
        return None

    if consent.status != ConsentStatus.GRANTED:
        raise ValueError(f"Consent {consent_id} is already {consent.status.value}, cannot revoke.")

    if consent.expires_at is not None and consent.expires_at < datetime.utcnow():
        raise ValueError(f"Consent {consent_id} has already expired, cannot revoke.")

    consent.status = ConsentStatus.REVOKED
    consent.revoked_at = datetime.utcnow()
    consent.revoked_by = revoked_by

    _write_log(db, consent, action="revoked", performed_by=revoked_by)

    db.commit()
    db.refresh(consent)
    return consent


def is_consent_active(db: Session, patient_id: str, scope: str) -> bool:
    """
    Read-only check: is there an active consent for this patient/scope?

    Active means status == GRANTED and (expires_at is None or expires_at
    is in the future). This is computed at read time and does NOT mutate
    the DB — a GRANTED-but-expired row is reported inactive here even if
    `mark_expired_consents` has never been run against it.

    If multiple GRANTED rows exist for the same (patient_id, scope) — which
    can happen after a revoke-then-regrant cycle — the most recently
    granted one determines the answer.
    """
    consent = (
        db.query(Consent)
        .filter(
            Consent.patient_id == patient_id,
            Consent.scope == scope,
            Consent.status == ConsentStatus.GRANTED,
        )
        .order_by(Consent.granted_at.desc())
        .first()
    )

    if consent is None:
        return False

    if consent.expires_at is not None and consent.expires_at < datetime.utcnow():
        return False

    return True


def mark_expired_consents(db: Session) -> int:
    """
    Find all Consent rows with status=GRANTED and expires_at in the past,
    flip them to status=EXPIRED, and write one ConsentLog row (action=
    "expired") per row updated.

    Called on-demand (via the /consents/expire-check endpoint or lazily
    from list_consents_for_patient), not via a scheduler.

    Returns:
        Count of rows newly marked as expired.
    """
    now = datetime.utcnow()

    expired_consents = (
        db.query(Consent)
        .filter(
            Consent.status == ConsentStatus.GRANTED,
            Consent.expires_at.isnot(None),
            Consent.expires_at < now,
        )
        .all()
    )

    for consent in expired_consents:
        consent.status = ConsentStatus.EXPIRED
        _write_log(db, consent, action="expired", performed_by=None)

    db.commit()
    return len(expired_consents)


def list_consents_for_patient(db: Session, patient_id: str) -> List[Consent]:
    """
    Current-state view ("Historique"): all Consent rows for a patient,
    across all scopes and grant/revoke cycles, most recent first.

    Lazily runs mark_expired_consents first so the returned statuses are
    up to date, per the design decision to avoid a scheduler.
    """
    mark_expired_consents(db)

    return (
        db.query(Consent)
        .filter(Consent.patient_id == patient_id)
        .order_by(Consent.granted_at.desc())
        .all()
    )


def list_consent_logs_for_patient(db: Session, patient_id: str) -> List[ConsentLog]:
    """
    Traceability view ("Traçabilité"): the full append-only audit log of
    every grant/revoke/expire action for a patient, most recent first.
    """
    return (
        db.query(ConsentLog)
        .filter(ConsentLog.patient_id == patient_id)
        .order_by(ConsentLog.created_at.desc())
        .all()
    )