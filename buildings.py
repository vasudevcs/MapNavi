"""Buildings CRUD routes."""

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from database.db import get_db
from middleware.roles import require_role
from utils.activity import log_activity

buildings_bp = Blueprint('buildings', __name__)


def _row(r):
    return dict(r) if r else None


@buildings_bp.route('', methods=['GET'])
@jwt_required()
def list_buildings():
    db   = get_db()
    rows = db.execute(
        'SELECT b.*, COUNT(DISTINCT f.id) AS actual_floors, COUNT(DISTINCT r.id) AS room_count '
        'FROM buildings b '
        'LEFT JOIN floors f ON f.building_id=b.id '
        'LEFT JOIN rooms  r ON r.building_id=b.id AND r.is_active=1 '
        'WHERE b.is_active=1 '
        'GROUP BY b.id ORDER BY b.name'
    ).fetchall()
    return jsonify([dict(r) for r in rows])


@buildings_bp.route('/<int:bid>', methods=['GET'])
@jwt_required()
def get_building(bid):
    db  = get_db()
    row = db.execute(
        'SELECT b.*, COUNT(DISTINCT f.id) AS actual_floors, COUNT(DISTINCT r.id) AS room_count '
        'FROM buildings b '
        'LEFT JOIN floors f ON f.building_id=b.id '
        'LEFT JOIN rooms  r ON r.building_id=b.id AND r.is_active=1 '
        'WHERE b.id=? AND b.is_active=1 GROUP BY b.id', (bid,)
    ).fetchone()
    if not row:
        return jsonify({'error': 'Building not found'}), 404
    return jsonify(dict(row))


@buildings_bp.route('', methods=['POST'])
@jwt_required()
@require_role('admin')
def create_building():
    data = request.get_json(silent=True) or {}
    name = (data.get('name') or '').strip()
    code = (data.get('code') or '').strip().upper()

    if not name or not code:
        return jsonify({'error': 'Name and code are required'}), 400

    db = get_db()
    if db.execute('SELECT id FROM buildings WHERE code=?', (code,)).fetchone():
        return jsonify({'error': f'Building code "{code}" already exists'}), 409

    user_id = int(get_jwt_identity())
    cur = db.execute(
        'INSERT INTO buildings (name,code,description,address,total_floors,latitude,longitude,created_by) '
        'VALUES(?,?,?,?,?,?,?,?)',
        (name, code, data.get('description'), data.get('address'),
         data.get('total_floors', 1), data.get('latitude'), data.get('longitude'), user_id)
    )
    db.commit()
    bid = cur.lastrowid
    log_activity(db, user_id, 'CREATE', 'building', bid, f"Building '{name}' created")
    return jsonify({'message': 'Building created', 'id': bid}), 201


@buildings_bp.route('/<int:bid>', methods=['PUT'])
@jwt_required()
@require_role('admin')
def update_building(bid):
    data = request.get_json(silent=True) or {}
    db   = get_db()
    row  = db.execute('SELECT id FROM buildings WHERE id=? AND is_active=1', (bid,)).fetchone()
    if not row:
        return jsonify({'error': 'Building not found'}), 404

    fields = []
    values = []
    for col in ('name','description','address','total_floors','latitude','longitude','image_url'):
        if col in data:
            fields.append(f'{col}=?')
            values.append(data[col])
    if not fields:
        return jsonify({'error': 'No fields to update'}), 400

    fields.append('updated_at=datetime("now")')
    values.append(bid)
    db.execute(f'UPDATE buildings SET {",".join(fields)} WHERE id=?', values)
    db.commit()
    user_id = int(get_jwt_identity())
    log_activity(db, user_id, 'UPDATE', 'building', bid, 'Building updated')
    return jsonify({'message': 'Building updated'})


@buildings_bp.route('/<int:bid>', methods=['DELETE'])
@jwt_required()
@require_role('admin')
def delete_building(bid):
    db  = get_db()
    row = db.execute('SELECT id,name FROM buildings WHERE id=? AND is_active=1', (bid,)).fetchone()
    if not row:
        return jsonify({'error': 'Building not found'}), 404

    db.execute('UPDATE buildings SET is_active=0,updated_at=datetime("now") WHERE id=?', (bid,))
    db.commit()
    user_id = int(get_jwt_identity())
    log_activity(db, user_id, 'DELETE', 'building', bid, f"Building '{row['name']}' deleted")
    return jsonify({'message': 'Building deleted'})


@buildings_bp.route('/<int:bid>/floors', methods=['GET'])
@jwt_required()
def building_floors(bid):
    db   = get_db()
    rows = db.execute(
        'SELECT f.*, COUNT(r.id) AS room_count FROM floors f '
        'LEFT JOIN rooms r ON r.floor_id=f.id AND r.is_active=1 '
        'WHERE f.building_id=? GROUP BY f.id ORDER BY f.floor_number',
        (bid,)
    ).fetchall()
    return jsonify([dict(r) for r in rows])
