from typing import List, Optional

from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from database import SessionLocal
from models.quality_issue import QualityIssue, QualitySeverity
from schemas.quality import QualityIssueOut
from services.quality_service import (
    scan_all_patients_quality,
    generate_quality_report_pdf,
)

router = APIRouter(prefix="/quality", tags=["quality"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.get("/issues", response_model=List[QualityIssueOut])
def list_quality_issues(
    is_resolved: Optional[bool] = False,
    severity: Optional[QualitySeverity] = None,
    db: Session = Depends(get_db),
):
    """List quality issues. Defaults to open (unresolved) issues only."""
    query = db.query(QualityIssue)
    if is_resolved is not None:
        query = query.filter(QualityIssue.is_resolved == is_resolved)
    if severity is not None:
        query = query.filter(QualityIssue.severity == severity)
    return query.order_by(QualityIssue.created_at.desc()).all()


@router.post("/scan")
def trigger_quality_scan(db: Session = Depends(get_db)):
    """Manually trigger a full database quality scan."""
    issues = scan_all_patients_quality(db)
    return {"open_issues_after_scan": len(issues)}


@router.get("/report")
def get_quality_report(db: Session = Depends(get_db)):
    """Download the current data quality PDF report."""
    pdf_bytes = generate_quality_report_pdf(db)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=quality_report.pdf"},
    )