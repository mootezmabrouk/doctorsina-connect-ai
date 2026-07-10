"""
Central registry mapping ConnectorType -> implementation class.

Implemented this week: REST_API, SQL_DB, CSV.
Stubbed for future weeks: GRAPHQL, SOAP, NOSQL_DB, EXCEL, XML, JSON_FILE, FTP, SFTP, EMAIL.

Stubs raise NotImplementedError with a clear message when actually tested,
but they still exist as manageable connectors (create/configure/version/
activate work fine - only 'test', 'fetch_data', and 'push_data' are blocked)
so Module 1's CRUD is complete for all 12 types even before every protocol
is implemented.
"""
from typing import Any, Iterable

from plugins.base import (
    BaseConnector, ConnectionTestResult, ConnectorFetchError, ConnectorPushError
)
from plugins.rest_connector import RestApiConnector
from plugins.sql_connector import SqlDbConnector
from plugins.csv_connector import CsvConnector
from models.connector import ConnectorType


class NotYetImplementedConnector(BaseConnector):
    def test_connection(self) -> ConnectionTestResult:
        return ConnectionTestResult(
            success=False,
            message="This connector type is registered but its test logic isn't implemented yet.",
        )

    def fetch_data(self, source_config: dict[str, Any]) -> Iterable[dict]:
        raise ConnectorFetchError(
            "This connector type is registered but data import isn't implemented yet."
        )

    def push_data(self, records: Iterable[dict], target_config: dict[str, Any]) -> dict[str, Any]:
        raise ConnectorPushError(
            "This connector type is registered but data export isn't implemented yet."
        )


CONNECTOR_REGISTRY: dict[ConnectorType, type[BaseConnector]] = {
    ConnectorType.REST_API: RestApiConnector,
    ConnectorType.SQL_DB: SqlDbConnector,
    ConnectorType.CSV: CsvConnector,
    ConnectorType.GRAPHQL: NotYetImplementedConnector,
    ConnectorType.SOAP: NotYetImplementedConnector,
    ConnectorType.NOSQL_DB: NotYetImplementedConnector,
    ConnectorType.EXCEL: NotYetImplementedConnector,
    ConnectorType.XML: NotYetImplementedConnector,
    ConnectorType.JSON_FILE: NotYetImplementedConnector,
    ConnectorType.FTP: NotYetImplementedConnector,
    ConnectorType.SFTP: NotYetImplementedConnector,
    ConnectorType.EMAIL: NotYetImplementedConnector,
}


def get_connector_instance(connector_type: ConnectorType, config: dict) -> BaseConnector:
    connector_class = CONNECTOR_REGISTRY.get(connector_type, NotYetImplementedConnector)
    return connector_class(config)