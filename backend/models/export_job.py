"""
Module 3 - Gestion des Exports
Models: ExportJob, ExportJobRun

Mirrors models/import_job.py conventions: String ids via gen_uuid (matching
Connector.id), same Base import.
"""
import enum
from datetime import datetime

from sqlalchemy import (
    Column, String, Integer, DateTime, ForeignKey, Text, Enum, JSON
)
from sqlalchemy.orm import relationship

from database import Base
from models.connector import gen_uuid


class DestinationType(str, enum.Enum):
    DOCTORSINA = "DOCTORSINA"
    DMI_EXTERNE = "DMI_EXTERNE"
    ERP = "ERP"
    PHARMACIE = "PHARMACIE"
    LABORATOIRE = "LABORATOIRE"
    ASSURANCE = "ASSURANCE"


class ExportFormat(str, enum.Enum):
    CSV = "CSV"
    EXCEL = "EXCEL"
    XML = "XML"
    JSON = "JSON"
    FHIR = "FHIR"


class ExportJobStatus(str, enum.Enum):
    DRAFT = "draft"
    ACTIVE = "active"
    DISABLED = "disabled"


class RunStatus(str, enum.Enum):
    PENDING = "pending"
    RUNNING = "running"
    SUCCESS = "success"
    FAILED = "failed"
    PARTIAL = "partial"


class ExportJob(Base):
    __tablename__ = "export_jobs"

    id = Column(String, primary_key=True, default=gen_uuid)
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)

    destination_type = Column(Enum(DestinationType), nullable=False)
    format = Column(Enum(ExportFormat), nullable=False, default=ExportFormat.JSON)

    # Nullable: set when pushing to an external system via a Module 1
    # connector (push_data()). Left null for file-based exports
    # (destination_type == DOCTORSINA, or any ad-hoc file drop).
    connector_id = Column(String, ForeignKey("connectors.id"), nullable=True)

    # What data to pull from DoctorSina's own DB for this export, e.g.
    # {"query": "SELECT * FROM patients WHERE ..."} or {"table": "patients"}
    source_config = Column(JSON, nullable=True, default=dict)

    # Where/how it lands:
    # - connector-based export: passed to connector.push_data() as-is
    #   (e.g. {"endpoint": "/patients"} for REST, {"table": "patients"} for SQL)
    # - file-based export (no connector): {"output_path": "/exports/x.csv"}
    target_config = Column(JSON, nullable=True, default=dict)

    status = Column(Enum(ExportJobStatus), nullable=False, default=ExportJobStatus.DRAFT)

    created_by = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    connector = relationship("Connector")
    runs = relationship("ExportJobRun", back_populates="export_job", cascade="all, delete-orphan")


class ExportJobRun(Base):
    __tablename__ = "export_job_runs"

    id = Column(String, primary_key=True, default=gen_uuid)
    export_job_id = Column(String, ForeignKey("export_jobs.id"), nullable=False)

    status = Column(Enum(RunStatus), nullable=False, default=RunStatus.PENDING)
    triggered_by = Column(String(50), nullable=True)  # manual / scheduler

    started_at = Column(DateTime, nullable=True)
    finished_at = Column(DateTime, nullable=True)

    records_read = Column(Integer, default=0)
    records_exported = Column(Integer, default=0)
    records_failed = Column(Integer, default=0)

    # Populated for file-based exports (local path the file was written to)
    output_location = Column(String(500), nullable=True)

    error_log = Column(JSON, nullable=True, default=list)

    export_job = relationship("ExportJob", back_populates="runs")