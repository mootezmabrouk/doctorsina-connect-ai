"""
Module 5 - Models

MappingFeedback is the "apprentissage continu" mechanism: every time a user
accepts or corrects a suggested mapping, it's recorded here. Future
suggestions check this table first (exact/near-exact normalized column name
match) before falling back to fuzzy/semantic scoring - so accuracy improves
purely from usage, with no model retraining required.
"""
from datetime import datetime

from sqlalchemy import Column, String, Boolean, DateTime, Text, Float

from database import Base
from models.connector import gen_uuid


class MappingFeedback(Base):
    __tablename__ = "mapping_feedback"

    id = Column(String, primary_key=True, default=gen_uuid)

    source_column_raw = Column(String(255), nullable=False)     # as originally seen, e.g. "Patient_Name"
    source_column_normalized = Column(String(255), nullable=False, index=True)  # normalized form, used for lookup

    suggested_field_key = Column(String(100), nullable=True)   # what the engine proposed (may be null if user typed a fresh one)
    suggested_confidence = Column(Float, nullable=True)

    final_field_key = Column(String(100), nullable=False)      # what the user actually confirmed
    accepted = Column(Boolean, nullable=False, default=True)   # False = user rejected the suggestion and picked something else

    context = Column(Text, nullable=True)  # optional free text: which import job / connector this came from

    created_by = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)