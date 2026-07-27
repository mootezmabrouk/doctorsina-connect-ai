import os
from datetime import datetime
from typing import Optional, List
from io import BytesIO

from sqlalchemy.orm import Session
from PIL import Image
import pytesseract
from pdf2image import convert_from_bytes

from models.ocr_document import OcrDocument, OcrStatus
from models.connector import gen_uuid

# ---------------------------------------------------------------------------
# External binary paths (Windows dev environment) — adjust if paths differ
# on another machine, or remove if Tesseract/Poppler are ever added to PATH.
# ---------------------------------------------------------------------------
pytesseract.pytesseract.tesseract_cmd = r"C:\Program Files\Tesseract-OCR\tesseract.exe"
POPPLER_PATH = r"C:\poppler\poppler-26.02.0\Library\bin"

STORAGE_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "storage", "ocr_documents")
os.makedirs(STORAGE_DIR, exist_ok=True)

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".pdf"}


def _save_file_to_disk(document_id: str, original_filename: str, file_bytes: bytes) -> str:
    ext = os.path.splitext(original_filename)[1].lower()
    storage_path = os.path.join(STORAGE_DIR, f"{document_id}{ext}")
    with open(storage_path, "wb") as f:
        f.write(file_bytes)
    return storage_path


def _run_tesseract_on_image(image: Image.Image) -> tuple[str, float]:
    """Runs Tesseract on a single PIL image. Returns (text, avg_confidence)."""
    data = pytesseract.image_to_data(image, lang="fra", output_type=pytesseract.Output.DICT)

    words = []
    confidences = []
    for i, word in enumerate(data["text"]):
        if word.strip():
            words.append(word)
            conf = float(data["conf"][i])
            if conf >= 0:  # Tesseract returns -1 for non-text regions
                confidences.append(conf)

    text = " ".join(words)
    avg_confidence = round(sum(confidences) / len(confidences), 2) if confidences else 0.0
    return text, avg_confidence


def _extract_text_and_confidence(ext: str, file_bytes: bytes) -> tuple[str, float]:
    """Dispatches to PDF or image handling. Returns (full_text, avg_confidence)."""
    if ext == ".pdf":
        pages = convert_from_bytes(file_bytes, poppler_path=POPPLER_PATH)
        page_texts = []
        page_confidences = []
        for i, page_image in enumerate(pages, start=1):
            text, confidence = _run_tesseract_on_image(page_image)
            page_texts.append(f"--- Page {i} ---\n{text}")
            page_confidences.append(confidence)
        full_text = "\n\n".join(page_texts)
        avg_confidence = round(sum(page_confidences) / len(page_confidences), 2) if page_confidences else 0.0
        return full_text, avg_confidence
    else:
        image = Image.open(BytesIO(file_bytes))
        return _run_tesseract_on_image(image)


def process_document(
    db: Session,
    document_type: str,
    original_filename: str,
    file_bytes: bytes,
    patient_id: Optional[str] = None,
) -> OcrDocument:
    """
    Saves the uploaded file, creates the OcrDocument row, runs OCR, and
    updates status. Never raises — failures are captured on the record itself.
    """
    ext = os.path.splitext(original_filename)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ValueError(f"Unsupported file type: {ext}. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}")

    document_id = gen_uuid()
    storage_path = _save_file_to_disk(document_id, original_filename, file_bytes)

    doc = OcrDocument(
        id=document_id,
        document_type=document_type,
        original_filename=original_filename,
        storage_path=storage_path,
        patient_id=patient_id,
        status=OcrStatus.PROCESSING,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    try:
        text, confidence = _extract_text_and_confidence(ext, file_bytes)
        doc.extracted_text = text
        doc.confidence_score = confidence
        doc.status = OcrStatus.SUCCESS
    except Exception as e:
        doc.status = OcrStatus.FAILED
        doc.error_message = str(e)

    doc.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(doc)
    return doc


def get_document(db: Session, document_id: str) -> Optional[OcrDocument]:
    return db.query(OcrDocument).filter(OcrDocument.id == document_id).first()


def list_documents(
    db: Session,
    skip: int = 0,
    limit: int = 100,
    document_type: Optional[str] = None,
    status: Optional[OcrStatus] = None,
) -> List[OcrDocument]:
    query = db.query(OcrDocument)
    if document_type is not None:
        query = query.filter(OcrDocument.document_type == document_type)
    if status is not None:
        query = query.filter(OcrDocument.status == status)
    return query.order_by(OcrDocument.created_at.desc()).offset(skip).limit(limit).all()