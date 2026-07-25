import io
import re
from datetime import datetime, date
from typing import List, Dict, Any, Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

from models.patient import Patient
from models.potential_duplicate import PotentialDuplicate, DuplicateStatus
from models.quality_issue import QualityIssue, QualitySeverity
from models.connector import gen_uuid

# ReportLab imports for PDF generation
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle


def check_email_format(email: Optional[str]) -> bool:
    if not email:
        return True
    pattern = r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$"
    return bool(re.match(pattern, email.strip()))


def check_phone_format(phone: Optional[str]) -> bool:
    if not phone:
        return True
    # Clean phone (remove spaces, parentheses, dashes, plus sign)
    clean = re.sub(r"[\s\(\)\-\+]", "", phone)
    # Phone should have only digits and have length of at least 8
    return clean.isdigit() and len(clean) >= 8


def check_cin_format(cin: Optional[str]) -> bool:
    if not cin:
        return True
    # Tunisian CIN is exactly 8 digits
    clean = cin.strip()
    return clean.isdigit() and len(clean) == 8


def run_quality_checks_for_patient(db: Session, patient: Patient) -> List[QualityIssue]:
    """
    Evaluates quality rules for a patient. Inserts/updates QualityIssue records.
    If a previously flagged issue is now resolved, marks it as resolved.
    """
    detected_issues = []
    resolved_rules = []
    
    # 1. Check Missing Fields
    missing_fields = []
    if not patient.nom:
        missing_fields.append(("nom", QualitySeverity.CRITICAL, "Nom est obligatoire."))
    if not patient.prenom:
        missing_fields.append(("prenom", QualitySeverity.CRITICAL, "Prénom est obligatoire."))
    if not patient.date_naissance:
        missing_fields.append(("date_naissance", QualitySeverity.CRITICAL, "Date de naissance est obligatoire."))
        
    for field, severity, msg in missing_fields:
        rule_name = f"missing_{field}"
        detected_issues.append((rule_name, severity, msg))
        
    # Mark fields that are not missing as resolved
    for field in ["nom", "prenom", "date_naissance"]:
        if getattr(patient, field):
            resolved_rules.append(f"missing_{field}")
            
    # Optional missing fields (Warning)
    for field in ["email", "telephone", "cin", "numero_assurance"]:
        val = getattr(patient, field)
        rule_name = f"missing_{field}"
        if not val or val.strip() == "":
            detected_issues.append((rule_name, QualitySeverity.WARNING, f"Champ optionnel '{field}' est manquant."))
        else:
            resolved_rules.append(rule_name)

    # 2. Check Logical Inconsistencies (Birthdate in the future)
    if patient.date_naissance:
        today = date.today()
        if patient.date_naissance > today:
            detected_issues.append((
                "inconsistent_birthdate", 
                QualitySeverity.CRITICAL, 
                f"Date de naissance ({patient.date_naissance}) est dans le futur."
            ))
        else:
            resolved_rules.append("inconsistent_birthdate")
            
        # Age outlier check
        age = today.year - patient.date_naissance.year - (
            (today.month, today.day) < (patient.date_naissance.month, patient.date_naissance.day)
        )
        if age < 0 or age > 120:
            detected_issues.append((
                "age_outlier",
                QualitySeverity.CRITICAL,
                f"Age détecté ({age} ans) est une anomalie/valeur aberrante."
            ))
        else:
            resolved_rules.append("age_outlier")
    else:
        resolved_rules.extend(["inconsistent_birthdate", "age_outlier"])

    # 3. Format Validation Errors
    # Email Format
    if patient.email and not check_email_format(patient.email):
        detected_issues.append((
            "format_email",
            QualitySeverity.WARNING,
            f"Format de l'email '{patient.email}' est invalide."
        ))
    else:
        resolved_rules.append("format_email")
        
    # Phone Format
    if patient.telephone and not check_phone_format(patient.telephone):
        detected_issues.append((
            "format_telephone",
            QualitySeverity.WARNING,
            f"Format du téléphone '{patient.telephone}' est invalide (doit être >= 8 chiffres)."
        ))
    else:
        resolved_rules.append("format_telephone")
        
    # CIN Format
    if patient.cin and not check_cin_format(patient.cin):
        detected_issues.append((
            "format_cin",
            QualitySeverity.WARNING,
            f"Format du CIN '{patient.cin}' est invalide (doit contenir exactement 8 chiffres)."
        ))
    else:
        resolved_rules.append("format_cin")

    # 4. Save/Update detected issues in DB
    saved_issues = []
    
    # Process detected issues
    for rule_name, severity, message in detected_issues:
        existing = db.query(QualityIssue).filter(
            QualityIssue.entity_type == "patient",
            QualityIssue.entity_id == patient.id,
            QualityIssue.rule_name == rule_name
        ).first()
        
        if existing:
            # If was resolved, reopen it. Update description and severity
            existing.is_resolved = False
            existing.severity = severity
            existing.message = message
            existing.updated_at = datetime.utcnow()
            saved_issues.append(existing)
        else:
            new_issue = QualityIssue(
                id=gen_uuid(),
                entity_type="patient",
                entity_id=patient.id,
                rule_name=rule_name,
                severity=severity,
                message=message,
                is_resolved=False,
                created_at=datetime.utcnow()
            )
            db.add(new_issue)
            saved_issues.append(new_issue)

    # Resolve fixed issues
    if resolved_rules:
        db.query(QualityIssue).filter(
            QualityIssue.entity_type == "patient",
            QualityIssue.entity_id == patient.id,
            QualityIssue.rule_name.in_(resolved_rules)
        ).update({"is_resolved": True, "updated_at": datetime.utcnow()}, synchronize_session=False)

    db.commit()
    return saved_issues


