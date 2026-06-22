"""Role-based access control middleware."""

from functools import wraps
from flask import jsonify
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request
from database.db import get_db

ROLE_HIERARCHY = {'student': 1, 'staff': 2, 'admin': 3}


def _check_role(allowed_roles):
    verify_jwt_in_request()
    user_id = int(get_jwt_identity())
    db      = get_db()
    user    = db.execute('SELECT role,is_active FROM users WHERE id=?', (user_id,)).fetchone()
    if not user or not user['is_active']:
        raise PermissionError('Account not found or disabled')
    if user['role'] not in allowed_roles:
        raise PermissionError(f'Requires role: {", ".join(allowed_roles)}')
    return user['role']


def require_role(*roles):
    """Decorator – accepts a list of roles or varargs."""
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            allowed = list(roles) if roles else []
            try:
                _check_role(allowed)
            except PermissionError as exc:
                return jsonify({'error': str(exc)}), 403
            return fn(*args, **kwargs)
        return wrapper
    return decorator
