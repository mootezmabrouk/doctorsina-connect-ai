from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict
from models.consent import ConsentStatus


class ConsentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    patient_id: str
    scope: str
    status: ConsentStatus
    granted_at: datetime
    granted_by: Optional[str] = None
    revoked_at: Optional[datetime] = None
    revoked_by: Optional[str] = None
    expires_at: Optional[datetime] = None
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class ConsentCreate(BaseModel):
    patient_id: str
    scope: str
    granted_by: Optional[str] = None
    expires_at: Optional[datetime] = None
    notes: Optional[str] = None


class ConsentRevoke(BaseModel):
    revoked_by: Optional[str] = None


class ConsentLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    consent_id: str
    patient_id: str
    action: str
    performed_by: Optional[str] = None
    scope: str
    created_at: datetime