import re
from datetime import datetime
from typing import List, Dict, Any, Optional
from sqlalchemy import or_, and_
from sqlalchemy.orm import Session
from rapidfuzz import fuzz

from models.patient import Patient
from models.potential_duplicate import PotentialDuplicate, DuplicateStatus
from plugins.mapping_engine import normalize
from models.connector import gen_uuid

MATCH_THRESHOLD = 0.80


def normalize_phone(phone: Optional[str]) -> str:
    """Normalizes phone numbers to contain only digits."""
    if not phone:
        return ""
    return re.sub(r"\D", "", phone)


def calculate_similarity(p1: Patient, p2: Patient) -> tuple[float, Dict[str, Any]]:
    """
    Calculates a similarity score between two patients from 0.0 to 1.0.
    Returns (score, matching_criteria_details).
    """
    criteria = {}
    
    # 1. Deterministic Checks (CIN and Insurance Number)
    # If CIN matches exactly, it's a definite duplicate
    if p1.cin and p2.cin:
        if p1.cin.strip().lower() == p2.cin.strip().lower():
            criteria["cin"] = "exact"
            return 1.0, criteria

    # If Insurance Number matches exactly, it's a definite duplicate
    if p1.numero_assurance and p2.numero_assurance:
        if p1.numero_assurance.strip().lower() == p2.numero_assurance.strip().lower():
            criteria["numero_assurance"] = "exact"
            return 1.0, criteria

    # 2. Weighted Fuzzy/Field Checks
    weights = {
        "name": 0.5,
        "dob": 0.3,
        "email": 0.1,
        "phone": 0.1
    }
    
    scores = {}
    
    # Name Match (Nom + Prénom)
    name1 = f"{p1.nom} {p1.prenom}"
    name2 = f"{p2.nom} {p2.prenom}"
    name_score = fuzz.token_sort_ratio(normalize(name1), normalize(name2)) / 100.0
    scores["name"] = name_score
    criteria["name_similarity"] = round(name_score, 4)
    
    # Date of Birth Match
    if p1.date_naissance and p2.date_naissance:
        dob_score = 1.0 if p1.date_naissance == p2.date_naissance else 0.0
        scores["dob"] = dob_score
        criteria["dob_match"] = p1.date_naissance == p2.date_naissance
    
    # Email Match
    if p1.email and p2.email:
        email_score = 1.0 if p1.email.strip().lower() == p2.email.strip().lower() else 0.0
        scores["email"] = email_score
        criteria["email_match"] = p1.email.strip().lower() == p2.email.strip().lower()
        
    # Phone Match
    phone1 = normalize_phone(p1.telephone)
    phone2 = normalize_phone(p2.telephone)
    if phone1 and phone2:
        # Match if one is a suffix of another (min 8 digits) to support country code variations
        min_len = min(len(phone1), len(phone2))
        is_match = False
        if min_len >= 8:
            is_match = phone1[-min_len:] == phone2[-min_len:]
        else:
            is_match = phone1 == phone2
            
        phone_score = 1.0 if is_match else 0.0
        scores["phone"] = phone_score
        criteria["phone_match"] = is_match

    # Calculate weighted average based on available fields
    weighted_sum = 0.0
    total_weight = 0.0
    
    for field, weight in weights.items():
        if field in scores or field == "name":  # name is always calculated
            field_score = scores.get(field, 0.0)
            weighted_sum += field_score * weight
            total_weight += weight
            
    final_score = (weighted_sum / total_weight) if total_weight > 0.0 else 0.0
    return round(final_score, 4), criteria


def check_and_create_duplicates_for_patient(db: Session, patient: Patient) -> List[PotentialDuplicate]:
    """
    Scans the database for other patients that are potential duplicates of the given patient.
    Creates and returns PotentialDuplicate records.
    """
    duplicates_found = []
    
    # Query all other patients
    candidates = db.query(Patient).filter(Patient.id != patient.id).all()
    
    for candidate in candidates:
        score, criteria = calculate_similarity(patient, candidate)
        
        if score >= MATCH_THRESHOLD:
            # Order IDs consistently to prevent duplicate pairs
            id_a, id_b = sorted([patient.id, candidate.id])
            
            # Check if this duplicate pair already exists
            existing = db.query(PotentialDuplicate).filter(
                PotentialDuplicate.patient_a_id == id_a,
                PotentialDuplicate.patient_b_id == id_b
            ).first()
            
            if not existing:
                dup = PotentialDuplicate(
                    id=gen_uuid(),
                    patient_a_id=id_a,
                    patient_b_id=id_b,
                    score=score,
                    matching_criteria=criteria,
                    status=DuplicateStatus.OPEN,
                    created_at=datetime.utcnow()
                )
                db.add(dup)
                duplicates_found.append(dup)
                
    if duplicates_found:
        db.commit()
        for dup in duplicates_found:
            db.refresh(dup)
            
    return duplicates_found


def list_potential_duplicates(db: Session, skip: int = 0, limit: int = 100) -> List[PotentialDuplicate]:
    """Lists all open potential duplicate pairs."""
    return (
        db.query(PotentialDuplicate)
        .filter(PotentialDuplicate.status == DuplicateStatus.OPEN)
        .order_by(PotentialDuplicate.score.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )


def resolve_duplicate(
    db: Session, 
    duplicate_id: str, 
    action: str, 
    master_patient_id: Optional[str] = None,
    resolved_by: Optional[str] = None
) -> Optional[PotentialDuplicate]:
    """
    Resolves a potential duplicate pair.
    - ignore: Marks status as IGNORED.
    - merge: Merges field values from the secondary patient to the master patient,
             updates the master patient, deletes the secondary patient, and marks status as MERGED.
    """
    dup = db.query(PotentialDuplicate).filter(PotentialDuplicate.id == duplicate_id).first()
    if not dup or dup.status != DuplicateStatus.OPEN:
        return None
        
    if action == "ignore":
        dup.status = DuplicateStatus.IGNORED
        dup.resolved_at = datetime.utcnow()
        dup.resolved_by = resolved_by
        db.commit()
        db.refresh(dup)
        return dup
        
    elif action == "merge":
        if not master_patient_id:
            raise ValueError("master_patient_id is required for merge action")
            
        if master_patient_id not in [dup.patient_a_id, dup.patient_b_id]:
            raise ValueError("master_patient_id must be one of the patients in the duplicate pair")
            
        master_id = master_patient_id
        secondary_id = dup.patient_b_id if master_id == dup.patient_a_id else dup.patient_a_id
        
        master = db.query(Patient).filter(Patient.id == master_id).first()
        secondary = db.query(Patient).filter(Patient.id == secondary_id).first()
        
        if not master or not secondary:
            raise ValueError("One or both patients in the duplicate pair do not exist")
            
        # Merge missing fields from secondary to master
        fields_to_merge = [
            "nom", "prenom", "date_naissance", "sexe", "telephone", "email", "cin", "numero_assurance", "adresse"
        ]
        
        for field in fields_to_merge:
            master_val = getattr(master, field)
            secondary_val = getattr(secondary, field)
            if (master_val is None or master_val == "") and (secondary_val is not None and secondary_val != ""):
                setattr(master, field, secondary_val)
                
        master.updated_at = datetime.utcnow()
        
        # Mark duplicate as merged
        dup.status = DuplicateStatus.MERGED
        dup.resolved_at = datetime.utcnow()
        dup.resolved_by = resolved_by
        
        # Delete the secondary patient
        db.delete(secondary)
        db.commit()
        db.refresh(dup)
        return dup
        
    else:
        raise ValueError(f"Invalid resolution action: {action}")
