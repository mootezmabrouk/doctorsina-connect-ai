"""
Module 4 - Pydantic schemas
"""
from datetime import datetime
from typing import Optional, Any, Dict

from pydantic import BaseModel, Field

from models.sync_event import SyncEventType, SyncEventStatus, ConflictStatus


class WebhookPayload(BaseModel):
    """
    Generic inbound webhook shape. Real partner systems will send their own
    formats - this is the normalized envelope we expect connectors/adapters
    to produce (or that a well-behaved partner sends directly).
    """
    event_type: SyncEventType
    entity_type: str
    entity_external_id: str
    payload: Dict[str, Any] = Field(default_factory=dict)
    source_updated_at: Optional[datetime] = None


class SyncEventOut(BaseModel):
    id: str
    connector_id: Optional[str] = None
    event_type: SyncEventType
    entity_type: str
    entity_external_id: str
    payload: Dict[str, Any]
    source_updated_at: Optional[datetime] = None
    status: SyncEventStatus
    error_message: Optional[str] = None
    received_at: datetime
    processed_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class SyncConflictOut(BaseModel):
    id: str
    sync_event_id: str
    entity_type: str
    entity_external_id: str
    local_payload: Optional[Dict[str, Any]] = None
    incoming_payload: Dict[str, Any]
    local_updated_at: Optional[datetime] = None
    incoming_updated_at: Optional[datetime] = None
    reason: Optional[str] = None
    status: ConflictStatus
    resolved_by: Optional[str] = None
    resolved_at: Optional[datetime] = None
    resolution_note: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ResolveConflictRequest(BaseModel):
    resolution: ConflictStatus  # RESOLVED_KEEP_LOCAL | RESOLVED_KEEP_INCOMING | RESOLVED_MANUAL
    resolved_by: Optional[str] = None
    resolution_note: Optional[str] = None
    manual_payload: Optional[Dict[str, Any]] = None  # used when resolution == RESOLVED_MANUAL