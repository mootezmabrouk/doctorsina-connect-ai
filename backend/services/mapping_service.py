"""
Module 5 - Mapping service

suggest_mappings() is the main entry point:
1. For each source column, first check MappingFeedback for a prior
   ACCEPTED mapping with the same normalized column name - if found,
   return it immediately at confidence 1.0 ("learned"). This is the
   "apprentissage continu" requirement: the more a column name has been
   confirmed before, the more confidently (and cheaply) it's resolved.
2. Otherwise, fall back to the mapping engine (fuzzy + optional semantic).
3. auto_apply is set when the top suggestion clears AUTO_APPLY_THRESHOLD -
   this is the "correction automatique" requirement: high-confidence
   matches don't need a human to confirm them.
"""
from datetime import datetime
from typing import List, Optional

from sqlalchemy.orm import Session

from models.field_mapping import MappingFeedback
from models.connector import gen_uuid
from plugins.mapping_engine import score_column, normalize, is_semantic_available, AUTO_APPLY_THRESHOLD
from plugins.canonical_fields import CANONICAL_FIELDS, list_canonical_fields
from schemas.field_mapping import (
    SuggestMappingRequest, SuggestMappingResponse, ColumnSuggestion, FieldSuggestion,
    SubmitFeedbackRequest,
)


def _get_learned_mapping(db: Session, source_column_normalized: str) -> Optional[MappingFeedback]:
    return (
        db.query(MappingFeedback)
        .filter(
            MappingFeedback.source_column_normalized == source_column_normalized,
            MappingFeedback.accepted == True,  # noqa: E712
        )
        .order_by(MappingFeedback.created_at.desc())
        .first()
    )


def suggest_mappings(db: Session, request: SuggestMappingRequest) -> SuggestMappingResponse:
    column_results: List[ColumnSuggestion] = []

    for source_column in request.source_columns:
        normalized = normalize(source_column)
        learned = _get_learned_mapping(db, normalized)

        if learned:
            field_meta = CANONICAL_FIELDS.get(learned.final_field_key, {"label": learned.final_field_key})
            suggestions = [
                FieldSuggestion(
                    field_key=learned.final_field_key,
                    label=field_meta.get("label", learned.final_field_key),
                    confidence=1.0,
                    method="learned",
                )
            ]
            auto_apply = True
        else:
            scored = score_column(source_column)[: request.top_n]
            suggestions = [FieldSuggestion(**s) for s in scored]
            auto_apply = bool(suggestions) and suggestions[0].confidence >= AUTO_APPLY_THRESHOLD

        column_results.append(ColumnSuggestion(
            source_column=source_column,
            suggestions=suggestions,
            auto_apply=auto_apply,
        ))

    return SuggestMappingResponse(columns=column_results, semantic_available=is_semantic_available())


def submit_feedback(db: Session, request: SubmitFeedbackRequest) -> MappingFeedback:
    feedback = MappingFeedback(
        id=gen_uuid(),
        source_column_raw=request.source_column,
        source_column_normalized=normalize(request.source_column),
        suggested_field_key=request.suggested_field_key,
        suggested_confidence=request.suggested_confidence,
        final_field_key=request.final_field_key,
        accepted=request.accepted,
        context=request.context,
        created_by=request.created_by,
        created_at=datetime.utcnow(),
    )
    db.add(feedback)
    db.commit()
    db.refresh(feedback)
    return feedback


def list_feedback(db: Session, skip: int = 0, limit: int = 100) -> List[MappingFeedback]:
    return (
        db.query(MappingFeedback)
        .order_by(MappingFeedback.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )


def get_canonical_fields() -> list[dict]:
    return list_canonical_fields()