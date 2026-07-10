"""
Every connector type (REST, SQL, CSV, and later GraphQL, SOAP, NoSQL,
FTP, SFTP, Email, XML, Excel, JSON) implements this interface.

To add a new connector type:
1. Subclass BaseConnector
2. Implement test_connection()
3. Implement fetch_data() (Module 2 - Import)
4. Implement push_data() (Module 3 - Export)
5. Register it in registry.py against its ConnectorType

That's it - the API layer, versioning, and supervision logic never change.
"""
from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any, Iterable, Optional


class ConnectorFetchError(Exception):
    """Raised when a connector can't read data for an import job (bad config,
    unreachable source, missing query/table, etc.). Caught by the import
    service and recorded in the run's error_log rather than crashing."""
    pass


class ConnectorPushError(Exception):
    """Raised when a connector can't write data for an export job (bad
    config, unreachable destination, rejected payload, etc.). Caught by the
    export service and recorded in the run's error_log rather than crashing."""
    pass


@dataclass
class ConnectionTestResult:
    success: bool
    message: str
    response_time_ms: Optional[int] = None


class BaseConnector(ABC):
    def __init__(self, config: dict[str, Any]):
        self.config = config

    @abstractmethod
    def test_connection(self) -> ConnectionTestResult:
        """
        Attempt to connect using self.config and return a result.
        Must never raise - catch exceptions internally and return
        ConnectionTestResult(success=False, message=str(e)).
        """
        raise NotImplementedError

    @abstractmethod
    def fetch_data(self, source_config: dict[str, Any]) -> Iterable[dict]:
        """
        Read records for Module 2 (Import) using self.config for connection
        details and source_config for what/how to read this run (query,
        endpoint, path, incremental cursor, etc.).

        Must yield/return plain dicts (one per record). Raise
        ConnectorFetchError on failure - the import service catches this
        and logs it on the run rather than crashing the whole run.
        """
        raise NotImplementedError

    @abstractmethod
    def push_data(self, records: Iterable[dict], target_config: dict[str, Any]) -> dict[str, Any]:
        """
        Write records for Module 3 (Export) using self.config for connection
        details and target_config for where/how to write this run (endpoint,
        table, method, etc.).

        Must return a dict with at least {"written": <count>}. Raise
        ConnectorPushError on failure - the export service catches this and
        logs it on the run rather than crashing the whole run.
        """
        raise NotImplementedError

    def validate_config(self) -> list[str]:
        """
        Return a list of human-readable errors for missing/invalid config keys.
        Empty list = config is valid. Override per connector type.
        """
        return []