def scan_all_patients_quality(db: Session) -> List[QualityIssue]:
    """Scans all patients and updates the quality issues table."""
    patients = db.query(Patient).all()
    for patient in patients:
        run_quality_checks_for_patient(db, patient)
        
    return db.query(QualityIssue).filter(QualityIssue.is_resolved == False).all()  # noqa: E712


def generate_quality_report_pdf(db: Session) -> bytes:
    """
    Generates a PDF data quality audit report using ReportLab.
    Returns the PDF content as bytes.
    """
    # 1. Query Statistics
    total_patients = db.query(Patient).count()
    
    # Count of patients with unresolved issues
    patients_with_issues = db.query(QualityIssue.entity_id).filter(
        QualityIssue.entity_type == "patient",
        QualityIssue.is_resolved == False  # noqa: E712
    ).distinct().count()
    
    clean_patients = total_patients - patients_with_issues
    quality_score = (clean_patients / total_patients * 100) if total_patients > 0 else 100.0
    
    # Issues breakdown by severity
    critical_count = db.query(QualityIssue).filter(
        QualityIssue.severity == QualitySeverity.CRITICAL,
        QualityIssue.is_resolved == False  # noqa: E712
    ).count()
    
    warning_count = db.query(QualityIssue).filter(
        QualityIssue.severity == QualitySeverity.WARNING,
        QualityIssue.is_resolved == False  # noqa: E712
    ).count()
    
    total_issues = critical_count + warning_count
    
    # Open duplicates count
    unresolved_duplicates = db.query(PotentialDuplicate).filter(
        PotentialDuplicate.status == DuplicateStatus.OPEN
    ).count()
    
    # Top issues table data (critical first, then warnings)
    top_issues = db.query(QualityIssue, Patient).join(
        Patient, QualityIssue.entity_id == Patient.id
    ).filter(
        QualityIssue.is_resolved == False  # noqa: E712
    ).order_by(
        QualityIssue.severity == QualitySeverity.CRITICAL,  # critical rows first
        QualityIssue.created_at.desc()
    ).limit(15).all()

    # 2. Build PDF Document
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=40,
        leftMargin=40,
        topMargin=40,
        bottomMargin=40
    )
    
    styles = getSampleStyleSheet()
    
    # Custom Styles
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Heading1'],
        fontSize=24,
        leading=28,
        textColor=colors.HexColor('#1E293B'),
        spaceAfter=15
    )
    
    section_style = ParagraphStyle(
        'SectionHeading',
        parent=styles['Heading2'],
        fontSize=16,
        leading=20,
        textColor=colors.HexColor('#0F172A'),
        spaceBefore=15,
        spaceAfter=10
    )
    
    normal_style = styles['Normal']
    
    meta_style = ParagraphStyle(
        'MetaText',
        parent=styles['Normal'],
        fontSize=10,
        textColor=colors.HexColor('#64748B'),
        spaceAfter=20
    )
    
    elements = []
    
    # Header Section
    elements.append(Paragraph("Rapport de Qualité des Données", title_style))
    generation_time = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    elements.append(Paragraph(f"Généré le: {generation_time} | Acteur: IA DoctorSina", meta_style))
    elements.append(Spacer(1, 10))
    
    # Executive Summary Dashboard Table
    summary_data = [
        [Paragraph("<b>Métrique</b>", normal_style), Paragraph("<b>Valeur</b>", normal_style), Paragraph("<b>Statut</b>", normal_style)],
        [Paragraph("Score de Qualité Global", normal_style), f"{quality_score:.1f}%", "Excellent" if quality_score >= 95 else "Avertissement"],
        [Paragraph("Total Patients", normal_style), str(total_patients), "N/A"],
        [Paragraph("Dossiers Sains (Sans Anomalie)", normal_style), str(clean_patients), "N/A"],
        [Paragraph("Total Anomalies Ouvertes", normal_style), str(total_issues), "Critique" if critical_count > 0 else "Normal"],
        [Paragraph("Doublons Potentiels Non Résolus", normal_style), str(unresolved_duplicates), "Action Requise" if unresolved_duplicates > 0 else "Sain"]
    ]
    
    t_summary = Table(summary_data, colWidths=[200, 150, 150])
    t_summary.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (2, 0), colors.HexColor('#F1F5F9')),
        ('TEXTCOLOR', (0, 0), (2, 0), colors.HexColor('#0F172A')),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
        ('TOPPADDING', (0, 0), (-1, -1), 8),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#E2E8F0')),
        ('BACKGROUND', (1, 1), (1, 1), colors.HexColor('#ECFDF5') if quality_score >= 95 else colors.HexColor('#FEF2F2')),
    ]))
    
    elements.append(Paragraph("1. Résumé Exécutif", section_style))
    elements.append(t_summary)
    elements.append(Spacer(1, 20))
    
    # Severity Breakdown
    elements.append(Paragraph("2. Répartition des Anomalies", section_style))
    breakdown_data = [
        [Paragraph("<b>Gravité</b>", normal_style), Paragraph("<b>Nombre</b>", normal_style), Paragraph("<b>Description</b>", normal_style)],
        [Paragraph("<font color='red'>Critique</font>", normal_style), str(critical_count), "Champs manquants obligatoires ou incohérences graves (ex: date dans le futur)"],
        [Paragraph("<font color='orange'>Avertissement</font>", normal_style), str(warning_count), "Erreurs de format (emails, téléphones) ou champs secondaires manquants"]
    ]
    t_breakdown = Table(breakdown_data, colWidths=[100, 80, 320])
    t_breakdown.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (2, 0), colors.HexColor('#F1F5F9')),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
        ('TOPPADDING', (0, 0), (-1, -1), 8),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#E2E8F0')),
    ]))
    elements.append(t_breakdown)
    elements.append(Spacer(1, 20))

    # Top Unresolved Critical Issues Table
    elements.append(Paragraph("3. Liste des Principales Anomalies (Critiques et Avertissements)", section_style))
    if not top_issues:
        elements.append(Paragraph("Aucune anomalie critique ouverte dans le système. Vos données sont saines.", normal_style))
    else:
        crit_data = [
            [Paragraph("<b>Patient</b>", normal_style), Paragraph("<b>Règle de validation</b>", normal_style), Paragraph("<b>Message d'erreur</b>", normal_style)]
        ]
        for issue, patient in top_issues:
            patient_name = f"{patient.nom} {patient.prenom}"
            crit_data.append([
                Paragraph(patient_name, normal_style),
                Paragraph(issue.rule_name, normal_style),
                Paragraph(issue.message, normal_style)
            ])
            
        t_crit = Table(crit_data, colWidths=[150, 120, 230])
        t_crit.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (2, 0), colors.HexColor('#F1F5F9')),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#E2E8F0')),
        ]))
        elements.append(t_crit)
        
    doc.build(elements)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes
