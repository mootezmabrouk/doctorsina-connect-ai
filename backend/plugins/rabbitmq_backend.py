"""
Module 4 - RabbitMQ queue backend (pika)

Connection URL comes from RABBITMQ_URL env var, defaulting to a local
RabbitMQ instance (see docker-compose.yml addition). Each topic maps
1:1 to a durable RabbitMQ queue of the same name - simplest possible
setup; exchanges/routing keys can be introduced later if routing needs
get more complex than "one topic = one queue".
"""
import json
import os
from typing import Any, Callable

import pika

from plugins.queue_backend import BaseQueueBackend, QueueError

RABBITMQ_URL = os.getenv("RABBITMQ_URL", "amqp://guest:guest@localhost:5672/%2F")


class RabbitMQBackend(BaseQueueBackend):
    def _connect(self) -> pika.BlockingConnection:
        try:
            params = pika.URLParameters(RABBITMQ_URL)
            return pika.BlockingConnection(params)
        except Exception as e:
            raise QueueError(f"Could not connect to RabbitMQ: {e}") from e

    def publish(self, topic: str, message: dict[str, Any]) -> None:
        try:
            connection = self._connect()
            channel = connection.channel()
            channel.queue_declare(queue=topic, durable=True)
            channel.basic_publish(
                exchange="",
                routing_key=topic,
                body=json.dumps(message, default=str).encode("utf-8"),
                properties=pika.BasicProperties(
                    delivery_mode=2,  # persistent
                    content_type="application/json",
                ),
            )
            connection.close()
        except QueueError:
            raise
        except Exception as e:
            raise QueueError(f"Failed to publish to '{topic}': {e}") from e

    def consume(self, topic: str, handler: Callable[[dict[str, Any]], None]) -> None:
        connection = self._connect()
        channel = connection.channel()
        channel.queue_declare(queue=topic, durable=True)
        channel.basic_qos(prefetch_count=1)

        def _on_message(ch, method, properties, body):
            try:
                message = json.loads(body.decode("utf-8"))
                handler(message)
                ch.basic_ack(delivery_tag=method.delivery_tag)
            except Exception:
                # Don't requeue on failure - avoids poison-message infinite
                # retry loops. The handler is responsible for logging/
                # recording the failure (see sync_service.process_event).
                ch.basic_nack(delivery_tag=method.delivery_tag, requeue=False)

        channel.basic_consume(queue=topic, on_message_callback=_on_message)
        try:
            channel.start_consuming()
        except Exception:
            channel.stop_consuming()
            connection.close()
            raise