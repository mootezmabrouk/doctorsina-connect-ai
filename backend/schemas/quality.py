from datetime import datetime
from pydantic import BaseModel, ConfigDict
from models.quality_issue import QualitySeverity


class QualityIssueOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    entity_type: str
    entity_id: str
    rule_name: str
    severity: QualitySeverity
    message: str
    is_resolved: bool
    created_at: datetime
    updated_at: datetime
