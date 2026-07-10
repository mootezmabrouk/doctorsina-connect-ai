"""
Module 3 - Pydantic schemas
"""
from datetime import datetime
from typing import Optional, Any, Dict, List

from pydantic import BaseModel, Field

from models.export_job import DestinationType, ExportFormat, ExportJobStatus, RunStatus


class ExportJobBase(BaseModel):
    name: str
    description: Optional[str] = None
    destination_type: DestinationType
    format: ExportFormat = ExportFormat.JSON
    connector_id: Optional[str] = None
    source_config: Dict[str, Any] = Field(default_factory=dict)
    target_config: Dict[str, Any] = Field(default_factory=dict)


class ExportJobCreate(ExportJobBase):
    pass


class ExportJobUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    destination_type: Optional[DestinationType] = None
    format: Optional[ExportFormat] = None
    connector_id: Optional[str] = None
    source_config: Optional[Dict[str, Any]] = None
    target_config: Optional[Dict[str, Any]] = None
    status: Optional[ExportJobStatus] = None


class ExportJobOut(ExportJobBase):
    id: str
    status: ExportJobStatus
    created_by: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ExportJobRunOut(BaseModel):
    id: str
    export_job_id: str
    status: RunStatus
    triggered_by: Optional[str] = None
    started_at: Optional[datetime] = None
    finished_at: Optional[datetime] = None
    records_read: int = 0
    records_exported: int = 0
    records_failed: int = 0
    output_location: Optional[str] = None
    error_log: Optional[List[Dict[str, Any]]] = None

    class Config:
        from_attributes = True


class TriggerExportRequest(BaseModel):
    triggered_by: str = "manual"