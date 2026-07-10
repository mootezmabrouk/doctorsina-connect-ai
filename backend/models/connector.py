"""
Core data model for Module 1 - Gestion des Connecteurs.

Three tables:
- connectors: the live/current state of each connector
- connector_versions: full config history (every "Configurer" action snapshots here)
- connector_logs: results of "Tester" and background "Superviser" checks
"""
import enum
import uuid
from datetime import datetime

from sqlalchemy import (
    Column, String, Boolean, Integer, DateTime, ForeignKey, Text, Enum, JSON
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from database import Base


class ConnectorType(str, enum.Enum):
    REST_API = "REST_API"
    GRAPHQL = "GRAPHQL"
    SOAP = "SOAP"
    SQL_DB = "SQL_DB"
    NOSQL_DB = "NOSQL_DB"
    CSV = "CSV"
    EXCEL = "EXCEL"
    XML = "XML"
    JSON_FILE = "JSON_FILE"
    FTP = "FTP"
    SFTP = "SFTP"
    EMAIL = "EMAIL"


class ConnectorStatus(str, enum.Enum):
    UNTESTED = "UNTESTED"
    ACTIVE = "ACTIVE"
    INACTIVE = "INACTIVE"
    ERROR = "ERROR"


class TestResultStatus(str, enum.Enum):
    SUCCESS = "SUCCESS"
    FAILURE = "FAILURE"


def gen_uuid():
    return str(uuid.uuid4())


class Connector(Base):
    __tablename__ = "connectors"

    id = Column(String, primary_key=True, default=gen_uuid)
    name = Column(String, nullable=False, index=True)
    description = Column(Text, nullable=True)
    type = Column(Enum(ConnectorType), nullable=False)

    # Current live configuration (connection details, credentials refs, etc.)
    # Secrets should be stored as references/vault keys, not raw values, in config.
    config = Column(JSON, nullable=False, default=dict)

    status = Column(Enum(ConnectorStatus), nullable=False, default=ConnectorStatus.UNTESTED)
    is_enabled = Column(Boolean, nullable=False, default=False)

    current_version = Column(Integer, nullable=False, default=1)

    created_by = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    last_tested_at = Column(DateTime, nullable=True)
    last_test_status = Column(Enum(TestResultStatus), nullable=True)
    last_test_message = Column(Text, nullable=True)

    versions = relationship("ConnectorVersion", back_populates="connector", cascade="all, delete-orphan")
    logs = relationship("ConnectorLog", back_populates="connector", cascade="all, delete-orphan")


class ConnectorVersion(Base):
    __tablename__ = "connector_versions"

    id = Column(String, primary_key=True, default=gen_uuid)
    connector_id = Column(String, ForeignKey("connectors.id"), nullable=False)
    version_number = Column(Integer, nullable=False)
    config_snapshot = Column(JSON, nullable=False)
    change_note = Column(Text, nullable=True)
    changed_by = Column(String, nullable=True)
    changed_at = Column(DateTime, default=datetime.utcnow)

    connector = relationship("Connector", back_populates="versions")


class ConnectorLog(Base):
    """
    Covers both manual 'Tester un connecteur' calls and scheduled
    'Superviser un connecteur' health checks. event_type distinguishes them.
    """
    __tablename__ = "connector_logs"

    id = Column(String, primary_key=True, default=gen_uuid)
    connector_id = Column(String, ForeignKey("connectors.id"), nullable=False)
    event_type = Column(String, nullable=False, default="TEST")  # TEST | SUPERVISION
    status = Column(Enum(TestResultStatus), nullable=False)
    response_time_ms = Column(Integer, nullable=True)
    message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    connector = relationship("Connector", back_populates="logs")