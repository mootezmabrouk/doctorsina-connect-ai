"""
Module 4 - Webhook + sync endpoints

Prefix "/sync" (not "/api/sync") - same convention as connectors/imports/exports,
since next.config.js strips "/api" before forwarding to FastAPI.
"""
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from schemas.sync_event import (
    WebhookPayload, SyncEventOut, SyncConflictOut, ResolveConflictRequest,
)
from models.sync_event import ConflictStatus
from services import sync_service

router = APIRouter(prefix="/sync", tags=["Synchronisation"])


@router.post("/webhooks/{connector_id}", response_model=SyncEventOut, status_code=202)
def receive_webhook(connector_id: str, payload: WebhookPayload, db: Session = Depends(get_db)):
    """
    Generic inbound webhook receiver. Persists the event and queues it for
    async processing - returns immediately rather than processing inline,
    so a slow/broken consumer never blocks the sender.
    """
    return sync_service.receive_webhook(db, connector_id, payload)


@router.post("/webhooks", response_model=SyncEventOut, status_code=202)
def receive_webhook_no_connector(payload: WebhookPayload, db: Session = Depends(get_db)):
    """Same as above but for sources not tied to a registered connector."""
    return sync_service.receive_webhook(db, None, payload)


@router.get("/events", response_model=List[SyncEventOut])
def list_events(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return sync_service.list_sync_events(db, skip, limit)


@router.get("/events/{event_id}", response_model=SyncEventOut)
def get_event(event_id: str, db: Session = Depends(get_db)):
    event = sync_service.get_sync_event(db, event_id)
    if not event:
        raise HTTPException(status_code=404, detail="Sync event not found")
    return event


@router.get("/conflicts", response_model=List[SyncConflictOut])
def list_conflicts(
    status: Optional[ConflictStatus] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
):
    return sync_service.list_conflicts(db, status, skip, limit)


@router.get("/conflicts/{conflict_id}", response_model=SyncConflictOut)
def get_conflict(conflict_id: str, db: Session = Depends(get_db)):
    conflict = sync_service.get_conflict(db, conflict_id)
    if not conflict:
        raise HTTPException(status_code=404, detail="Conflict not found")
    return conflict


@router.post("/conflicts/{conflict_id}/resolve", response_model=SyncConflictOut)
def resolve_conflict(conflict_id: str, payload: ResolveConflictRequest, db: Session = Depends(get_db)):
    try:
        conflict = sync_service.resolve_conflict(db, conflict_id, payload)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if not conflict:
        raise HTTPException(status_code=404, detail="Conflict not found")
    return conflict