"""
Module 3 - Format serializers

Each function takes a list of plain dict records and returns bytes ready to
write to disk. Used only for file-based exports (no connector attached to
the ExportJob) - connector-based exports pass raw dicts to
connector.push_data() instead, since the destination is structured
(a DB table, a JSON API) rather than a flat file.
"""
import csv
import io
import json
import xml.etree.ElementTree as ET
from typing import Any, Dict, List


def to_csv(records: List[Dict[str, Any]]) -> bytes:
    if not records:
        return b""
    buffer = io.StringIO()
    fieldnames = sorted({key for row in records for key in row.keys()})
    writer = csv.DictWriter(buffer, fieldnames=fieldnames)
    writer.writeheader()
    for row in records:
        writer.writerow(row)
    return buffer.getvalue().encode("utf-8")


def to_json(records: List[Dict[str, Any]]) -> bytes:
    return json.dumps(records, default=str, ensure_ascii=False, indent=2).encode("utf-8")


def to_xml(records: List[Dict[str, Any]], root_tag: str = "records", row_tag: str = "record") -> bytes:
    root = ET.Element(root_tag)
    for row in records:
        row_el = ET.SubElement(root, row_tag)
        for key, value in row.items():
            child = ET.SubElement(row_el, str(key))
            child.text = "" if value is None else str(value)
    return ET.tostring(root, encoding="utf-8", xml_declaration=True)


def to_excel(records: List[Dict[str, Any]]) -> bytes:
    try:
        from openpyxl import Workbook
    except ImportError as e:
        raise RuntimeError(
            "openpyxl is required for EXCEL exports - add `openpyxl` to requirements.txt"
        ) from e

    wb = Workbook()
    ws = wb.active
    ws.title = "Export"

    if records:
        fieldnames = sorted({key for row in records for key in row.keys()})
        ws.append(fieldnames)
        for row in records:
            ws.append(["" if row.get(f) is None else row.get(f) for f in fieldnames])

    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()


def to_fhir(records: List[Dict[str, Any]], resource_type: str = "Patient") -> bytes:
    """
    Minimal FHIR Bundle serializer (MVP). Maps generic record fields onto a
    best-effort FHIR resource shell - this is NOT a full FHIR mapping engine
    (that's squarely Module 5's job, "IA Mapping"). It exists so Module 3's
    "export vers FHIR" requirement has a working baseline: a valid Bundle
    with one entry per record, common fields (id, name, birth_date, gender,
    email, phone) mapped where present, everything else placed under a
    generic 'extension' array so no data is silently dropped.
    """
    entries = []
    for row in records:
        resource: Dict[str, Any] = {"resourceType": resource_type}

        if "id" in row:
            resource["id"] = str(row["id"])

        name_field = row.get("name") or row.get("full_name")
        if name_field:
            resource["name"] = [{"text": str(name_field)}]

        if row.get("birth_date") or row.get("date_of_birth"):
            resource["birthDate"] = str(row.get("birth_date") or row.get("date_of_birth"))

        if row.get("gender"):
            resource["gender"] = str(row["gender"]).lower()

        telecom = []
        if row.get("email"):
            telecom.append({"system": "email", "value": str(row["email"])})
        if row.get("phone"):
            telecom.append({"system": "phone", "value": str(row["phone"])})
        if telecom:
            resource["telecom"] = telecom

        known_keys = {"id", "name", "full_name", "birth_date", "date_of_birth", "gender", "email", "phone"}
        leftover = {k: v for k, v in row.items() if k not in known_keys}
        if leftover:
            resource["extension"] = [
                {"url": f"urn:doctorsina:field:{k}", "valueString": str(v)}
                for k, v in leftover.items()
            ]

        entries.append({"resource": resource})

    bundle = {"resourceType": "Bundle", "type": "collection", "entry": entries}
    return json.dumps(bundle, default=str, ensure_ascii=False, indent=2).encode("utf-8")


SERIALIZERS = {
    "CSV": to_csv,
    "JSON": to_json,
    "XML": to_xml,
    "EXCEL": to_excel,
    "FHIR": to_fhir,
}


def serialize(records: List[Dict[str, Any]], format_name: str) -> bytes:
    serializer = SERIALIZERS.get(format_name)
    if not serializer:
        raise ValueError(f"Unsupported export format: {format_name}")
    return serializer(records)