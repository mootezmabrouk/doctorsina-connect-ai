import enum
from datetime import datetime
from sqlalchemy import Column, String, Date, DateTime, Text
from database import Base
from models.connector import gen_uuid


class Patient(Base):
    __tablename__ = "patients"

    id = Column(String, primary_key=True, default=gen_uuid)
    
    # Core criteria fields for deduplication
    nom = Column(String(100), nullable=False, index=True)
    prenom = Column(String(100), nullable=False, index=True)
    date_naissance = Column(Date, nullable=True, index=True)
    sexe = Column(String(20), nullable=True)
    
    telephone = Column(String(50), nullable=True, index=True)
    email = Column(String(100), nullable=True, index=True)
    
    cin = Column(String(50), nullable=True, index=True)
    numero_assurance = Column(String(100), nullable=True, index=True)
    
    adresse = Column(Text, nullable=True)
    
    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
