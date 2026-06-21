"""
Navigation routes – graph-based shortest path using Dijkstra and A*.
Supports same-floor and multi-floor routing via stairs/elevators.
"""

import heapq
import math
import logging
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from database.db import get_db
from utils.activity import log_activity

navigation_bp = Blueprint('navigation', __name__)
logger = logging.getLogger(__name__)

WALKING_SPEED_MPS = 1.2        # metres per second
PIXELS_PER_METRE  = 10.0       # calibration: 10 px ≈ 1 m
FLOOR_CHANGE_COST = 30.0       # extra weight for floor transitions


# ── Graph helpers ──────────────────────────────────────────────────────────────

def _build_graph(db, building_id):
    """Return {node_id: {neighbour_id: weight}} adjacency map plus node metadata."""
    nodes = db.execute(
        'SELECT n.*, r.name AS room_name, r.type AS room_type '
        'FROM navigation_nodes n LEFT JOIN rooms r ON r.id=n.room_id '
        'WHERE n.building_id=?', (building_id,)
    ).fetchall()

    edges = db.execute(
        'SELECT e.* FROM navigation_edges e '
        'JOIN navigation_nodes n ON n.id=e.from_node '
        'WHERE n.building_id=?', (building_id,)
    ).fetchall()

    node_meta = {n['id']: dict(n) for n in nodes}
    graph     = {nid: {} for nid in node_meta}

    for e in edges:
        fn, tn, w = e['from_node'], e['to_node'], e['weight']
        if fn in graph and tn in graph:
            graph[fn][tn] = w
            if e['bidirectional']:
                graph[tn][fn] = w

    return graph, node_meta


def _dijkstra(graph, source):
    dist = {n: math.inf for n in graph}
    prev = {n: None   for n in graph}
    dist[source] = 0
    pq = [(0, source)]

    while pq:
        d, u = heapq.heappop(pq)
        if d > dist[u]:
            continue
        for v, w in graph[u].items():
            nd = d + w
            if nd < dist[v]:
                dist[v] = nd
                prev[v] = u
                heapq.heappush(pq, (nd, v))

    return dist, prev


def _astar(graph, node_meta, source, target):
    def h(nid):
        n  = node_meta[nid]
        t  = node_meta[target]
        dx = n['x_coord'] - t['x_coord']
        dy = n['y_coord'] - t['y_coord']
        df = abs(n['floor_number'] - t['floor_number']) * FLOOR_CHANGE_COST
        return math.hypot(dx, dy) + df

    g_score = {n: math.inf for n in graph}
    f_score = {n: math.inf for n in graph}
    prev    = {n: None     for n in graph}
    g_score[source] = 0
    f_score[source] = h(source)
    pq = [(f_score[source], source)]

    while pq:
        _, u = heapq.heappop(pq)
        if u == target:
            break
        for v, w in graph[u].items():
            tent = g_score[u] + w
            if tent < g_score[v]:
                g_score[v] = tent
                f_score[v] = tent + h(v)
                prev[v] = u
                heapq.heappush(pq, (f_score[v], v))

    return g_score, prev


def _reconstruct(prev, source, target):
    path = []
    cur  = target
    while cur is not None:
        path.append(cur)
        cur = prev[cur]
    path.reverse()
    return path if path and path[0] == source else []


def _path_details(path, node_meta, dist_to_target):
    """Build a human-readable step list from the node path."""
    if not path:
        return [], 0, 0

    total_px = dist_to_target
    metres   = total_px / PIXELS_PER_METRE
    seconds  = metres / WALKING_SPEED_MPS

    steps   = []
    prev_fl = node_meta[path[0]]['floor_number']
    for i, nid in enumerate(path):
        nm  = node_meta[nid]
        fl  = nm['floor_number']
        lbl = nm.get('room_name') or nm.get('label') or f"Node {nid}"

        if i == 0:
            steps.append({'action': 'start', 'label': f"Start at {lbl}", 'floor': fl,
                          'x': nm['x_coord'], 'y': nm['y_coord'], 'node_id': nid})
        elif fl != prev_fl:
            direction = 'up' if fl > prev_fl else 'down'
            via = 'elevator' if nm['node_type'] == 'elevator' else 'stairs'
            steps.append({'action': 'floor_change', 'via': via, 'direction': direction,
                          'from_floor': prev_fl, 'to_floor': fl,
                          'label': f"Take {via} {direction} to floor {fl}",
                          'floor': fl, 'x': nm['x_coord'], 'y': nm['y_coord'], 'node_id': nid})
        elif nm['node_type'] not in ('junction',):
            steps.append({'action': 'waypoint', 'label': f"Pass {lbl}",
                          'floor': fl, 'x': nm['x_coord'], 'y': nm['y_coord'], 'node_id': nid})

        if i == len(path) - 1:
            steps.append({'action': 'arrive', 'label': f"Arrive at {lbl}",
                          'floor': fl, 'x': nm['x_coord'], 'y': nm['y_coord'], 'node_id': nid})

        prev_fl = fl

    return steps, round(metres, 1), round(seconds)


