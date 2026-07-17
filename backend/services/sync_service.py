"""
Module 4 - Synchronisation Temps Réel service layer

Flow:
1. receive_webhook() - validates + persists a SyncEvent (status=pending),
   publishes it onto the queue, returns immediately (202-style, doesn't
   process synchronously).
2. A background consumer (see services/sync_worker.py) calls process_event()
   for each message it picks up off the queue.
3. process_event() checks SyncEntityState for that entity - if the incoming
   event isn't clearly newer than what we last knew, it's flagged as a
   SyncConflict instead of applied blindly.
4. resolve_conflict() lets an admin manually decide which version wins.
"""
from datetime import datetime
from typing import Optional, List

from sqlalchemy.orm import Session

from models.sync_event import (
    SyncEvent, SyncEntityState, SyncConflict,
    SyncEventStatus, ConflictStatus,
)
from models.connector import gen_uuid
from schemas.sync_event import WebhookPayload, ResolveConflictRequest

try:
    from plugins.rabbitmq_backend import RabbitMQBackend
    from plugins.queue_backend import QueueError
except ImportError:
    RabbitMQBackend = None
    QueueError = Exception

SYNC_TOPIC = "sync_events"


def get_queue_backend():
    """Single place to swap the backend later (e.g. env var -> Kafka)."""
    if RabbitMQBackend is None:
        raise RuntimeError("RabbitMQ backend not available - check plugins/rabbitmq_backend.py and pika install")
    return RabbitMQBackend()


# ---------------------- Ingestion ----------------------

def receive_webhook(db: Session, connector_id: Optional[str], payload: WebhookPayload) -> SyncEvent:
    event = SyncEvent(
        id=gen_uuid(),
        connector_id=connector_id,
        event_type=payload.event_type,
        entity_type=payload.entity_type,
        entity_external_id=payload.entity_external_id,
        payload=payload.payload,
        source_updated_at=payload.source_updated_at,
        status=SyncEventStatus.PENDING,
    )
    db.add(event)
    db.commit()
    db.refresh(event)

    try:
        backend = get_queue_backend()
        backend.publish(SYNC_TOPIC, {"sync_event_id": event.id})
    except Exception as e:
        # Event is safely persisted even if the queue is briefly down -
        # mark it failed so it's visible, but don't lose the webhook data.
        event.status = SyncEventStatus.FAILED
        event.error_message = f"Could not queue for processing: {e}"
        db.commit()

    return event


def get_sync_event(db: Session, event_id: str) -> Optional[SyncEvent]:
    return db.query(SyncEvent).filter(SyncEvent.id == event_id).first()


