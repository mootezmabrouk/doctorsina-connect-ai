"""
routers/consent.py

API endpoints for Module 9 — Gestion des Consentements.
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from schemas.consent import ConsentCreate, ConsentLogOut, ConsentOut, ConsentRevoke
from services import consent_service

router = APIRouter(prefix="/consents", tags=["consents"])


@router.post("", response_model=ConsentOut)
def create_consent(payload: ConsentCreate, db: Session = Depends(get_db)):
    """Grant consent for a patient/scope."""
    return consent_service.grant_consent(db, payload)


@router.post("/{consent_id}/revoke", response_model=ConsentOut)
def revoke_consent(
    consent_id: str, payload: ConsentRevoke, db: Session = Depends(get_db)
):
    """
    Revoke an existing consent.

    404 if the consent doesn't exist.
    400 if the consent is already revoked or expired (no-op error, not
    silently accepted).
    """
    try:
        consent = consent_service.revoke_consent(
            db, consent_id, revoked_by=payload.revoked_by
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    if consent is None:
        raise HTTPException(status_code=404, detail="Consent not found.")

    return consent


@router.get("/patient/{patient_id}", response_model=list[ConsentOut])
def get_patient_consents(patient_id: str, db: Session = Depends(get_db)):
    """List all consents (current state) for a patient."""
    return consent_service.list_consents_for_patient(db, patient_id)


@router.get("/patient/{patient_id}/history", response_model=list[ConsentLogOut])
def get_patient_consent_history(patient_id: str, db: Session = Depends(get_db)):
    """List all ConsentLog rows for a patient — the traceability view."""
    return consent_service.list_consent_logs_for_patient(db, patient_id)


@router.get("/patient/{patient_id}/check")
def check_patient_consent(
    patient_id: str, scope: str, db: Session = Depends(get_db)
):
    """
    Convenience endpoint wrapping is_consent_active. This is what other
    modules (or a future frontend) would call before doing something
    consent-gated.
    """
    active = consent_service.is_consent_active(db, patient_id, scope)
    return {"scope": scope, "active": active}


@router.post("/expire-check")
def expire_check(db: Session = Depends(get_db)):
    """
    Manually trigger mark_expired_consents. Admin/cron-adjacent utility
    endpoint, not patient-facing.
    """
    count = consent_service.mark_expired_consents(db)
    return {"expired_count": count}