from datetime import datetime

from sqlalchemy.orm import Session

from plugins.registry import get_connector_instance
from models.connector import Connector, ConnectorVersion, ConnectorLog, ConnectorStatus, TestResultStatus
from schemas.connector import ConnectorCreate, ConnectorUpdate


class ConnectorNotFound(Exception):
    pass


def create_connector(db: Session, data: ConnectorCreate) -> Connector:
    connector = Connector(
        name=data.name,
        description=data.description,
        type=data.type,
        config=data.config,
        created_by=data.created_by,
        current_version=1,
        status=ConnectorStatus.UNTESTED,
        is_enabled=False,
    )
    db.add(connector)
    db.flush()  # get connector.id before creating the version row

    version = ConnectorVersion(
        connector_id=connector.id,
        version_number=1,
        config_snapshot=data.config,
        change_note="Initial creation",
        changed_by=data.created_by,
    )
    db.add(version)
    db.commit()
    db.refresh(connector)
    return connector


def list_connectors(db: Session, type_filter: str | None = None, status_filter: str | None = None) -> list[Connector]:
    query = db.query(Connector)
    if type_filter:
        query = query.filter(Connector.type == type_filter)
    if status_filter:
        query = query.filter(Connector.status == status_filter)
    return query.order_by(Connector.created_at.desc()).all()


def get_connector(db: Session, connector_id: str) -> Connector:
    connector = db.query(Connector).filter(Connector.id == connector_id).first()
    if not connector:
        raise ConnectorNotFound(connector_id)
    return connector


def update_connector(db: Session, connector_id: str, data: ConnectorUpdate) -> Connector:
    """'Configurer un connecteur' - any config change creates a new version."""
    connector = get_connector(db, connector_id)

    if data.name is not None:
        connector.name = data.name
    if data.description is not None:
        connector.description = data.description

    if data.config is not None:
        connector.config = data.config
        connector.current_version += 1
        connector.status = ConnectorStatus.UNTESTED  # config changed, must be re-tested

        version = ConnectorVersion(
            connector_id=connector.id,
            version_number=connector.current_version,
            config_snapshot=data.config,
            change_note=data.change_note,
            changed_by=data.changed_by,
        )
        db.add(version)

    connector.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(connector)
    return connector


def delete_connector(db: Session, connector_id: str) -> None:
    connector = get_connector(db, connector_id)
    db.delete(connector)
    db.commit()


def set_enabled(db: Session, connector_id: str, enabled: bool) -> Connector:
    connector = get_connector(db, connector_id)
    connector.is_enabled = enabled
    connector.status = ConnectorStatus.ACTIVE if enabled else ConnectorStatus.INACTIVE
    connector.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(connector)
    return connector


def list_versions(db: Session, connector_id: str) -> list[ConnectorVersion]:
    get_connector(db, connector_id)  # 404 if missing
    return (
        db.query(ConnectorVersion)
        .filter(ConnectorVersion.connector_id == connector_id)
        .order_by(ConnectorVersion.version_number.desc())
        .all()
    )


def rollback_to_version(db: Session, connector_id: str, version_number: int, changed_by: str | None = None) -> Connector:
    connector = get_connector(db, connector_id)
    target = (
        db.query(ConnectorVersion)
        .filter(ConnectorVersion.connector_id == connector_id, ConnectorVersion.version_number == version_number)
        .first()
    )
    if not target:
        raise ConnectorNotFound(f"version {version_number} of connector {connector_id}")

    return update_connector(
        db,
        connector_id,
        ConnectorUpdate(
            config=target.config_snapshot,
            change_note=f"Rollback to version {version_number}",
            changed_by=changed_by,
        ),
    )


def test_connector(db: Session, connector_id: str, event_type: str = "TEST") -> ConnectorLog:
    """'Tester un connecteur' (manual) and 'Superviser un connecteur' (scheduled) both land here."""
    connector = get_connector(db, connector_id)
    instance = get_connector_instance(connector.type, connector.config)
    result = instance.test_connection()

    status = TestResultStatus.SUCCESS if result.success else TestResultStatus.FAILURE

    log = ConnectorLog(
        connector_id=connector.id,
        event_type=event_type,
        status=status,
        response_time_ms=result.response_time_ms,
        message=result.message,
    )
    db.add(log)

    connector.last_tested_at = datetime.utcnow()
    connector.last_test_status = status
    connector.last_test_message = result.message
    if status == TestResultStatus.FAILURE and connector.is_enabled:
        connector.status = ConnectorStatus.ERROR

    db.commit()
    db.refresh(log)
    return log


def get_logs(db: Session, connector_id: str, limit: int = 50) -> list[ConnectorLog]:
    get_connector(db, connector_id)
    return (
        db.query(ConnectorLog)
        .filter(ConnectorLog.connector_id == connector_id)
        .order_by(ConnectorLog.created_at.desc())
        .limit(limit)
        .all()
    )