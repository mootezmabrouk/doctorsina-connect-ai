from datetime import date, datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict


class PatientBase(BaseModel):
    nom: str
    prenom: str
    date_naissance: Optional[date] = None
    sexe: Optional[str] = None
    telephone: Optional[str] = None
    email: Optional[str] = None
    cin: Optional[str] = None
    numero_assurance: Optional[str] = None
    adresse: Optional[str] = None


class PatientCreate(PatientBase):
    pass


class PatientUpdate(BaseModel):
    nom: Optional[str] = None
    prenom: Optional[str] = None
    date_naissance: Optional[date] = None
    sexe: Optional[str] = None
    telephone: Optional[str] = None
    email: Optional[str] = None
    cin: Optional[str] = None
    numero_assurance: Optional[str] = None
    adresse: Optional[str] = None


class PatientOut(PatientBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    created_at: datetime
    updated_at: datetime
