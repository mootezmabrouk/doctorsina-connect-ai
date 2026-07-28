"""
models/audit_log.py

Module 10 — Audit et Journalisation.

A single, append-only table capturing every notable event across the
system: imports, exports, syncs, errors, and modifications (per the
spec's "Historique complet" list). This is intentionally generic and
cross-cutting — unlike Module 9's ConsentLog (which is scoped to one
domain), AuditLog can reference any entity in the system.

Design notes:
- event_type is a real Enum: the spec names exactly 5 fixed categories
  (importations, exportations, synchronisations, erreurs, modifications)
  with real behavioral distinctions — same judgment call as
  QualitySeverity/OcrStatus/ConsentStatus in prior modules.
- entity_type is free String, not Enum — the set of entities being
  audited (Patient, Connector, ImportJob, Consent, OcrDocument, ...)
  will keep growing as modules are added, same reasoning as
  ConsentLog.scope / QualityIssue.rule_name / OcrDocument.document_type.
- entity_id is nullable — some events (e.g. a connector-wide sync error)
  aren't tied to one specific row.
- Never updated or deleted after creation — audit logs must be provable
  and immutable, same requirement as ConsentLog in Module 9.
- metadata_json uses the JSON column type (same pattern as
  PotentialDuplicate.matching_criteria in Module 6) to store arbitrary
  structured context (e.g. which fields changed, error stack info)
  without needing a rigid schema per event type.
"""

import enum
from datetime import datetime

from sqlalchemy import Column, String, Text, DateTime, Boolean, JSON, Enum as SAEnum

from database import Base
from models.connector import gen_uuid


class AuditEventType(str, enum.Enum):
    IMPORT = "import"
    EXPORT = "export"
    SYNC = "sync"
    ERROR = "error"
    MODIFICATION = "modification"


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(String, primary_key=True, default=gen_uuid)

    event_type = Column(SAEnum(AuditEventType), nullable=False, index=True)

    # Free-text, not Enum — set of audited entities grows with every module
    entity_type = Column(String(100), nullable=False, index=True)
    entity_id = Column(String, nullable=True, index=True)

    # Short free-text action label, e.g. "patient_created", "import_failed",
    # "consent_revoked" — analogous to ConsentLog.action
    action = Column(String(150), nullable=False)

    performed_by = Column(String(255), nullable=True)  # e.g. "admin:mootez", "system"
    description = Column(Text, nullable=True)  # human-readable free-text detail

    metadata_json = Column(JSON, nullable=True)  # arbitrary structured context

    success = Column(Boolean, nullable=False, default=True)

    created_at = Column(DateTime, default=datetime.utcnow, index=True)