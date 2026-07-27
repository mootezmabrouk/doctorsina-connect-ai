from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict
from models.ocr_document import OcrStatus


class OcrDocumentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    document_type: str
    original_filename: str
    patient_id: Optional[str] = None
    status: OcrStatus
    extracted_text: Optional[str] = None
    confidence_score: Optional[float] = None
    error_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime