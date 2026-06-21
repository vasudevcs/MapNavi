"""Activity logger helper."""

from flask import request as flask_request
import logging

logger = logging.getLogger(__name__)


def log_activity(db, user_id, action, entity=None, entity_id=None, details=None):
    try:
        ip = flask_request.remote_addr if flask_request else None
    except RuntimeError:
        ip = None
    try:
        db.execute(
            'INSERT INTO activity_logs (user_id,action,entity,entity_id,details,ip_address) '
            'VALUES(?,?,?,?,?,?)',
            (user_id, action, entity, entity_id, details, ip)
        )
        db.commit()
    except Exception as exc:
        logger.warning(f"Activity log failed: {exc}")
