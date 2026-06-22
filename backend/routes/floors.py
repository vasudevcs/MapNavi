"""Floor CRUD routes."""

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from database.db import get_db
from middleware.roles import require_role
from utils.activity import log_activity

floors_bp = Blueprint('floors', __name__)


@floors_bp.route('', methods=['GET'])
@jwt_required()
def list_floors():
    building_id = request.args.get('building_id', type=int)
    db = get_db()
    if building_id:
        rows = db.execute(
            'SELECT f.*, COUNT(r.id) AS room_count FROM floors f '
            'LEFT JOIN rooms r ON r.floor_id=f.id AND r.is_active=1 '
            'WHERE f.building_id=? GROUP BY f.id ORDER BY f.floor_number',
            (building_id,)
        ).fetchall()
    else:
        rows = db.execute(
            'SELECT f.*, b.name AS building_name, COUNT(r.id) AS room_count '
            'FROM floors f JOIN buildings b ON b.id=f.building_id '
            'LEFT JOIN rooms r ON r.floor_id=f.id AND r.is_active=1 '
            'GROUP BY f.id ORDER BY b.name, f.floor_number'
        ).fetchall()
    return jsonify([dict(r) for r in rows])


@floors_bp.route('/<int:fid>', methods=['GET'])
@jwt_required()
def get_floor(fid):
    db  = get_db()
    row = db.execute(
        'SELECT f.*, b.name AS building_name FROM floors f '
        'JOIN buildings b ON b.id=f.building_id WHERE f.id=?', (fid,)
    ).fetchone()
    if not row:
        return jsonify({'error': 'Floor not found'}), 404
    return jsonify(dict(row))


@floors_bp.route('', methods=['POST'])
@jwt_required()
@require_role('admin')
def create_floor():
    data        = request.get_json(silent=True) or {}
    building_id = data.get('building_id')
    floor_num   = data.get('floor_number')
    name        = (data.get('name') or '').strip()

    if not building_id or floor_num is None or not name:
        return jsonify({'error': 'building_id, floor_number and name are required'}), 400

    db = get_db()
    if not db.execute('SELECT id FROM buildings WHERE id=? AND is_active=1', (building_id,)).fetchone():
        return jsonify({'error': 'Building not found'}), 404

    if db.execute('SELECT id FROM floors WHERE building_id=? AND floor_number=?',
                  (building_id, floor_num)).fetchone():
        return jsonify({'error': f'Floor {floor_num} already exists in this building'}), 409

    cur = db.execute(
        'INSERT INTO floors (building_id,floor_number,name,description,map_svg,scale_factor,width,height) '
        'VALUES(?,?,?,?,?,?,?,?)',
        (building_id, floor_num, name, data.get('description'),
         data.get('map_svg'), data.get('scale_factor', 1.0),
         data.get('width', 900), data.get('height', 700))
    )
    db.commit()
    fid     = cur.lastrowid
    user_id = int(get_jwt_identity())
    log_activity(db, user_id, 'CREATE', 'floor', fid, f"Floor '{name}' created in building {building_id}")
    return jsonify({'message': 'Floor created', 'id': fid}), 201


@floors_bp.route('/<int:fid>', methods=['PUT'])
@jwt_required()
@require_role('admin')
def update_floor(fid):
    data = request.get_json(silent=True) or {}
    db   = get_db()
    if not db.execute('SELECT id FROM floors WHERE id=?', (fid,)).fetchone():
        return jsonify({'error': 'Floor not found'}), 404

    fields, values = [], []
    for col in ('name', 'description', 'map_image', 'map_svg', 'scale_factor', 'width', 'height'):
        if col in data:
            fields.append(f'{col}=?')
            values.append(data[col])
    if not fields:
        return jsonify({'error': 'No fields to update'}), 400

    fields.append('updated_at=datetime("now")')
    values.append(fid)
    db.execute(f'UPDATE floors SET {",".join(fields)} WHERE id=?', values)
    db.commit()
    user_id = int(get_jwt_identity())
    log_activity(db, user_id, 'UPDATE', 'floor', fid, 'Floor updated')
    return jsonify({'message': 'Floor updated'})


@floors_bp.route('/<int:fid>', methods=['DELETE'])
@jwt_required()
@require_role('admin')
def delete_floor(fid):
    db  = get_db()
    row = db.execute('SELECT id,name FROM floors WHERE id=?', (fid,)).fetchone()
    if not row:
        return jsonify({'error': 'Floor not found'}), 404
    db.execute('DELETE FROM floors WHERE id=?', (fid,))
    db.commit()
    user_id = int(get_jwt_identity())
    log_activity(db, user_id, 'DELETE', 'floor', fid, f"Floor '{row['name']}' deleted")
    return jsonify({'message': 'Floor deleted'})


@floors_bp.route('/<int:fid>/rooms', methods=['GET'])
@jwt_required()
def floor_rooms(fid):
    db   = get_db()
    rows = db.execute(
        'SELECT * FROM rooms WHERE floor_id=? AND is_active=1 ORDER BY room_number', (fid,)
    ).fetchall()
    return jsonify([dict(r) for r in rows])


@floors_bp.route('/<int:fid>/nodes', methods=['GET'])
@jwt_required()
def floor_nodes(fid):
    db    = get_db()
    nodes = db.execute(
        'SELECT n.*, r.name AS room_name, r.type AS room_type '
        'FROM navigation_nodes n LEFT JOIN rooms r ON r.id=n.room_id '
        'WHERE n.floor_id=?', (fid,)
    ).fetchall()
    node_ids = [n['id'] for n in nodes]
    edges    = []
    if node_ids:
        placeholders = ','.join('?' * len(node_ids))
        edges = db.execute(
            f'SELECT * FROM navigation_edges WHERE from_node IN ({placeholders}) '
            f'OR to_node IN ({placeholders})',
            node_ids + node_ids
        ).fetchall()
    return jsonify({
        'nodes': [dict(n) for n in nodes],
        'edges': [dict(e) for e in edges]
    })
