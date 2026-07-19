"""
Module 5 - Canonical DoctorSina field dictionary

Static reference data (like ConnectorType in Module 1) rather than a DB
table - these are the target fields every source column gets matched
against. Based on the cahier des charges (section "IA Mapping" + Module 6's
duplicate-detection criteria, since both need the same canonical patient
fields). Extend this dict as new domain entities/fields are added.

Each canonical field lists synonyms in French and English (common variants
seen in real source systems) to seed fuzzy matching before any learning
happens.
"""

CANONICAL_FIELDS: dict[str, dict] = {
    "nom": {
        "label": "Nom",
        "synonyms": ["nom", "last name", "lastname", "surname", "nom de famille", "family name"],
    },
    "prenom": {
        "label": "Prénom",
        "synonyms": ["prenom", "prénom", "first name", "firstname", "given name"],
    },
    "nom_complet": {
        "label": "Nom Complet",
        "synonyms": ["nom complet", "full name", "fullname", "patient_name", "patient name", "nom patient"],
    },
    "sexe": {
        "label": "Sexe",
        "synonyms": ["sexe", "gender", "sex"],
    },
    "date_naissance": {
        "label": "Date de naissance",
        "synonyms": ["date naissance", "date de naissance", "birth date", "birthdate", "date_of_birth", "dob"],
    },
    "adresse": {
        "label": "Adresse",
        "synonyms": ["adresse", "address", "adresse postale", "home address"],
    },
    "telephone": {
        "label": "Téléphone",
        "synonyms": ["telephone", "téléphone", "phone", "phone number", "tel", "numero telephone", "mobile"],
    },
    "email": {
        "label": "Email",
        "synonyms": ["email", "e-mail", "mail", "adresse email", "courriel"],
    },
    "cin": {
        "label": "Numéro CIN",
        "synonyms": ["cin", "numero cin", "national id", "carte identite", "id number", "identity number"],
    },
    "numero_assurance": {
        "label": "Numéro Assurance",
        "synonyms": ["numero assurance", "insurance number", "assurance", "police number", "policy number"],
    },
    "diagnostic": {
        "label": "Diagnostic",
        "synonyms": ["diagnostic", "diagnosis", "condition", "pathologie"],
    },
    "prescription": {
        "label": "Prescription",
        "synonyms": ["prescription", "ordonnance", "medication", "medicament", "traitement"],
    },
}


def list_canonical_fields() -> list[dict]:
    return [{"key": key, **value} for key, value in CANONICAL_FIELDS.items()]