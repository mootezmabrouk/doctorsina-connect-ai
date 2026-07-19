"""
Module 5 - Pydantic schemas
"""
from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class SuggestMappingRequest(BaseModel):
    source_columns: List[str] = Field(..., description="Raw column names from the source system")
    context: Optional[str] = Field(None, description="Free text, e.g. which import job/connector this is for")
    top_n: int = Field(3, ge=1, le=10, description="How many candidate fields to return per column")


class FieldSuggestion(BaseModel):
    field_key: str
    label: str
    confidence: float
    method: str  # "learned" | "fuzzy" | "fuzzy+semantic"


class ColumnSuggestion(BaseModel):
    source_column: str
    suggestions: List[FieldSuggestion]
    auto_apply: bool  # True if the top suggestion is confident enough to accept without review


class SuggestMappingResponse(BaseModel):
    columns: List[ColumnSuggestion]
    semantic_available: bool  # whether embeddings were actually used (informational)


class SubmitFeedbackRequest(BaseModel):
    source_column: str
    suggested_field_key: Optional[str] = None
    suggested_confidence: Optional[float] = None
    final_field_key: str
    accepted: bool = True
    context: Optional[str] = None
    created_by: Optional[str] = None


class MappingFeedbackOut(BaseModel):
    id: str
    source_column_raw: str
    source_column_normalized: str
    suggested_field_key: Optional[str] = None
    suggested_confidence: Optional[float] = None
    final_field_key: str
    accepted: bool
    context: Optional[str] = None
    created_by: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class CanonicalFieldOut(BaseModel):
    key: str
    label: str
    synonyms: List[str]