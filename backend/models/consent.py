import enum
from datetime import datetime
from sqlalchemy import Column, String, Text, DateTime, ForeignKey, Enum as SAEnum
from database import Base
from models.connector import gen_uuid


class ConsentStatus(str, enum.Enum):
    GRANTED = "granted"
    REVOKED = "revoked"
    EXPIRED = "expired"


class Consent(Base):
    """Current-state table: one row per (patient, scope) representing the latest consent decision."""
    __tablename__ = "consents"

    id = Column(String, primary_key=True, default=gen_uuid)

    patient_id = Column(String, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)

    # Free-text, not Enum — set of purposes will grow as more modules/integrations are added
    scope = Column(String(100), nullable=False, index=True)

    status = Column(SAEnum(ConsentStatus), nullable=False, default=ConsentStatus.GRANTED, index=True)

    granted_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    granted_by = Column(String(255), nullable=True)  # e.g. "patient", "admin:mootez"

    revoked_at = Column(DateTime, nullable=True)
    revoked_by = Column(String(255), nullable=True)

    expires_at = Column(DateTime, nullable=True)  # optional; null = no expiration

    notes = Column(Text, nullable=True)  # free-text context, e.g. "consent given during onboarding call"

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class ConsentLog(Base):
    """Append-only event log — one row per state-change action. Never updated or deleted, per RGPD traceability requirement."""
    __tablename__ = "consent_logs"

    id = Column(String, primary_key=True, default=gen_uuid)

    consent_id = Column(String, ForeignKey("consents.id", ondelete="CASCADE"), nullable=False, index=True)
    patient_id = Column(String, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)

    action = Column(String(50), nullable=False)  # "granted", "revoked", "expired"
    performed_by = Column(String(255), nullable=True)
    scope = Column(String(100), nullable=False)  # duplicated from Consent at time of action, for a stable historical record independent of later changes

    created_at = Column(DateTime, default=datetime.utcnow)