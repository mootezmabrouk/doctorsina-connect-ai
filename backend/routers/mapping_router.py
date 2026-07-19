"""
Module 5 - Mapping endpoints

Prefix "/mapping" - same convention as connectors/imports/exports/sync,
next.config.js strips "/api" before forwarding to FastAPI.
"""
from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database import get_db
from schemas.field_mapping import (
    SuggestMappingRequest, SuggestMappingResponse,
    SubmitFeedbackRequest, MappingFeedbackOut, CanonicalFieldOut,
)
from services import mapping_service

router = APIRouter(prefix="/mapping", tags=["Mapping IA"])


@router.post("/suggest", response_model=SuggestMappingResponse)
def suggest_mapping(payload: SuggestMappingRequest, db: Session = Depends(get_db)):
    """
    Given a list of raw source column names, returns ranked canonical field
    suggestions for each - checking learned feedback first, then falling
    back to fuzzy/semantic scoring.
    """
    return mapping_service.suggest_mappings(db, payload)


@router.post("/feedback", response_model=MappingFeedbackOut)
def submit_feedback(payload: SubmitFeedbackRequest, db: Session = Depends(get_db)):
    """
    Records whether a suggestion was accepted or corrected - this is what
    makes future suggestions for the same column name instant and
    confident ("apprentissage continu").
    """
    return mapping_service.submit_feedback(db, payload)


@router.get("/feedback", response_model=List[MappingFeedbackOut])
def list_feedback(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return mapping_service.list_feedback(db, skip, limit)


@router.get("/canonical-fields", response_model=List[CanonicalFieldOut])
def get_canonical_fields():
    return mapping_service.get_canonical_fields()