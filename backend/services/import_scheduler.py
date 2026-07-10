"""
Module 2 - Scheduler for 'import planifié'

Uses APScheduler (in-process, single-node) as a pragmatic choice for now.
Module 4 (Synchronisation Temps Réel) will introduce Kafka/RabbitMQ for
distributed/event-driven processing - at that point, scheduled imports on
multi-instance deployments should move to a durable job queue instead.
"""
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from sqlalchemy.orm import Session

from models.import_job import ImportJob, ImportMode, ImportJobStatus
from services.import_service import trigger_import_run

scheduler = BackgroundScheduler()


def _run_job(job_id: str, db_session_factory):
    db: Session = db_session_factory()
    try:
        trigger_import_run(db, job_id, triggered_by="scheduler")
    finally:
        db.close()


def schedule_import_job(job: ImportJob, db_session_factory):
    """Registers or refreshes the cron schedule for a single job."""
    job_key = f"import_job_{job.id}"

    if scheduler.get_job(job_key):
        scheduler.remove_job(job_key)

    if job.mode != ImportMode.SCHEDULED or job.status != ImportJobStatus.ACTIVE:
        return

    if not job.schedule_cron:
        raise ValueError(f"Import job {job.id} is set to SCHEDULED but has no schedule_cron")

    scheduler.add_job(
        _run_job,
        trigger=CronTrigger.from_crontab(job.schedule_cron),
        args=[str(job.id), db_session_factory],
        id=job_key,
        replace_existing=True,
    )


def unschedule_import_job(job_id: str):
    job_key = f"import_job_{job_id}"
    if scheduler.get_job(job_key):
        scheduler.remove_job(job_key)


def load_all_scheduled_jobs(db: Session, db_session_factory):
    """Call this once at app startup to re-register all active scheduled jobs."""
    jobs = (
        db.query(ImportJob)
        .filter(ImportJob.mode == ImportMode.SCHEDULED, ImportJob.status == ImportJobStatus.ACTIVE)
        .all()
    )
    for job in jobs:
        schedule_import_job(job, db_session_factory)


def start_scheduler():
    if not scheduler.running:
        scheduler.start()


def shutdown_scheduler():
    if scheduler.running:
        scheduler.shutdown()