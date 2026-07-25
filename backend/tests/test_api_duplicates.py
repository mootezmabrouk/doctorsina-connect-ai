import pytest
from datetime import date
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from sqlalchemy.orm import sessionmaker

from database import Base, get_db
from main import app
from models.patient import Patient
from models.potential_duplicate import PotentialDuplicate, DuplicateStatus


@pytest.fixture(name="client_db")
def fixture_client_db():
    # Setup SQLite memory database for API test integration
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    
    # Create tables
    Base.metadata.create_all(bind=engine)
    
    # Dependency override function
    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()
            
    # Apply override
    app.dependency_overrides[get_db] = override_get_db
    
    # Provide both the SessionLocal and client
    client = TestClient(app)
    db = TestingSessionLocal()
    try:
        yield client, db
    finally:
        db.close()
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=engine)


def test_create_patient_api(client_db):
    client, db = client_db
    
    # Create first patient
    response = client.post("/patients", json={
        "nom": "Khemiri",
        "prenom": "Anis",
        "date_naissance": "1994-04-15",
        "sexe": "M",
        "telephone": "22111333",
        "email": "anis@example.com",
        "cin": "09876543",
        "numero_assurance": "INS-777",
        "adresse": "Tunis"
    })
    assert response.status_code == 201
    data = response.json()
    assert data["nom"] == "Khemiri"
    assert data["prenom"] == "Anis"
    assert data["cin"] == "09876543"
    
    # Create duplicate patient (similar details)
    response_dup = client.post("/patients", json={
        "nom": "Khemiri",
        "prenom": "Aniss",  # Typo
        "date_naissance": "1994-04-15",
        "telephone": "22111333",
        "email": "anis@example.com",
        "adresse": "Tunis, La Marsa"
    })
    assert response_dup.status_code == 201
    
    # Retrieve duplicates list
    resp_dups = client.get("/duplicates")
    assert resp_dups.status_code == 200
    dups_list = resp_dups.json()
    assert len(dups_list) == 1
    assert dups_list[0]["score"] >= 0.85
    assert dups_list[0]["patient_a"]["nom"] == "Khemiri"
    
    # Resolve duplicate (Ignore)
    dup_id = dups_list[0]["id"]
    resp_resolve = client.post(f"/duplicates/{dup_id}/resolve", json={
        "action": "ignore",
        "resolved_by": "test_agent"
    })
    assert resp_resolve.status_code == 200
    assert resp_resolve.json()["status"] == "ignored"
    
    # Verify duplicates list is empty now (filtered to open duplicates)
    resp_dups_empty = client.get("/duplicates")
    assert len(resp_dups_empty.json()) == 0


def test_resolve_merge_api(client_db):
    client, db = client_db
    
    # Create master patient
    resp_a = client.post("/patients", json={
        "nom": "Haddad",
        "prenom": "Selim",
        "email": "selim@example.com"
    })
    patient_a_id = resp_a.json()["id"]
    
    # Create secondary patient with phone details
    resp_b = client.post("/patients", json={
        "nom": "Haddad",
        "prenom": "Selim",
        "telephone": "99123456"
    })
    patient_b_id = resp_b.json()["id"]
    
    # Get the duplicate ID
    resp_dups = client.get("/duplicates")
    dup_id = resp_dups.json()[0]["id"]
    
    # Merge B into A
    resp_merge = client.post(f"/duplicates/{dup_id}/resolve", json={
        "action": "merge",
        "master_patient_id": patient_a_id,
        "resolved_by": "test_agent"
    })
    assert resp_merge.status_code == 200
    assert resp_merge.json()["status"] == "merged"
    
    # Verify Patient B was deleted
    resp_check_b = client.get(f"/patients/{patient_b_id}")
    assert resp_check_b.status_code == 404
    
    # Verify Patient A contains the phone number now
    resp_check_a = client.get(f"/patients/{patient_a_id}")
    assert resp_check_a.status_code == 200
    assert resp_check_a.json()["telephone"] == "99123456"
    assert resp_check_a.json()["email"] == "selim@example.com"
