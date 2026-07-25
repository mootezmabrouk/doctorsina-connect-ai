from datetime import datetime
from typing import Any, Optional, Dict
from pydantic import BaseModel, ConfigDict
from models.potential_duplicate import DuplicateStatus
from schemas.patient import PatientOut


class PotentialDuplicateOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    patient_a_id: str
    patient_b_id: str
    score: float
    matching_criteria: Dict[str, Any]
    status: DuplicateStatus
    resolved_at: Optional[datetime] = None
    resolved_by: Optional[str] = None
    created_at: datetime

    patient_a: Optional[PatientOut] = None
    patient_b: Optional[PatientOut] = None


class DuplicateResolve(BaseModel):
    action: str  # "merge" | "ignore"
    master_patient_id: Optional[str] = None  # Which patient ID to keep as master (required for "merge")
    resolved_by: Optional[str] = None
