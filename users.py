"""User management routes (admin only)."""

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
import bcrypt
from database.db import get_db
from middleware.roles import require_role
from utils.activity import log_activity

users_bp = Blueprint('users', __name__)


@users_bp.route('', methods=['GET'])
@jwt_required()
@require_role('admin')
def list_users():
    db   = get_db()
    rows = db.execute(
        'SELECT id,name,email,role,is_active,created_at FROM users ORDER BY name'
    ).fetchall()
    return jsonify([dict(r) for r in rows])


@users_bp.route('/<int:uid>', methods=['GET'])
@jwt_required()
@require_role('admin')
def get_user(uid):
    db  = get_db()
    row = db.execute('SELECT id,name,email,role,is_active,created_at FROM users WHERE id=?', (uid,)).fetchone()
    if not row:
        return jsonify({'error': 'User not found'}), 404
    return jsonify(dict(row))


@users_bp.route('/<int:uid>', methods=['PUT'])
@jwt_required()
@require_role('admin')
def update_user(uid):
    data = request.get_json(silent=True) or {}
    db   = get_db()
    if not db.execute('SELECT id FROM users WHERE id=?', (uid,)).fetchone():
        return jsonify({'error': 'User not found'}), 404

    fields, values = [], []
    for col in ('name', 'email', 'role', 'is_active'):
        if col in data:
            fields.append(f'{col}=?')
            values.append(data[col])
    if 'password' in data and data['password']:
        hashed = bcrypt.hashpw(data['password'].encode(), bcrypt.gensalt()).decode()
        fields.append('password=?')
        values.append(hashed)

    if not fields:
        return jsonify({'error': 'No fields to update'}), 400

    fields.append('updated_at=datetime("now")')
    values.append(uid)
    db.execute(f'UPDATE users SET {",".join(fields)} WHERE id=?', values)
    db.commit()
    user_id = int(get_jwt_identity())
    log_activity(db, user_id, 'UPDATE', 'user', uid, 'User updated by admin')
    return jsonify({'message': 'User updated'})


@users_bp.route('/<int:uid>', methods=['DELETE'])
@jwt_required()
@require_role('admin')
def delete_user(uid):
    current = int(get_jwt_identity())
    if uid == current:
        return jsonify({'error': 'Cannot delete your own account'}), 400
    db = get_db()
    if not db.execute('SELECT id FROM users WHERE id=?', (uid,)).fetchone():
        return jsonify({'error': 'User not found'}), 404
    db.execute('UPDATE users SET is_active=0,updated_at=datetime("now") WHERE id=?', (uid,))
    db.commit()
    log_activity(db, current, 'DELETE', 'user', uid, 'User deactivated by admin')
    return jsonify({'message': 'User deactivated'})


@users_bp.route('/activity', methods=['GET'])
@jwt_required()
@require_role('admin')
def activity_logs():
    db   = get_db()
    rows = db.execute(
        'SELECT l.*, u.name AS user_name FROM activity_logs l '
        'LEFT JOIN users u ON u.id=l.user_id '
        'ORDER BY l.created_at DESC LIMIT 200'
    ).fetchall()
    return jsonify([dict(r) for r in rows])
