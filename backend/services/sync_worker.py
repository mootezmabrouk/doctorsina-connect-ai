"""
Module 4 - Background consumer for sync events

RabbitMQ's blocking consumer (channel.start_consuming()) blocks the calling
thread forever, so it's run in its own daemon thread - started at app
startup, same lifecycle pattern as APScheduler in import_scheduler.py.
"""
import logging
import threading
import time

from services.sync_service import SYNC_TOPIC, get_queue_backend, process_event

logger = logging.getLogger("sync_worker")

_worker_thread: threading.Thread | None = None
_stop_flag = threading.Event()


def _consume_loop(db_session_factory):
    while not _stop_flag.is_set():
        try:
            backend = get_queue_backend()

            def _handler(message: dict):
                event_id = message.get("sync_event_id")
                if not event_id:
                    return
                db = db_session_factory()
                try:
                    process_event(db, event_id)
                finally:
                    db.close()

            backend.consume(SYNC_TOPIC, _handler)
        except Exception as e:
            # RabbitMQ down / connection dropped - back off and retry rather
            # than crashing the whole app.
            logger.warning(f"sync worker lost connection, retrying in 5s: {e}")
            time.sleep(5)


def start_sync_worker(db_session_factory):
    global _worker_thread
    if _worker_thread and _worker_thread.is_alive():
        return
    _stop_flag.clear()
    _worker_thread = threading.Thread(
        target=_consume_loop, args=(db_session_factory,), daemon=True, name="sync-worker"
    )
    _worker_thread.start()


def stop_sync_worker():
    _stop_flag.set()