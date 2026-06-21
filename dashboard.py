"""Dashboard statistics route."""

from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required
from database.db import get_db

dashboard_bp = Blueprint('dashboard', __name__)


@dashboard_bp.route('/stats', methods=['GET'])
@jwt_required()
def stats():
    db = get_db()
    buildings = db.execute('SELECT COUNT(*) FROM buildings WHERE is_active=1').fetchone()[0]
    floors    = db.execute('SELECT COUNT(*) FROM floors').fetchone()[0]
    rooms     = db.execute('SELECT COUNT(*) FROM rooms WHERE is_active=1').fetchone()[0]
    users     = db.execute('SELECT COUNT(*) FROM users WHERE is_active=1').fetchone()[0]
    nodes     = db.execute('SELECT COUNT(*) FROM navigation_nodes').fetchone()[0]
    edges     = db.execute('SELECT COUNT(*) FROM navigation_edges').fetchone()[0]

    by_type = db.execute(
        'SELECT type, COUNT(*) AS count FROM rooms WHERE is_active=1 GROUP BY type ORDER BY count DESC'
    ).fetchall()

    recent = db.execute(
        'SELECT l.action, l.entity, l.created_at, u.name AS user_name '
        'FROM activity_logs l LEFT JOIN users u ON u.id=l.user_id '
        'ORDER BY l.created_at DESC LIMIT 10'
    ).fetchall()

    return jsonify({
        'buildings':      buildings,
        'floors':         floors,
        'rooms':          rooms,
        'users':          users,
        'nav_nodes':      nodes,
        'nav_edges':      edges,
        'rooms_by_type':  [dict(r) for r in by_type],
        'recent_activity':[dict(r) for r in recent],
    })
