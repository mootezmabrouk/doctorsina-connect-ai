"""
Module 2 - Gestion des Imports
Models: ImportJob, ImportJobRun, ImportValidationRule

Adjust the import below if your Base/session setup lives at a different path.
"""
import enum
from datetime import datetime

from sqlalchemy import (
    Column, String, Boolean, Integer, DateTime, ForeignKey, Text, Enum, JSON
)
from sqlalchemy.orm import relationship

from database import Base
from models.connector import gen_uuid  # reuse the same id-generation helper as Module 1


class ImportMode(str, enum.Enum):
    MANUAL = "manual"
    AUTOMATIC = "automatic"
    SCHEDULED = "scheduled"
    INCREMENTAL = "incremental"


class ImportJobStatus(str, enum.Enum):
    DRAFT = "draft"
    ACTIVE = "active"
    PAUSED = "paused"
    DISABLED = "disabled"


class RunStatus(str, enum.Enum):
    PENDING = "pending"
    RUNNING = "running"
    SUCCESS = "success"
    FAILED = "failed"
    PARTIAL = "partial"


class ValidationRuleType(str, enum.Enum):
    REQUIRED = "required"
    TYPE = "type"
    REGEX = "regex"
    RANGE = "range"
    CUSTOM = "custom"


class ImportJob(Base):
    __tablename__ = "import_jobs"

    id = Column(String, primary_key=True, default=gen_uuid)
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)

    # Which Module 1 connector supplies the source data
    connector_id = Column(String, ForeignKey("connectors.id"), nullable=False)

    mode = Column(Enum(ImportMode), nullable=False, default=ImportMode.MANUAL)
    status = Column(Enum(ImportJobStatus), nullable=False, default=ImportJobStatus.DRAFT)

    # Where imported data lands, e.g. "patients", "prescriptions"
    target_table = Column(String(255), nullable=False)

    # Free-form config: query/filter for DB sources, sheet name for Excel,
    # endpoint/path for API sources, etc.
    source_config = Column(JSON, nullable=True, default=dict)

    # Cron expression, only used when mode == SCHEDULED
    schedule_cron = Column(String(100), nullable=True)

    # Watermark for incremental imports (last imported timestamp/id, as string)
    incremental_cursor = Column(String(255), nullable=True)
    incremental_field = Column(String(255), nullable=True)  # column used as the cursor

    created_by = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    connector = relationship("Connector")
    runs = relationship("ImportJobRun", back_populates="import_job", cascade="all, delete-orphan")
    validation_rules = relationship(
        "ImportValidationRule", back_populates="import_job", cascade="all, delete-orphan"
    )


class ImportJobRun(Base):
    __tablename__ = "import_job_runs"

    id = Column(String, primary_key=True, default=gen_uuid)
    import_job_id = Column(String, ForeignKey("import_jobs.id"), nullable=False)

    status = Column(Enum(RunStatus), nullable=False, default=RunStatus.PENDING)
    triggered_by = Column(String(50), nullable=True)  # manual / scheduler / webhook

    started_at = Column(DateTime, nullable=True)
    finished_at = Column(DateTime, nullable=True)

    records_read = Column(Integer, default=0)
    records_imported = Column(Integer, default=0)
    records_failed = Column(Integer, default=0)
    records_skipped = Column(Integer, default=0)

    error_log = Column(JSON, nullable=True, default=list)  # list of {row, error}

    import_job = relationship("ImportJob", back_populates="runs")


class ImportValidationRule(Base):
    __tablename__ = "import_validation_rules"

    id = Column(String, primary_key=True, default=gen_uuid)
    import_job_id = Column(String, ForeignKey("import_jobs.id"), nullable=False)

    field = Column(String(255), nullable=False)
    rule_type = Column(Enum(ValidationRuleType), nullable=False)
    rule_config = Column(JSON, nullable=True, default=dict)
    # e.g. {"pattern": "^\\d{8}$"} for regex, {"min": 0, "max": 120} for range

    is_active = Column(Boolean, default=True)

    import_job = relationship("ImportJob", back_populates="validation_rules")