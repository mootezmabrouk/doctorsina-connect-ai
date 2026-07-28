"""
Ensures every model module is imported (and thus registered on Base.metadata)
as soon as `models` is imported, regardless of what routers/services happen
to import them elsewhere. Add new model modules here as they're created.
"""
from models.connector import Connector, ConnectorVersion, ConnectorLog  # noqa: F401
from models.import_job import ImportJob, ImportJobRun, ImportValidationRule  # noqa: F401
from models.export_job import ExportJob, ExportJobRun  # noqa: F401
from models.sync_event import SyncEvent, SyncEntityState, SyncConflict  # noqa: F401
from models.field_mapping import MappingFeedback  # noqa: F401
from models.patient import Patient  # noqa: F401
from models.potential_duplicate import PotentialDuplicate, DuplicateStatus  # noqa: F401
from models.quality_issue import QualityIssue, QualitySeverity  # noqa: F401
from models.ocr_document import OcrDocument  # noqa: F401
from models.consent import Consent, ConsentStatus, ConsentLog  # noqa: F401
from models.audit_log_model import AuditLog, AuditEventType  # noqa: F401