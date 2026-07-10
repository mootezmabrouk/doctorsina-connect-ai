import time
from typing import Any, Iterable

import httpx
from plugins.base import BaseConnector, ConnectionTestResult, ConnectorFetchError, ConnectorPushError


class RestApiConnector(BaseConnector):
    """
    Expected config keys:
    - base_url (required): e.g. "https://api.example.com"
    - health_endpoint (optional): path appended to base_url for testing, default "/"
    - auth_type (optional): "none" | "bearer" | "basic"
    - auth_token (optional): used when auth_type == "bearer"
    - username / password (optional): used when auth_type == "basic"
    - headers (optional): dict of extra headers
    - timeout_seconds (optional): default 10

    Module 2 (fetch_data) source_config keys:
    - endpoint (optional): path to read data from, default = health_endpoint or "/"
    - method (optional): default "GET"
    - params (optional): dict of query params
    - response_data_path (optional): dotted path into the JSON response where
      the list of records lives, e.g. "data.items". If omitted, the whole
      response body is used (expected to already be a list of dicts, or a
      single dict treated as one record).
    - incremental_field / incremental_cursor (optional): injected automatically
      by the import service for incremental jobs; added as a query param.

    Module 3 (push_data) target_config keys:
    - endpoint (required): path to push data to
    - method (optional): default "POST"
    - mode (optional): "bulk" (default, one request with the full list as the
      JSON body) | "per_record" (one request per record - slower but needed
      for APIs that don't accept arrays)
    """

    def validate_config(self) -> list[str]:
        errors = []
        if not self.config.get("base_url"):
            errors.append("base_url is required")
        return errors

    def _build_headers(self) -> dict[str, str]:
        headers = dict(self.config.get("headers") or {})
        if self.config.get("auth_type") == "bearer" and self.config.get("auth_token"):
            headers["Authorization"] = f"Bearer {self.config['auth_token']}"
        return headers

    def _auth(self):
        if self.config.get("auth_type") == "basic":
            return (self.config.get("username", ""), self.config.get("password", ""))
        return None

    def test_connection(self) -> ConnectionTestResult:
        errors = self.validate_config()
        if errors:
            return ConnectionTestResult(success=False, message="; ".join(errors))

        base_url = self.config["base_url"].rstrip("/")
        endpoint = self.config.get("health_endpoint", "/")
        url = f"{base_url}{endpoint}"
        timeout = self.config.get("timeout_seconds", 10)

        start = time.monotonic()
        try:
            with httpx.Client(timeout=timeout) as client:
                resp = client.get(url, headers=self._build_headers(), auth=self._auth())
            elapsed_ms = int((time.monotonic() - start) * 1000)

            if resp.status_code < 400:
                return ConnectionTestResult(
                    success=True,
                    message=f"Reachable, HTTP {resp.status_code}",
                    response_time_ms=elapsed_ms,
                )
            return ConnectionTestResult(
                success=False,
                message=f"Endpoint responded with HTTP {resp.status_code}",
                response_time_ms=elapsed_ms,
            )
        except Exception as e:
            elapsed_ms = int((time.monotonic() - start) * 1000)
            return ConnectionTestResult(
                success=False,
                message=f"Connection failed: {e}",
                response_time_ms=elapsed_ms,
            )

    def fetch_data(self, source_config: dict[str, Any]) -> Iterable[dict]:
        errors = self.validate_config()
        if errors:
            raise ConnectorFetchError("; ".join(errors))

        base_url = self.config["base_url"].rstrip("/")
        endpoint = source_config.get("endpoint", self.config.get("health_endpoint", "/"))
        method = source_config.get("method", "GET").upper()
        params = dict(source_config.get("params") or {})
        timeout = self.config.get("timeout_seconds", 10)

        incremental_field = source_config.get("incremental_field")
        incremental_cursor = source_config.get("incremental_cursor")
        if incremental_field and incremental_cursor:
            params[incremental_field] = incremental_cursor

        url = f"{base_url}{endpoint}"
        try:
            with httpx.Client(timeout=timeout) as client:
                resp = client.request(method, url, headers=self._build_headers(), params=params, auth=self._auth())
            resp.raise_for_status()
            data = resp.json()
        except Exception as e:
            raise ConnectorFetchError(f"REST fetch failed: {e}") from e

        data_path = source_config.get("response_data_path")
        if data_path:
            for key in data_path.split("."):
                try:
                    data = data[key]
                except (KeyError, TypeError, IndexError) as e:
                    raise ConnectorFetchError(
                        f"response_data_path '{data_path}' not found in response"
                    ) from e

        if isinstance(data, dict):
            data = [data]
        if not isinstance(data, list):
            raise ConnectorFetchError("Expected a list of records (or a dict) in the response")

        for row in data:
            if isinstance(row, dict):
                yield row

    def push_data(self, records: Iterable[dict], target_config: dict[str, Any]) -> dict[str, Any]:
        errors = self.validate_config()
        if errors:
            raise ConnectorPushError("; ".join(errors))

        endpoint = target_config.get("endpoint")
        if not endpoint:
            raise ConnectorPushError("target_config must include 'endpoint'")

        method = target_config.get("method", "POST").upper()
        mode = target_config.get("mode", "bulk")
        timeout = self.config.get("timeout_seconds", 10)
        base_url = self.config["base_url"].rstrip("/")
        url = f"{base_url}{endpoint}"

        records_list = list(records)
        written = 0

        try:
            with httpx.Client(timeout=timeout) as client:
                if mode == "bulk":
                    resp = client.request(
                        method, url, headers=self._build_headers(), json=records_list, auth=self._auth()
                    )
                    resp.raise_for_status()
                    written = len(records_list)
                else:
                    for record in records_list:
                        resp = client.request(
                            method, url, headers=self._build_headers(), json=record, auth=self._auth()
                        )
                        resp.raise_for_status()
                        written += 1
        except Exception as e:
            raise ConnectorPushError(f"REST push failed after {written} record(s): {e}") from e

        return {"written": written}