def list_sync_events(db: Session, skip: int = 0, limit: int = 100) -> List[SyncEvent]:
    return (
        db.query(SyncEvent)
        .order_by(SyncEvent.received_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )


# ---------------------- Processing (called by the consumer worker) ----------------------

def process_event(db: Session, event_id: str) -> None:
    event = get_sync_event(db, event_id)
    if not event:
        return  # nothing to do - event may have been deleted

    if event.status != SyncEventStatus.PENDING:
        return  # already handled (avoids double-processing on redelivery)

    try:
        existing_state = (
            db.query(SyncEntityState)
            .filter(
                SyncEntityState.entity_type == event.entity_type,
                SyncEntityState.entity_external_id == event.entity_external_id,
            )
            .first()
        )

        conflict_reason = _detect_conflict(existing_state, event)

        if conflict_reason:
            conflict = SyncConflict(
                id=gen_uuid(),
                sync_event_id=event.id,
                entity_type=event.entity_type,
                entity_external_id=event.entity_external_id,
                local_payload=existing_state.last_payload if existing_state else None,
                incoming_payload=event.payload,
                local_updated_at=existing_state.last_source_updated_at if existing_state else None,
                incoming_updated_at=event.source_updated_at,
                reason=conflict_reason,
                status=ConflictStatus.OPEN,
            )
            db.add(conflict)
            event.status = SyncEventStatus.CONFLICT
            event.processed_at = datetime.utcnow()
            db.commit()
            return

        _apply_event(db, event, existing_state)

        event.status = SyncEventStatus.PROCESSED
        event.processed_at = datetime.utcnow()
        db.commit()

    except Exception as exc:
        event.status = SyncEventStatus.FAILED
        event.error_message = str(exc)
        event.processed_at = datetime.utcnow()
        db.commit()


def _detect_conflict(existing_state: Optional[SyncEntityState], event: SyncEvent) -> Optional[str]:
    """
    Returns a human-readable reason string if this event conflicts with what
    we last knew about the entity, or None if it's safe to apply.

    MVP rule: if we have a prior state AND both events declare a
    source_updated_at, the incoming one must be strictly newer. If either
    side is missing a timestamp, we can't safely compare - fall through and
    apply (documented limitation: without reliable timestamps, out-of-order
    delivery can't be caught here).
    """
    if not existing_state:
        return None  # first time seeing this entity - nothing to conflict with

    if existing_state.last_source_updated_at is None or event.source_updated_at is None:
        return None

    if event.source_updated_at <= existing_state.last_source_updated_at:
        return (
            f"Incoming event timestamp ({event.source_updated_at}) is not newer than "
            f"the last known state ({existing_state.last_source_updated_at})"
        )

    return None


def _apply_event(db: Session, event: SyncEvent, existing_state: Optional[SyncEntityState]) -> None:
    """
    NOTE: actual persistence into a domain table (Patient, etc.) is a stub -
    those tables don't exist yet. This hook is where that write goes once
    they do. For now, we only update SyncEntityState, which is enough to
    keep conflict detection working end-to-end.
    """
    if existing_state:
        existing_state.last_payload = event.payload
        existing_state.last_source_updated_at = event.source_updated_at
        existing_state.last_synced_at = datetime.utcnow()
        existing_state.last_sync_event_id = event.id
    else:
        db.add(SyncEntityState(
            id=gen_uuid(),
            entity_type=event.entity_type,
            entity_external_id=event.entity_external_id,
            last_payload=event.payload,
            last_source_updated_at=event.source_updated_at,
            last_synced_at=datetime.utcnow(),
            last_sync_event_id=event.id,
        ))


# ---------------------- Conflicts ----------------------

def list_conflicts(db: Session, status: Optional[ConflictStatus] = None, skip: int = 0, limit: int = 100) -> List[SyncConflict]:
    query = db.query(SyncConflict)
    if status:
        query = query.filter(SyncConflict.status == status)
    return query.order_by(SyncConflict.created_at.desc()).offset(skip).limit(limit).all()


def get_conflict(db: Session, conflict_id: str) -> Optional[SyncConflict]:
    return db.query(SyncConflict).filter(SyncConflict.id == conflict_id).first()


def resolve_conflict(db: Session, conflict_id: str, payload: ResolveConflictRequest) -> Optional[SyncConflict]:
    conflict = get_conflict(db, conflict_id)
    if not conflict:
        return None

    event = get_sync_event(db, conflict.sync_event_id)

    if payload.resolution == ConflictStatus.RESOLVED_KEEP_INCOMING:
        final_payload = conflict.incoming_payload
        final_updated_at = conflict.incoming_updated_at
    elif payload.resolution == ConflictStatus.RESOLVED_KEEP_LOCAL:
        final_payload = conflict.local_payload
        final_updated_at = conflict.local_updated_at
    elif payload.resolution == ConflictStatus.RESOLVED_MANUAL:
        if payload.manual_payload is None:
            raise ValueError("manual_payload is required when resolution='resolved_manual'")
        final_payload = payload.manual_payload
        final_updated_at = datetime.utcnow()
    else:
        raise ValueError(f"Invalid resolution: {payload.resolution}")

    existing_state = (
        db.query(SyncEntityState)
        .filter(
            SyncEntityState.entity_type == conflict.entity_type,
            SyncEntityState.entity_external_id == conflict.entity_external_id,
        )
        .first()
    )
    if existing_state:
        existing_state.last_payload = final_payload
        existing_state.last_source_updated_at = final_updated_at
        existing_state.last_synced_at = datetime.utcnow()
    else:
        db.add(SyncEntityState(
            id=gen_uuid(),
            entity_type=conflict.entity_type,
            entity_external_id=conflict.entity_external_id,
            last_payload=final_payload,
            last_source_updated_at=final_updated_at,
            last_synced_at=datetime.utcnow(),
        ))

    conflict.status = payload.resolution
    conflict.resolved_by = payload.resolved_by
    conflict.resolved_at = datetime.utcnow()
    conflict.resolution_note = payload.resolution_note

    if event:
        event.status = SyncEventStatus.PROCESSED
        event.processed_at = datetime.utcnow()

    db.commit()
    db.refresh(conflict)
    return conflict