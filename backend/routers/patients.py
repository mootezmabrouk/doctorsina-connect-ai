from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from database import get_db
from models.patient import Patient
from schemas.patient import PatientCreate, PatientOut, PatientUpdate
from services.duplicate_service import check_and_create_duplicates_for_patient
from models.connector import gen_uuid

router = APIRouter(prefix="/patients", tags=["Patients"])


@router.post("", response_model=PatientOut, status_code=status.HTTP_201_CREATED)
def create_patient(payload: PatientCreate, db: Session = Depends(get_db)):
    # Check if a patient with the same CIN already exists
    if payload.cin:
        existing = db.query(Patient).filter(Patient.cin == payload.cin).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Patient with CIN {payload.cin} already exists."
            )
            
    patient = Patient(
        id=gen_uuid(),
        nom=payload.nom,
        prenom=payload.prenom,
        date_naissance=payload.date_naissance,
        sexe=payload.sexe,
        telephone=payload.telephone,
        email=payload.email,
        cin=payload.cin,
        numero_assurance=payload.numero_assurance,
        adresse=payload.adresse
    )
    db.add(patient)
    db.commit()
    db.refresh(patient)
    
    # Run duplicate checks automatically
    check_and_create_duplicates_for_patient(db, patient)
    
    return patient


@router.get("", response_model=list[PatientOut])
def list_patients(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return db.query(Patient).offset(skip).limit(limit).all()


@router.get("/{patient_id}", response_model=PatientOut)
def get_patient(patient_id: str, db: Session = Depends(get_db)):
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return patient
