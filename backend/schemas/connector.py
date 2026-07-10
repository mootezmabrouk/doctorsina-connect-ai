from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, ConfigDict

from models.connector import ConnectorType, ConnectorStatus, TestResultStatus


# ---------- Connector CRUD ----------

class ConnectorCreate(BaseModel):
    name: str
    description: Optional[str] = None
    type: ConnectorType
    config: dict[str, Any] = {}
    created_by: Optional[str] = None


class ConnectorUpdate(BaseModel):
    """Used for 'Configurer un connecteur' - triggers a new version."""
    name: Optional[str] = None
    description: Optional[str] = None
    config: Optional[dict[str, Any]] = None
    change_note: Optional[str] = None
    changed_by: Optional[str] = None


class ConnectorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    description: Optional[str] = None
    type: ConnectorType
    config: dict[str, Any]
    status: ConnectorStatus
    is_enabled: bool
    current_version: int
    created_by: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    last_tested_at: Optional[datetime] = None
    last_test_status: Optional[TestResultStatus] = None
    last_test_message: Optional[str] = None


# ---------- Versions ----------

class ConnectorVersionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    connector_id: str
    version_number: int
    config_snapshot: dict[str, Any]
    change_note: Optional[str] = None
    changed_by: Optional[str] = None
    changed_at: datetime


# ---------- Logs / supervision ----------

class ConnectorLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    connector_id: str
    event_type: str
    status: TestResultStatus
    response_time_ms: Optional[int] = None
    message: Optional[str] = None
    created_at: datetime


class TestResult(BaseModel):
    status: TestResultStatus
    response_time_ms: Optional[int] = None
    message: str