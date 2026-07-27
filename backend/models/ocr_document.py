import enum
from datetime import datetime
from sqlalchemy import Column, String, Text, Float, DateTime, ForeignKey, Enum as SAEnum
from database import Base
from models.connector import gen_uuid


class OcrStatus(str, enum.Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    SUCCESS = "success"
    FAILED = "failed"


class OcrDocument(Base):
    __tablename__ = "ocr_documents"

    id = Column(String, primary_key=True, default=gen_uuid)

    # Free-text, not Enum — set of document types may grow (same reasoning as Module 7's rule_name)
    document_type = Column(String(50), nullable=False, index=True)

    original_filename = Column(String(255), nullable=False)
    storage_path = Column(String(500), nullable=False)  # path on disk, not the file bytes

    patient_id = Column(String, ForeignKey("patients.id", ondelete="SET NULL"), nullable=True, index=True)

    status = Column(SAEnum(OcrStatus), nullable=False, default=OcrStatus.PENDING, index=True)

    extracted_text = Column(Text, nullable=True)
    confidence_score = Column(Float, nullable=True)  # 0-100, average word confidence from Tesseract

    error_message = Column(Text, nullable=True)  # populated if status == FAILED

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)