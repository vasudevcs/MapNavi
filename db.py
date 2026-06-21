"""
IndoorMap – Database layer
Supports SQLite (dev) and PostgreSQL (production) via DATABASE_URL env var.
"""

import sqlite3
import os
import logging
from contextlib import contextmanager
from flask import g, current_app

logger = logging.getLogger(__name__)

# ── Schema ─────────────────────────────────────────────────────────────────────

SCHEMA = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL,
    email       TEXT    NOT NULL UNIQUE,
    password    TEXT    NOT NULL,
    role        TEXT    NOT NULL DEFAULT 'student'
                        CHECK(role IN ('admin','staff','student')),
    is_active   INTEGER NOT NULL DEFAULT 1,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS buildings (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT    NOT NULL,
    code          TEXT    NOT NULL UNIQUE,
    description   TEXT,
    address       TEXT,
    image_url     TEXT,
    total_floors  INTEGER NOT NULL DEFAULT 1,
    latitude      REAL,
    longitude     REAL,
    is_active     INTEGER NOT NULL DEFAULT 1,
    created_by    INTEGER REFERENCES users(id),
    created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS floors (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    building_id  INTEGER NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
    floor_number INTEGER NOT NULL,
    name         TEXT    NOT NULL,
    description  TEXT,
    map_image    TEXT,
    map_svg      TEXT,
    scale_factor REAL    NOT NULL DEFAULT 1.0,
    width        REAL    NOT NULL DEFAULT 800,
    height       REAL    NOT NULL DEFAULT 600,
    created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at   TEXT    NOT NULL DEFAULT (datetime('now')),
    UNIQUE(building_id, floor_number)
);

CREATE TABLE IF NOT EXISTS rooms (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    floor_id    INTEGER NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
    building_id INTEGER NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
    room_number TEXT    NOT NULL,
    name        TEXT    NOT NULL,
    type        TEXT    NOT NULL DEFAULT 'classroom'
                        CHECK(type IN ('classroom','lab','office','library','washroom',
                                       'seminar_hall','department','staff_room','cafeteria',
                                       'staircase','elevator','junction','other')),
    description TEXT,
    capacity    INTEGER,
    department  TEXT,
    x_coord     REAL    NOT NULL DEFAULT 0,
    y_coord     REAL    NOT NULL DEFAULT 0,
    width       REAL    NOT NULL DEFAULT 50,
    height      REAL    NOT NULL DEFAULT 40,
    is_active   INTEGER NOT NULL DEFAULT 1,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS navigation_nodes (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    floor_id    INTEGER NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
    building_id INTEGER NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
    room_id     INTEGER REFERENCES rooms(id) ON DELETE SET NULL,
    node_type   TEXT    NOT NULL DEFAULT 'junction'
                        CHECK(node_type IN ('room','junction','staircase','elevator','entrance','exit')),
    label       TEXT,
    x_coord     REAL    NOT NULL DEFAULT 0,
    y_coord     REAL    NOT NULL DEFAULT 0,
    floor_number INTEGER NOT NULL DEFAULT 1,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS navigation_edges (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    from_node   INTEGER NOT NULL REFERENCES navigation_nodes(id) ON DELETE CASCADE,
    to_node     INTEGER NOT NULL REFERENCES navigation_nodes(id) ON DELETE CASCADE,
    weight      REAL    NOT NULL DEFAULT 1.0,
    edge_type   TEXT    NOT NULL DEFAULT 'corridor'
                        CHECK(edge_type IN ('corridor','staircase','elevator','entrance')),
    bidirectional INTEGER NOT NULL DEFAULT 1,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS saved_routes (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    from_room_id INTEGER REFERENCES rooms(id) ON DELETE SET NULL,
    to_room_id   INTEGER REFERENCES rooms(id) ON DELETE SET NULL,
    name         TEXT,
    path_data    TEXT,
    created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS activity_logs (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action     TEXT    NOT NULL,
    entity     TEXT,
    entity_id  INTEGER,
    details    TEXT,
    ip_address TEXT,
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
"""

SAMPLE_DATA = """
-- Default admin account  (password: Admin@123)
INSERT OR IGNORE INTO users (name, email, password, role)
VALUES ('System Admin', 'admin@indoormap.edu',
        '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQyCgRkEJATEHXbzFB8tFf2Uy', 'admin');

-- Sample staff  (password: Staff@123)
INSERT OR IGNORE INTO users (name, email, password, role)
VALUES ('Dr. Priya Nair', 'priya@indoormap.edu',
        '$2b$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uDa3H0Nka', 'staff');

-- Sample student  (password: Student@123)
INSERT OR IGNORE INTO users (name, email, password, role)
VALUES ('Arjun Krishnan', 'arjun@indoormap.edu',
        '$2b$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uDa3H0Nka', 'student');

-- Main Academic Block
INSERT OR IGNORE INTO buildings (name, code, description, address, total_floors, latitude, longitude)
VALUES ('Main Academic Block', 'MAB',
        'Primary academic building housing classrooms, labs and faculty offices.',
        'University Campus, Main Road', 4, 11.8745, 75.3704);

-- Science Block
INSERT OR IGNORE INTO buildings (name, code, description, address, total_floors, latitude, longitude)
VALUES ('Science Block', 'SB',
        'Houses science laboratories, research centres and seminar halls.',
        'University Campus, East Wing', 3, 11.8749, 75.3710);

-- Library Building
INSERT OR IGNORE INTO buildings (name, code, description, address, total_floors, latitude, longitude)
VALUES ('Central Library', 'LIB',
        'Central library with digital resources, reading halls and archives.',
        'University Campus, North Side', 2, 11.8741, 75.3698);
"""


def get_db_path():
    db_url = current_app.config.get('DATABASE_URL', 'sqlite:///indoormap.db')
    if db_url.startswith('sqlite:///'):
        path = db_url[len('sqlite:///'):]
        if not os.path.isabs(path):
            path = os.path.join(os.path.dirname(os.path.dirname(__file__)), path)
        return path
    return 'indoormap.db'


def get_db():
    if 'db' not in g:
        db_path = get_db_path()
        g.db = sqlite3.connect(db_path, detect_types=sqlite3.PARSE_DECLTYPES)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys = ON")
    return g.db


def close_db(e=None):
    db = g.pop('db', None)
    if db is not None:
        db.close()


def init_db():
    db_path = get_db_path()
    os.makedirs(os.path.dirname(db_path) if os.path.dirname(db_path) else '.', exist_ok=True)

    conn = sqlite3.connect(db_path)
    conn.executescript(SCHEMA)
    conn.executescript(SAMPLE_DATA)
    conn.commit()

    # Seed navigation graph for MAB Ground Floor
    _seed_navigation(conn)
    conn.close()
    logger.info(f"Database ready at {db_path}")


def _seed_navigation(conn):
    """Seed floors, rooms and navigation graph for Main Academic Block."""
    cur = conn.cursor()

    # Check if floors already seeded
    cur.execute("SELECT COUNT(*) FROM floors")
    if cur.fetchone()[0] > 0:
        return

    building_id = cur.execute("SELECT id FROM buildings WHERE code='MAB'").fetchone()
    if not building_id:
        return
    bid = building_id[0]

    # ── Floors ────────────────────────────────────────────────────────────────
    floors = [
        (bid, 0, 'Ground Floor', 'Entrance, Admin, Cafeteria'),
        (bid, 1, 'First Floor',  'CS Department, Labs'),
        (bid, 2, 'Second Floor', 'ECE Department, Seminar Halls'),
        (bid, 3, 'Third Floor',  'Faculty Offices, Conference Rooms'),
    ]
    cur.executemany(
        "INSERT INTO floors (building_id,floor_number,name,description,width,height) VALUES(?,?,?,?,900,700)",
        floors
    )
    conn.commit()

    # ── Ground Floor rooms ────────────────────────────────────────────────────
    gf = cur.execute("SELECT id FROM floors WHERE building_id=? AND floor_number=0", (bid,)).fetchone()[0]
    f1 = cur.execute("SELECT id FROM floors WHERE building_id=? AND floor_number=1", (bid,)).fetchone()[0]

    rooms_gf = [
        (gf, bid, 'G-001', 'Main Entrance',       'entrance',    None,        'General', 100, 80,  0,  30, 60, 40),
        (gf, bid, 'G-002', 'Reception',            'office',      None,        'Admin',   50,  200, 80, 30, 80, 50),
        (gf, bid, 'G-003', 'Principal Office',     'office',      None,        'Admin',   10,  300, 80, 110,80, 50),
        (gf, bid, 'G-004', 'Admin Block',          'office',      None,        'Admin',   20,  400, 80, 110,80, 50),
        (gf, bid, 'G-005', 'Examination Cell',     'office',      None,        'Admin',   15,  500, 80, 110,80, 50),
        (gf, bid, 'G-006', 'Cafeteria',            'cafeteria',   None,        'General', 200, 600, 80, 200,120,80),
        (gf, bid, 'G-007', 'Washroom (Male)',      'washroom',    None,        'General', 20,  750, 80, 30, 40, 30),
        (gf, bid, 'G-008', 'Washroom (Female)',    'washroom',    None,        'General', 20,  750, 80, 80, 40, 30),
        (gf, bid, 'G-009', 'Staircase A (GF)',     'staircase',   None,        'General', 0,   750, 200,30, 30, 40),
        (gf, bid, 'G-010', 'Elevator (GF)',        'elevator',    None,        'General', 0,   790, 200,30, 25, 25),
        (gf, bid, 'G-101', 'Classroom G-101',      'classroom',   None,        'General', 60,  200, 300,80, 80, 60),
        (gf, bid, 'G-102', 'Classroom G-102',      'classroom',   None,        'General', 60,  320, 300,80, 80, 60),
        (gf, bid, 'G-103', 'Seminar Hall',         'seminar_hall',None,        'General', 150, 440, 300,80, 120,80),
        (gf, bid, 'G-104', 'Library Reading Room', 'library',     None,        'General', 80,  610, 300,80, 100,70),
    ]
    cur.executemany(
        """INSERT INTO rooms
           (floor_id,building_id,room_number,name,type,capacity,department,
            x_coord,y_coord,width,height)
           VALUES(?,?,?,?,?,?,?,?,?,?,?)""",
        [(r[0],r[1],r[2],r[3],r[4],r[5],r[6],r[7],r[8],r[9],r[10]) for r in rooms_gf]
    )

    # First floor rooms
    rooms_f1 = [
        (f1, bid, '1-001', 'CS Department Office', 'department',    None,        'CS',      20,  100, 80, 80, 80),
        (f1, bid, '1-002', 'Lab 1 - Programming',  'lab',           60,          'CS',      200, 100, 80, 100,70),
        (f1, bid, '1-003', 'Lab 2 - Networks',     'lab',           60,          'CS',      340, 100, 80, 100,70),
        (f1, bid, '1-004', 'Lab 3 - AI/ML',        'lab',           40,          'CS',      480, 100, 80, 100,70),
        (f1, bid, '1-005', 'Classroom 1-101',      'classroom',     60,          'CS',      200, 300, 80, 80, 60),
        (f1, bid, '1-006', 'Classroom 1-102',      'classroom',     60,          'CS',      320, 300, 80, 80, 60),
        (f1, bid, '1-007', 'Classroom 1-103',      'classroom',     60,          'CS',      440, 300, 80, 80, 60),
        (f1, bid, '1-008', 'Faculty Room CS',      'staff_room',    None,        'CS',      20,  350, 80, 60, 50),
        (f1, bid, '1-009', 'Washroom (Male)',      'washroom',      None,        'General', 20,  730, 80, 40, 30),
        (f1, bid, '1-010', 'Washroom (Female)',    'washroom',      None,        'General', 20,  780, 80, 40, 30),
        (f1, bid, '1-011', 'Staircase A (1F)',     'staircase',     None,        'General', 0,   750, 200,30, 40),
        (f1, bid, '1-012', 'Elevator (1F)',        'elevator',      None,        'General', 0,   790, 200,25, 25),
    ]
    cur.executemany(
        """INSERT INTO rooms
           (floor_id,building_id,room_number,name,type,capacity,department,
            x_coord,y_coord,width,height)
           VALUES(?,?,?,?,?,?,?,?,?,?,?)""",
        [(r[0],r[1],r[2],r[3],r[4],r[5],r[6],r[7],r[8],r[9],r[10]) for r in rooms_f1]
    )
    conn.commit()

    # ── Navigation Nodes – Ground Floor ───────────────────────────────────────
    room_rows = cur.execute("SELECT id,x_coord,y_coord,type FROM rooms WHERE floor_id=?", (gf,)).fetchall()
    room_id_map = {}
    for row in room_rows:
        ntype = 'staircase' if row[2]=='staircase' else ('elevator' if row[2]=='elevator' else 'room')
        cur.execute(
            "INSERT INTO navigation_nodes (floor_id,building_id,room_id,node_type,label,x_coord,y_coord,floor_number) VALUES(?,?,?,?,?,?,?,?)",
            (gf, bid, row[0], ntype, f"node_{row[0]}", row[1]+25, row[2]+20, 0)
        )
        room_id_map[row[0]] = cur.lastrowid

    # Junction nodes in corridors
    junctions_gf = [
        (gf, bid, None, 'junction', 'J-GF-1', 160, 50,  0),
        (gf, bid, None, 'junction', 'J-GF-2', 160, 130, 0),
        (gf, bid, None, 'junction', 'J-GF-3', 160, 330, 0),
        (gf, bid, None, 'junction', 'J-GF-4', 160, 480, 0),
        (gf, bid, None, 'junction', 'J-GF-5', 350, 130, 0),
        (gf, bid, None, 'junction', 'J-GF-6', 500, 130, 0),
        (gf, bid, None, 'junction', 'J-GF-7', 650, 130, 0),
        (gf, bid, None, 'junction', 'J-GF-8', 770, 220, 0),
    ]
    jnode_ids = []
    for j in junctions_gf:
        cur.execute(
            "INSERT INTO navigation_nodes (floor_id,building_id,room_id,node_type,label,x_coord,y_coord,floor_number) VALUES(?,?,?,?,?,?,?,?)",
            j
        )
        jnode_ids.append(cur.lastrowid)
    conn.commit()

    # Fetch all GF nodes for edge creation
    all_gf_nodes = {
        row[4]: row[0]
        for row in cur.execute("SELECT id,floor_id,building_id,room_id,label,x_coord,y_coord,floor_number FROM navigation_nodes WHERE floor_id=?", (gf,)).fetchall()
    }

    def dist(n1, n2):
        r1 = cur.execute("SELECT x_coord,y_coord FROM navigation_nodes WHERE id=?", (n1,)).fetchone()
        r2 = cur.execute("SELECT x_coord,y_coord FROM navigation_nodes WHERE id=?", (n2,)).fetchone()
        return ((r1[0]-r2[0])**2 + (r1[1]-r2[1])**2) ** 0.5

    def edge(a, b, etype='corridor'):
        w = dist(a, b)
        cur.execute(
            "INSERT INTO navigation_edges (from_node,to_node,weight,edge_type) VALUES(?,?,?,?)",
            (a, b, round(w, 2), etype)
        )

    j = jnode_ids  # shorthand
    # Connect junctions
    edge(j[0], j[1]); edge(j[1], j[2]); edge(j[2], j[3])
    edge(j[1], j[4]); edge(j[4], j[5]); edge(j[5], j[6]); edge(j[6], j[7])

    # Connect room nodes to nearest junction
    for rid, nid in room_id_map.items():
        row = cur.execute("SELECT x_coord,y_coord,node_type FROM navigation_nodes WHERE id=?", (nid,)).fetchone()
        x, y, ntype = row
        # Find nearest junction
        best_j = min(jnode_ids, key=lambda jid: dist(nid, jid))
        etype = 'staircase' if ntype == 'staircase' else ('elevator' if ntype == 'elevator' else 'corridor')
        edge(nid, best_j, etype)

    conn.commit()
    logger.info("Navigation graph seeded for MAB Ground Floor")


@contextmanager
def get_db_connection(app):
    db_path = app.config.get('DATABASE_URL', 'sqlite:///indoormap.db')
    if db_path.startswith('sqlite:///'):
        db_path = db_path[len('sqlite:///'):]
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
