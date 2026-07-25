import enum
from datetime import datetime
from sqlalchemy import Column, String, Float, DateTime, ForeignKey, JSON, Enum
from sqlalchemy.orm import relationship
from database import Base
from models.connector import gen_uuid


class DuplicateStatus(str, enum.Enum):
    OPEN = "open"
    MERGED = "merged"
    IGNORED = "ignored"


class PotentialDuplicate(Base):
    __tablename__ = "potential_duplicates"

    id = Column(String, primary_key=True, default=gen_uuid)
    
    patient_a_id = Column(String, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False)
    patient_b_id = Column(String, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False)
    
    score = Column(Float, nullable=False, default=0.0)
    matching_criteria = Column(JSON, nullable=False, default=dict)
    
    status = Column(Enum(DuplicateStatus), nullable=False, default=DuplicateStatus.OPEN)
    
    resolved_at = Column(DateTime, nullable=True)
    resolved_by = Column(String(255), nullable=True)
    
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    patient_a = relationship("Patient", foreign_keys=[patient_a_id])
    patient_b = relationship("Patient", foreign_keys=[patient_b_id])
