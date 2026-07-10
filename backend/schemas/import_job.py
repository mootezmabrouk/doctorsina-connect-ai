"""
Module 2 - Pydantic schemas
"""
import uuid
from datetime import datetime
from typing import Optional, Any, Dict, List

from pydantic import BaseModel, Field

from models.import_job import ImportMode, ImportJobStatus, RunStatus, ValidationRuleType


# ---------- Validation Rules ----------

class ValidationRuleBase(BaseModel):
    field: str
    rule_type: ValidationRuleType
    rule_config: Dict[str, Any] = Field(default_factory=dict)
    is_active: bool = True


class ValidationRuleCreate(ValidationRuleBase):
    pass


class ValidationRuleOut(ValidationRuleBase):
    id: uuid.UUID
    import_job_id: uuid.UUID

    class Config:
        from_attributes = True


# ---------- Import Job ----------

class ImportJobBase(BaseModel):
    name: str
    description: Optional[str] = None
    connector_id: str
    mode: ImportMode = ImportMode.MANUAL
    target_table: str
    source_config: Dict[str, Any] = Field(default_factory=dict)
    schedule_cron: Optional[str] = None
    incremental_field: Optional[str] = None


class ImportJobCreate(ImportJobBase):
    pass


class ImportJobUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    mode: Optional[ImportMode] = None
    status: Optional[ImportJobStatus] = None
    target_table: Optional[str] = None
    source_config: Optional[Dict[str, Any]] = None
    schedule_cron: Optional[str] = None
    incremental_field: Optional[str] = None


class ImportJobOut(ImportJobBase):
    id: uuid.UUID
    status: ImportJobStatus
    incremental_cursor: Optional[str] = None
    created_by: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ---------- Job Run ----------

class ImportJobRunOut(BaseModel):
    id: uuid.UUID
    import_job_id: uuid.UUID
    status: RunStatus
    triggered_by: Optional[str] = None
    started_at: Optional[datetime] = None
    finished_at: Optional[datetime] = None
    records_read: int = 0
    records_imported: int = 0
    records_failed: int = 0
    records_skipped: int = 0
    error_log: Optional[List[Dict[str, Any]]] = None

    class Config:
        from_attributes = True


class TriggerImportRequest(BaseModel):
    triggered_by: str = "manual"