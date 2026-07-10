"""
Module 2 - Data validation engine
Applies ImportValidationRule records to a row dict before it's committed.
"""
import re
from typing import Any, Dict, List, Tuple

from models.import_job import ImportValidationRule, ValidationRuleType


def validate_row(row: Dict[str, Any], rules: List[ImportValidationRule]) -> Tuple[bool, List[str]]:
    """
    Validates a single record against the job's active validation rules.
    Returns (is_valid, list_of_error_messages).
    """
    errors: List[str] = []

    for rule in rules:
        if not rule.is_active:
            continue

        value = row.get(rule.field)
        cfg = rule.rule_config or {}

        if rule.rule_type == ValidationRuleType.REQUIRED:
            if value is None or value == "":
                errors.append(f"'{rule.field}' is required")

        elif rule.rule_type == ValidationRuleType.TYPE:
            expected = cfg.get("expected_type")  # "str" | "int" | "float" | "bool"
            if value is not None and expected:
                py_type = {"str": str, "int": int, "float": float, "bool": bool}.get(expected)
                if py_type and not isinstance(value, py_type):
                    try:
                        py_type(value)  # allow coercible values (e.g. "12" -> int)
                    except (ValueError, TypeError):
                        errors.append(f"'{rule.field}' should be of type {expected}")

        elif rule.rule_type == ValidationRuleType.REGEX:
            pattern = cfg.get("pattern")
            if pattern and value is not None and not re.match(pattern, str(value)):
                errors.append(f"'{rule.field}' does not match expected format")

        elif rule.rule_type == ValidationRuleType.RANGE:
            if value is not None:
                try:
                    numeric_value = float(value)
                    if "min" in cfg and numeric_value < cfg["min"]:
                        errors.append(f"'{rule.field}' is below minimum ({cfg['min']})")
                    if "max" in cfg and numeric_value > cfg["max"]:
                        errors.append(f"'{rule.field}' is above maximum ({cfg['max']})")
                except (ValueError, TypeError):
                    errors.append(f"'{rule.field}' is not numeric, cannot check range")

        elif rule.rule_type == ValidationRuleType.CUSTOM:
            # Placeholder hook: custom rules can reference a named function
            # registered elsewhere (e.g. business-rule plugins). Left as a
            # documented extension point for now.
            pass

    return (len(errors) == 0, errors)