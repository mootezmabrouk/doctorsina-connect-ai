import time
from typing import Any, Iterable

from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError

from plugins.base import BaseConnector, ConnectionTestResult, ConnectorFetchError, ConnectorPushError


class SqlDbConnector(BaseConnector):
    """
    Expected config keys:
    - dialect (required): "postgresql" | "mysql" | "mssql" | "oracle" | "sqlite"
    - host, port, database, username, password: standard connection params
      (not required for sqlite - use 'database' as file path instead)
    - driver (optional): e.g. "psycopg2" for postgres, "pymysql" for mysql
    - timeout_seconds (optional): default 10

    Module 2 (fetch_data) source_config keys:
    - query (optional): a raw SELECT statement to run as-is
    - table (optional): used instead of 'query' -> "SELECT * FROM {table}"
      (exactly one of query/table must be provided)
    - incremental_field / incremental_cursor (optional): injected automatically
      by the import service for incremental jobs. Only applied when using
      'table' (adds "WHERE {field} > :cursor"); if you pass a raw 'query',
      include your own incremental filter using a ':cursor' bind param.

    Module 3 (push_data) target_config keys:
    - table (required): destination table name
    - mode (optional): "insert" (default) | "upsert" (requires 'conflict_column';
      uses ON CONFLICT DO UPDATE - Postgres-specific)
    - conflict_column (required if mode == "upsert"): unique/PK column to
      detect conflicts on
    """

    DIALECT_DEFAULT_DRIVER = {
        "postgresql": "psycopg2",
        "mysql": "pymysql",
        "mssql": "pyodbc",
    }

    def validate_config(self) -> list[str]:
        errors = []
        dialect = self.config.get("dialect")
        if not dialect:
            errors.append("dialect is required")
        if dialect and dialect != "sqlite":
            for key in ("host", "database", "username"):
                if not self.config.get(key):
                    errors.append(f"{key} is required for dialect '{dialect}'")
        return errors

    def _build_url(self) -> str:
        dialect = self.config["dialect"]
        if dialect == "sqlite":
            return f"sqlite:///{self.config.get('database', ':memory:')}"

        driver = self.config.get("driver", self.DIALECT_DEFAULT_DRIVER.get(dialect, ""))
        driver_part = f"+{driver}" if driver else ""
        user = self.config.get("username", "")
        pwd = self.config.get("password", "")
        host = self.config.get("host", "")
        port = self.config.get("port", "")
        db = self.config.get("database", "")

        auth = f"{user}:{pwd}@" if user else ""
        port_part = f":{port}" if port else ""
        return f"{dialect}{driver_part}://{auth}{host}{port_part}/{db}"

    def test_connection(self) -> ConnectionTestResult:
        errors = self.validate_config()
        if errors:
            return ConnectionTestResult(success=False, message="; ".join(errors))

        timeout = self.config.get("timeout_seconds", 10)
        start = time.monotonic()
        try:
            url = self._build_url()
            engine = create_engine(url, connect_args={"connect_timeout": timeout} if self.config["dialect"] != "sqlite" else {})
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            elapsed_ms = int((time.monotonic() - start) * 1000)
            return ConnectionTestResult(success=True, message="Connection successful", response_time_ms=elapsed_ms)
        except SQLAlchemyError as e:
            elapsed_ms = int((time.monotonic() - start) * 1000)
            return ConnectionTestResult(success=False, message=f"DB error: {e}", response_time_ms=elapsed_ms)
        except Exception as e:
            elapsed_ms = int((time.monotonic() - start) * 1000)
            return ConnectionTestResult(success=False, message=f"Connection failed: {e}", response_time_ms=elapsed_ms)

    def fetch_data(self, source_config: dict[str, Any]) -> Iterable[dict]:
        errors = self.validate_config()
        if errors:
            raise ConnectorFetchError("; ".join(errors))

        query = source_config.get("query")
        table = source_config.get("table")
        incremental_field = source_config.get("incremental_field")
        incremental_cursor = source_config.get("incremental_cursor")

        if not query and not table:
            raise ConnectorFetchError("source_config must include either 'query' or 'table'")

        params: dict[str, Any] = {}

        if not query:
            query = f"SELECT * FROM {table}"
            if incremental_field and incremental_cursor:
                query += f" WHERE {incremental_field} > :cursor"
                params["cursor"] = incremental_cursor
        elif incremental_field and incremental_cursor and ":cursor" in query:
            params["cursor"] = incremental_cursor

        try:
            engine = create_engine(self._build_url())
            with engine.connect() as conn:
                result = conn.execute(text(query), params)
                columns = list(result.keys())
                for row in result:
                    yield dict(zip(columns, row))
        except SQLAlchemyError as e:
            raise ConnectorFetchError(f"SQL fetch failed: {e}") from e

    def push_data(self, records: Iterable[dict], target_config: dict[str, Any]) -> dict[str, Any]:
        errors = self.validate_config()
        if errors:
            raise ConnectorPushError("; ".join(errors))

        table = target_config.get("table")
        if not table:
            raise ConnectorPushError("target_config must include 'table'")

        records_list = [r for r in records if isinstance(r, dict)]
        if not records_list:
            return {"written": 0}

        mode = target_config.get("mode", "insert")
        columns = sorted({key for row in records_list for key in row.keys()})
        col_list = ", ".join(columns)
        placeholders = ", ".join(f":{c}" for c in columns)

        if mode == "upsert":
            conflict_column = target_config.get("conflict_column")
            if not conflict_column:
                raise ConnectorPushError("target_config['conflict_column'] is required for mode='upsert'")
            update_clause = ", ".join(f"{c} = EXCLUDED.{c}" for c in columns if c != conflict_column)
            query = (
                f"INSERT INTO {table} ({col_list}) VALUES ({placeholders}) "
                f"ON CONFLICT ({conflict_column}) DO UPDATE SET {update_clause}"
            )
        else:
            query = f"INSERT INTO {table} ({col_list}) VALUES ({placeholders})"

        written = 0
        try:
            engine = create_engine(self._build_url())
            with engine.begin() as conn:
                for row in records_list:
                    full_row = {c: row.get(c) for c in columns}
                    conn.execute(text(query), full_row)
                    written += 1
        except SQLAlchemyError as e:
            raise ConnectorPushError(f"SQL push failed after {written} record(s): {e}") from e

        return {"written": written}