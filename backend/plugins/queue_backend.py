"""
Module 4 - Queue backend interface

Same pattern as plugins/base.py (BaseConnector): one abstract interface,
swappable concrete implementations. Today: RabbitMQ. Kafka can be added
later as a second implementation of this same interface without touching
any code that publishes/consumes events.
"""
from abc import ABC, abstractmethod
from typing import Any, Callable


class QueueError(Exception):
    """Raised when a queue backend can't publish or connect. Caught by the
    calling service and logged rather than crashing the whole request."""
    pass


class BaseQueueBackend(ABC):
    @abstractmethod
    def publish(self, topic: str, message: dict[str, Any]) -> None:
        """Publish a single JSON-serializable message to a topic/queue."""
        raise NotImplementedError

    @abstractmethod
    def consume(self, topic: str, handler: Callable[[dict[str, Any]], None]) -> None:
        """
        Block and consume messages from a topic, calling handler(message) for
        each one. Intended to run in a background thread/process, not in a
        request-handling path. Implementations should ack/ignore based on
        whether handler() raises.
        """
        raise NotImplementedError