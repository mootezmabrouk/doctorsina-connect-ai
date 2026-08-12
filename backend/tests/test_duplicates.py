import pytest
from datetime import date, datetime
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from database import Base
from models.patient import Patient
from models.potential_duplicate import PotentialDuplicate, DuplicateStatus
from services.duplicate_service import (
    calculate_similarity,
    check_and_create_duplicates_for_patient,
    resolve_duplicate,
    list_potential_duplicates
)


@pytest.fixture(name="db_session")
def fixture_db_session():
    # Use SQLite memory database for testing
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    
    # Create tables
    Base.metadata.create_all(bind=engine)
    
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)


def test_calculate_similarity_exact_identifiers():
    # Setup test patients
    p1 = Patient(
        id="1",
        nom="Mabrouk",
        prenom="Mootez",
        cin="11223344",
        numero_assurance="INS999"
    )
    
    # Same CIN, different names
    p2 = Patient(
        id="2",
        nom="Doe",
        prenom="John",
        cin="11223344"
    )
    
    # Same Insurance, different names
    p3 = Patient(
        id="3",
        nom="Smith",
        prenom="Alice",
        numero_assurance="INS999"
    )
    
    # Test CIN exact match
    score_cin, criteria_cin = calculate_similarity(p1, p2)
    assert score_cin == 1.0
    assert criteria_cin["cin"] == "exact"
    
    # Test Insurance exact match
    score_ins, criteria_ins = calculate_similarity(p1, p3)
    assert score_ins == 1.0
    assert criteria_ins["numero_assurance"] == "exact"


def test_calculate_similarity_fuzzy_and_weights():
    # Name match: weight 0.4. Since name is exact, score = 0.4
    # DOB match: weight 0.2. Match -> score = 0.2
    # Email match: weight 0.2. Match -> score = 0.2
    # Phone match: weight 0.2. Match -> score = 0.2
    # Total score should be 1.0
    
    p1 = Patient(
        id="1",
        nom="Dupont",
        prenom="Jean",
        date_naissance=date(1985, 5, 12),
        email="jean.dupont@example.com",
        telephone="+216 99 888 777"
    )
    
    # Very similar name, same DOB, same email, same normalized phone
    p2 = Patient(
        id="2",
        nom="Dupond",
        prenom="Jean",
        date_naissance=date(1985, 5, 12),
        email="jean.dupont@example.com",
        telephone="99888777"
    )
    
    score, criteria = calculate_similarity(p1, p2)
    assert score >= 0.90  # High score due to minor name typo
    assert criteria["dob_match"] is True
    assert criteria["email_match"] is True
    assert criteria["phone_match"] is True
    
    # Patient with same name, but completely different details
    p3 = Patient(
        id="3",
        nom="Dupont",
        prenom="Jean",
        date_naissance=date(1990, 1, 1),
        email="other@example.com",
        telephone="11111111"
    )
    
    score_diff, criteria_diff = calculate_similarity(p1, p3)
    # Name weight is 0.5 (score = 1.0 * 0.5 = 0.5), other fields are 0.0
    # Weighted average should be 0.5
    assert score_diff == 0.5
    assert criteria_diff["dob_match"] is False
    assert criteria_diff["email_match"] is False
    assert criteria_diff["phone_match"] is False


def test_check_and_create_duplicates(db_session):
    p1 = Patient(
        id="p1",
        nom="Ben Ali",
        prenom="Sami",
        date_naissance=date(1978, 10, 30),
        telephone="55666777"
    )
    p2 = Patient(
        id="p2",
        nom="Ben Ali",
        prenom="Samy", # fuzzy match
        date_naissance=date(1978, 10, 30), # exact match
        telephone="55-666-777" # exact normalized match
    )
    
    db_session.add(p1)
    db_session.add(p2)
    db_session.commit()
    
    duplicates = check_and_create_duplicates_for_patient(db_session, p1)
    
    assert len(duplicates) == 1
    dup = duplicates[0]
    assert dup.score >= 0.90
    assert dup.status == DuplicateStatus.OPEN
    assert dup.patient_a_id == "p1"
    assert dup.patient_b_id == "p2"
    
    # Query duplicates endpoint logic
    open_dups = list_potential_duplicates(db_session)
    assert len(open_dups) == 1


def test_resolve_duplicate_ignore(db_session):
    p1 = Patient(id="p1", nom="A", prenom="B")
    p2 = Patient(id="p2", nom="A", prenom="B")
    db_session.add_all([p1, p2])
    db_session.commit()
    
    dups = check_and_create_duplicates_for_patient(db_session, p1)
    dup_id = dups[0].id
    
    resolved = resolve_duplicate(db_session, dup_id, action="ignore", resolved_by="admin")
    assert resolved is not None
    assert resolved.status == DuplicateStatus.IGNORED
    assert resolved.resolved_by == "admin"
    assert resolved.resolved_at is not None
    
    # Verify patients still exist
    assert db_session.query(Patient).count() == 2


def test_resolve_duplicate_merge(db_session):
    # Patient A has email but no phone
    p1 = Patient(
        id="p1",
        nom="Martin",
        prenom="Paul",
        email="paul@example.com"
    )
    # Patient B has phone but no email
    p2 = Patient(
        id="p2",
        nom="Martin",
        prenom="Paul",
        telephone="22333444"
    )
    db_session.add_all([p1, p2])
    db_session.commit()
    
    dups = check_and_create_duplicates_for_patient(db_session, p1)
    dup_id = dups[0].id
    
    # Merge p2 into p1
    resolved = resolve_duplicate(
        db_session, 
        dup_id, 
        action="merge", 
        master_patient_id="p1", 
        resolved_by="admin"
    )
    
    assert resolved is not None
    assert resolved.status == DuplicateStatus.MERGED
    
    # Verify secondary patient (p2) is deleted
    assert db_session.query(Patient).filter(Patient.id == "p2").first() is None
    
    # Verify master patient (p1) is updated with p2's phone
    master = db_session.query(Patient).filter(Patient.id == "p1").first()
    assert master is not None
    assert master.email == "paul@example.com"
    assert master.telephone == "22333444"
