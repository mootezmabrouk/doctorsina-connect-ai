from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from schemas.connector import (
    ConnectorCreate, ConnectorUpdate, ConnectorOut,
    ConnectorVersionOut, ConnectorLogOut,
)
from services import connector_service as svc
from services.connector_service import ConnectorNotFound

router = APIRouter(prefix="/connectors", tags=["Connectors"])


def _not_found(e: ConnectorNotFound):
    raise HTTPException(status_code=404, detail=str(e))


# ---------- Créer / Lister / Consulter ----------

@router.post("", response_model=ConnectorOut, status_code=201)
def create_connector(payload: ConnectorCreate, db: Session = Depends(get_db)):
    return svc.create_connector(db, payload)


@router.get("", response_model=list[ConnectorOut])
def list_connectors(type: Optional[str] = None, status: Optional[str] = None, db: Session = Depends(get_db)):
    return svc.list_connectors(db, type_filter=type, status_filter=status)


@router.get("/{connector_id}", response_model=ConnectorOut)
def get_connector(connector_id: str, db: Session = Depends(get_db)):
    try:
        return svc.get_connector(db, connector_id)
    except ConnectorNotFound as e:
        _not_found(e)


# ---------- Configurer ----------

@router.put("/{connector_id}", response_model=ConnectorOut)
def update_connector(connector_id: str, payload: ConnectorUpdate, db: Session = Depends(get_db)):
    try:
        return svc.update_connector(db, connector_id, payload)
    except ConnectorNotFound as e:
        _not_found(e)


@router.delete("/{connector_id}", status_code=204)
def delete_connector(connector_id: str, db: Session = Depends(get_db)):
    try:
        svc.delete_connector(db, connector_id)
    except ConnectorNotFound as e:
        _not_found(e)


# ---------- Activer / Désactiver ----------

@router.patch("/{connector_id}/activate", response_model=ConnectorOut)
def activate_connector(connector_id: str, db: Session = Depends(get_db)):
    try:
        return svc.set_enabled(db, connector_id, True)
    except ConnectorNotFound as e:
        _not_found(e)


@router.patch("/{connector_id}/deactivate", response_model=ConnectorOut)
def deactivate_connector(connector_id: str, db: Session = Depends(get_db)):
    try:
        return svc.set_enabled(db, connector_id, False)
    except ConnectorNotFound as e:
        _not_found(e)


# ---------- Tester ----------

@router.post("/{connector_id}/test", response_model=ConnectorLogOut)
def test_connector(connector_id: str, db: Session = Depends(get_db)):
    try:
        return svc.test_connector(db, connector_id, event_type="TEST")
    except ConnectorNotFound as e:
        _not_found(e)


# ---------- Versionner ----------

@router.get("/{connector_id}/versions", response_model=list[ConnectorVersionOut])
def list_versions(connector_id: str, db: Session = Depends(get_db)):
    try:
        return svc.list_versions(db, connector_id)
    except ConnectorNotFound as e:
        _not_found(e)


@router.post("/{connector_id}/versions/{version_number}/rollback", response_model=ConnectorOut)
def rollback_version(connector_id: str, version_number: int, changed_by: Optional[str] = None, db: Session = Depends(get_db)):
    try:
        return svc.rollback_to_version(db, connector_id, version_number, changed_by)
    except ConnectorNotFound as e:
        _not_found(e)


# ---------- Superviser ----------

@router.get("/{connector_id}/logs", response_model=list[ConnectorLogOut])
def get_logs(connector_id: str, limit: int = 50, db: Session = Depends(get_db)):
    try:
        return svc.get_logs(db, connector_id, limit)
    except ConnectorNotFound as e:
        _not_found(e)


@router.post("/{connector_id}/supervise", response_model=ConnectorLogOut)
def run_supervision_check(connector_id: str, db: Session = Depends(get_db)):
    """Manually trigger a supervision health-check (same logic a scheduler would call)."""
    try:
        return svc.test_connector(db, connector_id, event_type="SUPERVISION")
    except ConnectorNotFound as e:
        _not_found(e)