# ── Nearest node lookup ────────────────────────────────────────────────────────

def _nearest_node(db, room_id, building_id):
    row = db.execute(
        'SELECT id FROM navigation_nodes WHERE room_id=? AND building_id=? LIMIT 1',
        (room_id, building_id)
    ).fetchone()
    if row:
        return row['id']
    # Fallback: find nearest node by coordinate distance to room centroid
    room = db.execute('SELECT x_coord,y_coord,floor_id FROM rooms WHERE id=?', (room_id,)).fetchone()
    if not room:
        return None
    floor = db.execute('SELECT floor_number FROM floors WHERE id=?', (room['floor_id'],)).fetchone()
    fn    = floor['floor_number'] if floor else 0
    nodes = db.execute(
        'SELECT id, x_coord, y_coord FROM navigation_nodes WHERE building_id=? AND floor_number=?',
        (building_id, fn)
    ).fetchall()
    if not nodes:
        return None
    best = min(nodes, key=lambda n: math.hypot(n['x_coord'] - room['x_coord'],
                                                n['y_coord'] - room['y_coord']))
    return best['id']


# ── Routes ─────────────────────────────────────────────────────────────────────

@navigation_bp.route('/find', methods=['POST'])
@jwt_required()
def find_path():
    data        = request.get_json(silent=True) or {}
    from_room   = data.get('from_room_id')
    to_room     = data.get('to_room_id')
    building_id = data.get('building_id')
    algorithm   = data.get('algorithm', 'dijkstra').lower()

    if not from_room or not to_room or not building_id:
        return jsonify({'error': 'from_room_id, to_room_id and building_id are required'}), 400
    if from_room == to_room:
        return jsonify({'error': 'Source and destination are the same'}), 400

    db = get_db()

    # Verify rooms exist
    r_from = db.execute('SELECT id,name FROM rooms WHERE id=? AND is_active=1', (from_room,)).fetchone()
    r_to   = db.execute('SELECT id,name FROM rooms WHERE id=? AND is_active=1', (to_room,)).fetchone()
    if not r_from or not r_to:
        return jsonify({'error': 'One or both rooms not found'}), 404

    # Get corresponding navigation nodes
    src_node = _nearest_node(db, from_room, building_id)
    dst_node = _nearest_node(db, to_room,   building_id)
    if not src_node or not dst_node:
        return jsonify({'error': 'Navigation nodes not available for these rooms. Contact admin.'}), 404

    graph, node_meta = _build_graph(db, building_id)

    if src_node not in graph or dst_node not in graph:
        return jsonify({'error': 'Navigation graph incomplete for selected rooms'}), 404

    if algorithm == 'astar':
        g_score, prev = _astar(graph, node_meta, src_node, dst_node)
        total_dist    = g_score[dst_node]
    else:
        dist, prev = _dijkstra(graph, src_node)
        total_dist = dist[dst_node]

    if total_dist == math.inf:
        return jsonify({'error': 'No path found between these locations'}), 404

    path  = _reconstruct(prev, src_node, dst_node)
    steps, metres, seconds = _path_details(path, node_meta, total_dist)

    # Log route search
    user_id = int(get_jwt_identity())
    log_activity(db, user_id, 'NAVIGATE', 'path', None,
                 f"Path {r_from['name']} → {r_to['name']} ({algorithm})")

    # Collect floor segments for map overlay
    floor_segments = {}
    for nid in path:
        nm = node_meta[nid]
        fl = nm['floor_number']
        if fl not in floor_segments:
            floor_segments[fl] = []
        floor_segments[fl].append({'node_id': nid, 'x': nm['x_coord'], 'y': nm['y_coord']})

    return jsonify({
        'algorithm':     algorithm,
        'from_room':     {'id': r_from['id'], 'name': r_from['name']},
        'to_room':       {'id': r_to['id'],   'name': r_to['name']},
        'path_nodes':    path,
        'node_details':  [dict(node_meta[n]) for n in path],
        'floor_segments':floor_segments,
        'steps':         steps,
        'distance_m':    metres,
        'time_seconds':  seconds,
        'time_minutes':  round(seconds / 60, 1),
        'total_cost':    round(total_dist, 2),
    })


