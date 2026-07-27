from typing import List, Optional

from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException, Response
from sqlalchemy.orm import Session

from database import get_db
from models.ocr_document import OcrStatus
from schemas.ocr import OcrDocumentOut
from services.ocr_service import process_document, get_document, list_documents

router = APIRouter(prefix="/ocr", tags=["ocr"])


@router.post("/upload", response_model=OcrDocumentOut)
async def upload_document(
    file: UploadFile = File(...),
    document_type: str = Form(...),
    patient_id: Optional[str] = Form(None),
    db: Session = Depends(get_db),
):
    file_bytes = await file.read()
    patient_id = patient_id or None
    try:
        doc = process_document(
            db=db,
            document_type=document_type,
            original_filename=file.filename,
            file_bytes=file_bytes,
            patient_id=patient_id,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return doc


@router.get("/documents", response_model=List[OcrDocumentOut])
def get_documents(
    skip: int = 0,
    limit: int = 100,
    document_type: Optional[str] = None,
    status: Optional[OcrStatus] = None,
    db: Session = Depends(get_db),
):
    return list_documents(db, skip=skip, limit=limit, document_type=document_type, status=status)


@router.get("/documents/{document_id}", response_model=OcrDocumentOut)
def get_document_detail(document_id: str, db: Session = Depends(get_db)):
    doc = get_document(db, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="OCR document not found")
    return doc


@router.get("/documents/{document_id}/text")
def get_document_text(document_id: str, db: Session = Depends(get_db)):
    doc = get_document(db, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="OCR document not found")
    return Response(content=doc.extracted_text or "", media_type="text/plain")
