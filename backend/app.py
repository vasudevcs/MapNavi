"""
IndoorMap - Flask Backend Application
University Indoor Navigation System
"""

from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from datetime import timedelta
import logging
import os

from database.db import init_db
from routes.auth import auth_bp
from routes.buildings import buildings_bp
from routes.floors import floors_bp
from routes.rooms import rooms_bp
from routes.navigation import navigation_bp
from routes.users import users_bp
from routes.dashboard import dashboard_bp
from utils.error_handlers import register_error_handlers

def create_app(config_name='development'):
    app = Flask(__name__)

    # ── Configuration ──────────────────────────────────────────────────────────
    app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'indoormap-secret-key-change-in-production')
    app.config['JWT_SECRET_KEY'] = os.environ.get('JWT_SECRET_KEY', 'indoormap-jwt-secret-change-in-production')
    app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(hours=24)
    app.config['JWT_REFRESH_TOKEN_EXPIRES'] = timedelta(days=30)
    app.config['DATABASE_URL'] = os.environ.get('DATABASE_URL', 'sqlite:///indoormap.db')
    app.config['UPLOAD_FOLDER'] = os.path.join(os.path.dirname(__file__), 'uploads')
    app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max upload

    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

    # ── Extensions ─────────────────────────────────────────────────────────────
    CORS(app, origins=['http://localhost:5173', 'http://localhost:3000'],
         supports_credentials=True)
    jwt = JWTManager(app)

    # ── Logging ────────────────────────────────────────────────────────────────
    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s [%(levelname)s] %(name)s: %(message)s'
    )
    logger = logging.getLogger(__name__)

    # ── Database ───────────────────────────────────────────────────────────────
    with app.app_context():
        init_db()
        logger.info("Database initialised")

    # ── Blueprints ─────────────────────────────────────────────────────────────
    app.register_blueprint(auth_bp,       url_prefix='/api/auth')
    app.register_blueprint(buildings_bp,  url_prefix='/api/buildings')
    app.register_blueprint(floors_bp,     url_prefix='/api/floors')
    app.register_blueprint(rooms_bp,      url_prefix='/api/rooms')
    app.register_blueprint(navigation_bp, url_prefix='/api/path')
    app.register_blueprint(users_bp,      url_prefix='/api/users')
    app.register_blueprint(dashboard_bp,  url_prefix='/api/dashboard')

    # ── JWT error handlers ─────────────────────────────────────────────────────
    @jwt.expired_token_loader
    def expired_token_callback(jwt_header, jwt_payload):
        return jsonify({'error': 'Token has expired', 'code': 'token_expired'}), 401

    @jwt.invalid_token_loader
    def invalid_token_callback(error):
        return jsonify({'error': 'Invalid token', 'code': 'token_invalid'}), 401

    @jwt.unauthorized_loader
    def missing_token_callback(error):
        return jsonify({'error': 'Authorization token required', 'code': 'token_missing'}), 401

    # ── Global error handlers ──────────────────────────────────────────────────
    register_error_handlers(app)

    # ── Health check ───────────────────────────────────────────────────────────
    @app.route('/api/health')
    def health():
        return jsonify({'status': 'ok', 'service': 'IndoorMap API', 'version': '1.0.0'})

    logger.info("IndoorMap application ready")
    return app


if __name__ == '__main__':
    app = create_app()
    app.run(debug=True, host='0.0.0.0', port=5000)