@navigation_bp.route('/nodes', methods=['GET'])
@jwt_required()
def list_nodes():
    building_id = request.args.get('building_id', type=int)
    floor_id    = request.args.get('floor_id',    type=int)
    db = get_db()
    sql    = ('SELECT n.*, r.name AS room_name FROM navigation_nodes n '
              'LEFT JOIN rooms r ON r.id=n.room_id WHERE 1=1')
    params = []
    if building_id:
        sql += ' AND n.building_id=?'; params.append(building_id)
    if floor_id:
        sql += ' AND n.floor_id=?';    params.append(floor_id)
    rows = db.execute(sql, params).fetchall()
    return jsonify([dict(r) for r in rows])


@navigation_bp.route('/nodes', methods=['POST'])
@jwt_required()
def create_node():
    from middleware.roles import _check_role
    _check_role(['admin'])
    data = request.get_json(silent=True) or {}
    db   = get_db()
    cur  = db.execute(
        'INSERT INTO navigation_nodes (floor_id,building_id,room_id,node_type,label,x_coord,y_coord,floor_number) '
        'VALUES(?,?,?,?,?,?,?,?)',
        (data.get('floor_id'), data.get('building_id'), data.get('room_id'),
         data.get('node_type', 'junction'), data.get('label'),
         data.get('x_coord', 0), data.get('y_coord', 0), data.get('floor_number', 0))
    )
    db.commit()
    return jsonify({'message': 'Node created', 'id': cur.lastrowid}), 201


@navigation_bp.route('/edges', methods=['POST'])
@jwt_required()
def create_edge():
    from middleware.roles import _check_role
    _check_role(['admin'])
    data = request.get_json(silent=True) or {}
    db   = get_db()
    cur  = db.execute(
        'INSERT INTO navigation_edges (from_node,to_node,weight,edge_type,bidirectional) VALUES(?,?,?,?,?)',
        (data.get('from_node'), data.get('to_node'),
         data.get('weight', 1.0), data.get('edge_type', 'corridor'),
         data.get('bidirectional', 1))
    )
    db.commit()
    return jsonify({'message': 'Edge created', 'id': cur.lastrowid}), 201


@navigation_bp.route('/saved', methods=['GET'])
@jwt_required()
def saved_routes():
    user_id = int(get_jwt_identity())
    db = get_db()
    rows = db.execute(
        'SELECT s.*, fr.name AS from_name, tr.name AS to_name '
        'FROM saved_routes s '
        'LEFT JOIN rooms fr ON fr.id=s.from_room_id '
        'LEFT JOIN rooms tr ON tr.id=s.to_room_id '
        'WHERE s.user_id=? ORDER BY s.created_at DESC',
        (user_id,)
    ).fetchall()
    return jsonify([dict(r) for r in rows])


@navigation_bp.route('/saved', methods=['POST'])
@jwt_required()
def save_route():
    user_id = int(get_jwt_identity())
    data    = request.get_json(silent=True) or {}
    db      = get_db()
    import json
    cur = db.execute(
        'INSERT INTO saved_routes (user_id,from_room_id,to_room_id,name,path_data) VALUES(?,?,?,?,?)',
        (user_id, data.get('from_room_id'), data.get('to_room_id'),
         data.get('name'), json.dumps(data.get('path_data', {})))
    )
    db.commit()
    return jsonify({'message': 'Route saved', 'id': cur.lastrowid}), 201
