import csv
import os
import time
from typing import Any, Iterable

from plugins.base import BaseConnector, ConnectionTestResult, ConnectorFetchError, ConnectorPushError


class CsvConnector(BaseConnector):
    """
    Expected config keys:
    - path (required): local path or mounted path to the CSV file/directory
    - delimiter (optional): default ","
    - encoding (optional): default "utf-8"

    'Testing' a file connector means: file/directory exists, is readable,
    and (if a single file) has a parsable header row.

    Module 2 (fetch_data) source_config keys:
    - path (optional): overrides config['path'] for this run
    - delimiter / encoding (optional): override config defaults for this run
    - incremental_field / incremental_cursor (optional): injected automatically
      by the import service for incremental jobs. Filtering happens in-memory
      (string comparison: row[field] > cursor) since CSV has no native query -
      fine for reasonably sized files, but a poor fit for very large ones.

    Module 3 (push_data) target_config keys:
    - path (optional): overrides config['path'] for this run - the output file
    - delimiter / encoding (optional): override config defaults for this run
    - mode (optional): "overwrite" (default) | "append"
    """

    def validate_config(self) -> list[str]:
        errors = []
        if not self.config.get("path"):
            errors.append("path is required")
        return errors

    def test_connection(self) -> ConnectionTestResult:
        errors = self.validate_config()
        if errors:
            return ConnectionTestResult(success=False, message="; ".join(errors))

        path = self.config["path"]
        delimiter = self.config.get("delimiter", ",")
        encoding = self.config.get("encoding", "utf-8")

        start = time.monotonic()
        try:
            if os.path.isdir(path):
                files = [f for f in os.listdir(path) if f.lower().endswith(".csv")]
                elapsed_ms = int((time.monotonic() - start) * 1000)
                if not files:
                    return ConnectionTestResult(success=False, message="Directory contains no CSV files", response_time_ms=elapsed_ms)
                return ConnectionTestResult(success=True, message=f"Directory OK, {len(files)} CSV file(s) found", response_time_ms=elapsed_ms)

            if not os.path.isfile(path):
                return ConnectionTestResult(success=False, message=f"File not found: {path}")

            with open(path, newline="", encoding=encoding) as f:
                reader = csv.reader(f, delimiter=delimiter)
                header = next(reader, None)
            elapsed_ms = int((time.monotonic() - start) * 1000)

            if not header:
                return ConnectionTestResult(success=False, message="File is empty or has no header row", response_time_ms=elapsed_ms)
            return ConnectionTestResult(
                success=True,
                message=f"File OK, {len(header)} column(s) detected",
                response_time_ms=elapsed_ms,
            )
        except Exception as e:
            elapsed_ms = int((time.monotonic() - start) * 1000)
            return ConnectionTestResult(success=False, message=f"Read failed: {e}", response_time_ms=elapsed_ms)

    def fetch_data(self, source_config: dict[str, Any]) -> Iterable[dict]:
        errors = self.validate_config()
        if errors:
            raise ConnectorFetchError("; ".join(errors))

        path = source_config.get("path", self.config["path"])
        delimiter = source_config.get("delimiter", self.config.get("delimiter", ","))
        encoding = source_config.get("encoding", self.config.get("encoding", "utf-8"))
        incremental_field = source_config.get("incremental_field")
        incremental_cursor = source_config.get("incremental_cursor")

        if os.path.isdir(path):
            files = sorted(f for f in os.listdir(path) if f.lower().endswith(".csv"))
            file_paths = [os.path.join(path, f) for f in files]
        elif os.path.isfile(path):
            file_paths = [path]
        else:
            raise ConnectorFetchError(f"Path not found: {path}")

        try:
            for file_path in file_paths:
                with open(file_path, newline="", encoding=encoding) as f:
                    reader = csv.DictReader(f, delimiter=delimiter)
                    for row in reader:
                        if incremental_field and incremental_cursor:
                            value = row.get(incremental_field)
                            if value is not None and str(value) <= str(incremental_cursor):
                                continue
                        yield row
        except OSError as e:
            raise ConnectorFetchError(f"CSV read failed: {e}") from e

    def push_data(self, records: Iterable[dict], target_config: dict[str, Any]) -> dict[str, Any]:
        errors = self.validate_config()
        if errors:
            raise ConnectorPushError("; ".join(errors))

        path = target_config.get("path", self.config["path"])
        delimiter = target_config.get("delimiter", self.config.get("delimiter", ","))
        encoding = target_config.get("encoding", self.config.get("encoding", "utf-8"))
        mode = "a" if target_config.get("mode") == "append" else "w"

        records_list = [r for r in records if isinstance(r, dict)]
        if not records_list:
            return {"written": 0}

        fieldnames = sorted({key for row in records_list for key in row.keys()})

        try:
            os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
            write_header = mode == "w" or not os.path.exists(path) or os.path.getsize(path) == 0
            with open(path, mode, newline="", encoding=encoding) as f:
                writer = csv.DictWriter(f, fieldnames=fieldnames, delimiter=delimiter)
                if write_header:
                    writer.writeheader()
                writer.writerows(records_list)
        except OSError as e:
            raise ConnectorPushError(f"CSV write failed: {e}") from e

        return {"written": len(records_list)}