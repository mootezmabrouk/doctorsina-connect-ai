from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from database import get_db
from schemas.duplicate import PotentialDuplicateOut, DuplicateResolve
from services import duplicate_service as svc

router = APIRouter(prefix="/duplicates", tags=["Duplicates"])


@router.get("", response_model=list[PotentialDuplicateOut])
def list_potential_duplicates(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return svc.list_potential_duplicates(db, skip=skip, limit=limit)


@router.post("/{duplicate_id}/resolve", response_model=PotentialDuplicateOut)
def resolve_duplicate(
    duplicate_id: str,
    payload: DuplicateResolve,
    db: Session = Depends(get_db)
):
    try:
        dup = svc.resolve_duplicate(
            db,
            duplicate_id=duplicate_id,
            action=payload.action,
            master_patient_id=payload.master_patient_id,
            resolved_by=payload.resolved_by
        )
        if not dup:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Potential duplicate pair not found, or it has already been resolved."
            )
        return dup
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
