"""
schemas/audit_log.py
"""

from datetime import datetime
from typing import Optional, Any, Dict

from pydantic import BaseModel, ConfigDict

from models.audit_log_model import AuditEventType


class AuditLogCreate(BaseModel):
    event_type: AuditEventType
    entity_type: str
    entity_id: Optional[str] = None
    action: str
    performed_by: Optional[str] = None
    description: Optional[str] = None
    metadata_json: Optional[Dict[str, Any]] = None
    success: bool = True


class AuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    event_type: AuditEventType
    entity_type: str
    entity_id: Optional[str] = None
    action: str
    performed_by: Optional[str] = None
    description: Optional[str] = None
    metadata_json: Optional[Dict[str, Any]] = None
    success: bool
    created_at: datetime