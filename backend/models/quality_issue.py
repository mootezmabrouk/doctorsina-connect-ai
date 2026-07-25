import enum
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime, Text, Enum
from database import Base
from models.connector import gen_uuid


class QualitySeverity(str, enum.Enum):
    INFO = "info"
    WARNING = "warning"
    CRITICAL = "critical"


class QualityIssue(Base):
    __tablename__ = "quality_issues"

    id = Column(String, primary_key=True, default=gen_uuid)
    
    entity_type = Column(String(50), nullable=False, index=True)  # e.g. "patient"
    entity_id = Column(String(255), nullable=False, index=True)   # ID of the patient
    
    rule_name = Column(String(100), nullable=False, index=True)   # e.g. "missing_field", "format_error"
    severity = Column(Enum(QualitySeverity), nullable=False)
    
    message = Column(Text, nullable=False)
    is_resolved = Column(Boolean, nullable=False, default=False)
    
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
