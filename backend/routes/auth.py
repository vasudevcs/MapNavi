"""Authentication routes – login, register, refresh, profile."""

from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import (
    create_access_token, create_refresh_token,
    jwt_required, get_jwt_identity
)
import bcrypt
import logging
from database.db import get_db
from utils.validators import validate_email, validate_password
from utils.activity import log_activity

auth_bp = Blueprint('auth', __name__)
logger = logging.getLogger(__name__)


@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json(silent=True) or {}
    name     = (data.get('name') or '').strip()
    email    = (data.get('email') or '').strip().lower()
    password = data.get('password') or ''
    role     = data.get('role', 'student')

    # Validate
    if not name:
        return jsonify({'error': 'Name is required'}), 400
    if not validate_email(email):
        return jsonify({'error': 'Invalid email address'}), 400
    if not validate_password(password):
        return jsonify({'error': 'Password must be at least 8 characters with upper, lower, and digit'}), 400
    if role not in ('admin', 'staff', 'student'):
        role = 'student'

    db = get_db()
    existing = db.execute('SELECT id FROM users WHERE email=?', (email,)).fetchone()
    if existing:
        return jsonify({'error': 'Email already registered'}), 409

    hashed = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
    cur = db.execute(
        'INSERT INTO users (name,email,password,role) VALUES(?,?,?,?)',
        (name, email, hashed, role)
    )
    db.commit()
    user_id = cur.lastrowid
    log_activity(db, user_id, 'REGISTER', 'user', user_id, f"New {role} registered")

    access_token  = create_access_token(identity=str(user_id))
    refresh_token = create_refresh_token(identity=str(user_id))

    return jsonify({
        'message': 'Registration successful',
        'user': {'id': user_id, 'name': name, 'email': email, 'role': role},
        'access_token': access_token,
        'refresh_token': refresh_token
    }), 201


@auth_bp.route('/login', methods=['POST'])
def login():
    data     = request.get_json(silent=True) or {}
    email    = (data.get('email') or '').strip().lower()
    password = data.get('password') or ''

    if not email or not password:
        return jsonify({'error': 'Email and password are required'}), 400

    db   = get_db()
    user = db.execute('SELECT * FROM users WHERE email=?', (email,)).fetchone()

    if not user or not bcrypt.checkpw(password.encode(), user['password'].encode()):
        return jsonify({'error': 'Invalid credentials'}), 401

    if not user['is_active']:
        return jsonify({'error': 'Account is disabled. Contact admin.'}), 403

    access_token  = create_access_token(identity=str(user['id']))
    refresh_token = create_refresh_token(identity=str(user['id']))
    log_activity(db, user['id'], 'LOGIN', 'user', user['id'], 'User logged in')

    return jsonify({
        'message': 'Login successful',
        'user': {
            'id':    user['id'],
            'name':  user['name'],
            'email': user['email'],
            'role':  user['role'],
        },
        'access_token':  access_token,
        'refresh_token': refresh_token
    })


@auth_bp.route('/refresh', methods=['POST'])
@jwt_required(refresh=True)
def refresh():
    identity     = get_jwt_identity()
    access_token = create_access_token(identity=identity)
    return jsonify({'access_token': access_token})


@auth_bp.route('/me', methods=['GET'])
@jwt_required()
def me():
    user_id = int(get_jwt_identity())
    db      = get_db()
    user    = db.execute('SELECT id,name,email,role,created_at FROM users WHERE id=?', (user_id,)).fetchone()
    if not user:
        return jsonify({'error': 'User not found'}), 404
    return jsonify(dict(user))


@auth_bp.route('/change-password', methods=['PUT'])
@jwt_required()
def change_password():
    user_id  = int(get_jwt_identity())
    data     = request.get_json(silent=True) or {}
    old_pwd  = data.get('old_password', '')
    new_pwd  = data.get('new_password', '')

    if not validate_password(new_pwd):
        return jsonify({'error': 'New password must be at least 8 characters with upper, lower, and digit'}), 400

    db   = get_db()
    user = db.execute('SELECT password FROM users WHERE id=?', (user_id,)).fetchone()
    if not user or not bcrypt.checkpw(old_pwd.encode(), user['password'].encode()):
        return jsonify({'error': 'Current password is incorrect'}), 401

    hashed = bcrypt.hashpw(new_pwd.encode(), bcrypt.gensalt()).decode()
    db.execute('UPDATE users SET password=?,updated_at=datetime("now") WHERE id=?', (hashed, user_id))
    db.commit()
    return jsonify({'message': 'Password changed successfully'})
