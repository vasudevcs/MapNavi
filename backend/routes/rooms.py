"""Room CRUD + search routes."""

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from database.db import get_db
from middleware.roles import require_role
from utils.activity import log_activity

rooms_bp = Blueprint('rooms', __name__)

VALID_TYPES = ('classroom','lab','office','library','washroom','seminar_hall',
               'department','staff_room','cafeteria','staircase','elevator','junction','other')


@rooms_bp.route('', methods=['GET'])
@jwt_required()
def list_rooms():
    building_id = request.args.get('building_id', type=int)
    floor_id    = request.args.get('floor_id', type=int)
    rtype       = request.args.get('type')
    dept        = request.args.get('department')
    q           = request.args.get('q', '').strip()

    db = get_db()
    sql = ('SELECT r.*, f.floor_number, f.name AS floor_name, b.name AS building_name '
           'FROM rooms r JOIN floors f ON f.id=r.floor_id JOIN buildings b ON b.id=r.building_id '
           'WHERE r.is_active=1')
    params = []

    if building_id:
        sql += ' AND r.building_id=?'; params.append(building_id)
    if floor_id:
        sql += ' AND r.floor_id=?'; params.append(floor_id)
    if rtype:
        sql += ' AND r.type=?'; params.append(rtype)
    if dept:
        sql += ' AND r.department=?'; params.append(dept)
    if q:
        sql += ' AND (r.name LIKE ? OR r.room_number LIKE ? OR r.department LIKE ?)'
        like = f'%{q}%'
        params += [like, like, like]

    sql += ' ORDER BY r.room_number'
    rows = db.execute(sql, params).fetchall()
    return jsonify([dict(r) for r in rows])


@rooms_bp.route('/search', methods=['GET'])
@jwt_required()
def search_rooms():
    q = request.args.get('q', '').strip()
    if not q:
        return jsonify([])
    db   = get_db()
    like = f'%{q}%'
    rows = db.execute(
        'SELECT r.id, r.room_number, r.name, r.type, r.department, '
        'f.floor_number, f.name AS floor_name, b.name AS building_name, b.id AS building_id '
        'FROM rooms r JOIN floors f ON f.id=r.floor_id JOIN buildings b ON b.id=r.building_id '
        'WHERE r.is_active=1 AND (r.name LIKE ? OR r.room_number LIKE ? OR r.department LIKE ?) '
        'ORDER BY r.name LIMIT 20',
        (like, like, like)
    ).fetchall()
    return jsonify([dict(r) for r in rows])


@rooms_bp.route('/<int:rid>', methods=['GET'])
@jwt_required()
def get_room(rid):
    db  = get_db()
    row = db.execute(
        'SELECT r.*, f.floor_number, f.name AS floor_name, b.name AS building_name '
        'FROM rooms r JOIN floors f ON f.id=r.floor_id JOIN buildings b ON b.id=r.building_id '
        'WHERE r.id=? AND r.is_active=1', (rid,)
    ).fetchone()
    if not row:
        return jsonify({'error': 'Room not found'}), 404
    return jsonify(dict(row))


@rooms_bp.route('', methods=['POST'])
@jwt_required()
@require_role('admin')
def create_room():
    data        = request.get_json(silent=True) or {}
    floor_id    = data.get('floor_id')
    building_id = data.get('building_id')
    room_number = (data.get('room_number') or '').strip()
    name        = (data.get('name') or '').strip()
    rtype       = data.get('type', 'classroom')

    if not floor_id or not building_id or not room_number or not name:
        return jsonify({'error': 'floor_id, building_id, room_number and name are required'}), 400
    if rtype not in VALID_TYPES:
        return jsonify({'error': f'Invalid room type. Choose from: {", ".join(VALID_TYPES)}'}), 400

    db = get_db()
    cur = db.execute(
        'INSERT INTO rooms (floor_id,building_id,room_number,name,type,description,capacity,'
        'department,x_coord,y_coord,width,height) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
        (floor_id, building_id, room_number, name, rtype,
         data.get('description'), data.get('capacity'),
         data.get('department'),
         data.get('x_coord', 0), data.get('y_coord', 0),
         data.get('width', 50), data.get('height', 40))
    )
    db.commit()
    rid     = cur.lastrowid
    user_id = int(get_jwt_identity())
    log_activity(db, user_id, 'CREATE', 'room', rid, f"Room '{name}' created")
    return jsonify({'message': 'Room created', 'id': rid}), 201


@rooms_bp.route('/<int:rid>', methods=['PUT'])
@jwt_required()
@require_role('admin')
def update_room(rid):
    data = request.get_json(silent=True) or {}
    db   = get_db()
    if not db.execute('SELECT id FROM rooms WHERE id=? AND is_active=1', (rid,)).fetchone():
        return jsonify({'error': 'Room not found'}), 404

    fields, values = [], []
    for col in ('room_number','name','type','description','capacity','department',
                'x_coord','y_coord','width','height'):
        if col in data:
            fields.append(f'{col}=?')
            values.append(data[col])
    if not fields:
        return jsonify({'error': 'No fields to update'}), 400

    fields.append('updated_at=datetime("now")')
    values.append(rid)
    db.execute(f'UPDATE rooms SET {",".join(fields)} WHERE id=?', values)
    db.commit()
    user_id = int(get_jwt_identity())
    log_activity(db, user_id, 'UPDATE', 'room', rid, 'Room updated')
    return jsonify({'message': 'Room updated'})


@rooms_bp.route('/<int:rid>', methods=['DELETE'])
@jwt_required()
@require_role('admin')
def delete_room(rid):
    db  = get_db()
    row = db.execute('SELECT id,name FROM rooms WHERE id=? AND is_active=1', (rid,)).fetchone()
    if not row:
        return jsonify({'error': 'Room not found'}), 404
    db.execute('UPDATE rooms SET is_active=0,updated_at=datetime("now") WHERE id=?', (rid,))
    db.commit()
    user_id = int(get_jwt_identity())
    log_activity(db, user_id, 'DELETE', 'room', rid, f"Room '{row['name']}' deleted")
    return jsonify({'message': 'Room deleted'})
