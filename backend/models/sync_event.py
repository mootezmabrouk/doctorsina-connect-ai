"""
Module 4 - Synchronisation Temps Réel
Models: SyncEvent, SyncEntityState, SyncConflict

Design note: since real domain tables (Patient, etc.) don't exist yet,
conflict detection can't compare against "the real record". Instead,
SyncEntityState tracks "the last version DoctorSina Connect AI knew about"
for each (entity_type, external_id) pair, independent of whichever domain
table eventually stores the real data. When a new event arrives for an
entity we've seen before, we compare its declared source timestamp against
what we last recorded - if it's not newer, or if two events target the same
entity in a way that suggests out-of-order/conflicting delivery, we raise a
SyncConflict instead of silently applying the write.
"""
import enum
from datetime import datetime

from sqlalchemy import Column, String, DateTime, ForeignKey, Text, Enum, JSON
from sqlalchemy.orm import relationship

from database import Base
from models.connector import gen_uuid


class SyncEventType(str, enum.Enum):
    CREATE = "create"
    UPDATE = "update"
    DELETE = "delete"


class SyncEventStatus(str, enum.Enum):
    PENDING = "pending"
    PROCESSED = "processed"
    FAILED = "failed"
    CONFLICT = "conflict"


class ConflictStatus(str, enum.Enum):
    OPEN = "open"
    RESOLVED_KEEP_LOCAL = "resolved_keep_local"
    RESOLVED_KEEP_INCOMING = "resolved_keep_incoming"
    RESOLVED_MANUAL = "resolved_manual"


class SyncEvent(Base):
    __tablename__ = "sync_events"

    id = Column(String, primary_key=True, default=gen_uuid)

    # Which Module 1 connector the webhook/stream event came from
    connector_id = Column(String, ForeignKey("connectors.id"), nullable=True)

    event_type = Column(Enum(SyncEventType), nullable=False)
    entity_type = Column(String(100), nullable=False)  # e.g. "patient", "prescription"
    entity_external_id = Column(String(255), nullable=False)  # id in the SOURCE system

    payload = Column(JSON, nullable=False, default=dict)

    # Declared by the source system in the payload (e.g. "updated_at" field);
    # used for conflict detection. Nullable since not every source provides one.
    source_updated_at = Column(DateTime, nullable=True)

    status = Column(Enum(SyncEventStatus), nullable=False, default=SyncEventStatus.PENDING)
    error_message = Column(Text, nullable=True)

    received_at = Column(DateTime, default=datetime.utcnow)
    processed_at = Column(DateTime, nullable=True)

    connector = relationship("Connector")
    conflict = relationship("SyncConflict", back_populates="sync_event", uselist=False)


class SyncEntityState(Base):
    """
    Tracks the last known synced state per (entity_type, entity_external_id),
    regardless of which domain table eventually stores the real record.
    Used purely for conflict detection.
    """
    __tablename__ = "sync_entity_states"

    id = Column(String, primary_key=True, default=gen_uuid)
    entity_type = Column(String(100), nullable=False)
    entity_external_id = Column(String(255), nullable=False)

    last_payload = Column(JSON, nullable=False, default=dict)
    last_source_updated_at = Column(DateTime, nullable=True)
    last_synced_at = Column(DateTime, default=datetime.utcnow)
    last_sync_event_id = Column(String, ForeignKey("sync_events.id"), nullable=True)


class SyncConflict(Base):
    __tablename__ = "sync_conflicts"

    id = Column(String, primary_key=True, default=gen_uuid)
    sync_event_id = Column(String, ForeignKey("sync_events.id"), nullable=False)

    entity_type = Column(String(100), nullable=False)
    entity_external_id = Column(String(255), nullable=False)

    local_payload = Column(JSON, nullable=True)   # SyncEntityState.last_payload at detection time
    incoming_payload = Column(JSON, nullable=False)  # the new event's payload

    local_updated_at = Column(DateTime, nullable=True)
    incoming_updated_at = Column(DateTime, nullable=True)

    reason = Column(Text, nullable=True)  # human-readable explanation of why this was flagged

    status = Column(Enum(ConflictStatus), nullable=False, default=ConflictStatus.OPEN)
    resolved_by = Column(String(255), nullable=True)
    resolved_at = Column(DateTime, nullable=True)
    resolution_note = Column(Text, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)

    sync_event = relationship("SyncEvent", back_populates="conflict")