# 🗺️ IndoorMap – University Campus Indoor Navigation System

[![Python](https://img.shields.io/badge/Python-3.10+-blue.svg)](https://python.org)
[![Flask](https://img.shields.io/badge/Flask-3.0-green.svg)](https://flask.palletsprojects.com)
[![React](https://img.shields.io/badge/React-18-61dafb.svg)](https://reactjs.org)
[![Vite](https://img.shields.io/badge/Vite-5-646cff.svg)](https://vitejs.dev)
[![TailwindCSS](https://img.shields.io/badge/Tailwind-3.4-38bdf8.svg)](https://tailwindcss.com)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

A full-stack, production-ready indoor campus navigation system. Users can view building floor maps rendered in SVG, search for rooms and facilities, and find the shortest path between any two locations using **Dijkstra** or **A\*** algorithms.

---

## ✨ Features

| Feature | Details |
|---------|---------|
| 🗺️ Interactive Floor Maps | SVG-based, zoomable/pannable maps with room tooltips |
| 🔍 Instant Search | Search by room number, name, or department |
| 🧭 Path Navigation | Dijkstra & A\* with step-by-step directions |
| 🏢 Multi-floor Support | Staircase & elevator transitions between floors |
| 🔐 JWT Auth | Role-based access (Admin / Staff / Student) |
| 📊 Admin Dashboard | Full CRUD for buildings, floors, rooms, users |
| 🌙 Dark Mode | System-aware + toggle |
| 📱 Responsive | Mobile-friendly sidebar + adaptive layout |

---

## 🛠️ Tech Stack

**Frontend**
- React 18 + Vite 5
- Tailwind CSS 3.4
- React Router 6
- Axios with JWT interceptors
- react-hot-toast · lucide-react

**Backend**
- Python 3.10+ · Flask 3
- Flask-JWT-Extended
- bcrypt · Flask-CORS
- SQLite (dev) → PostgreSQL (prod)

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- Python 3.10+
- pip

### 1 – Clone
```bash
git clone https://github.com/YOUR_USERNAME/IndoorMap.git
cd IndoorMap
```

### 2 – Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate       # Windows: venv\Scripts\activate
pip install -r ../requirements.txt
python app.py
# → API running at http://localhost:5000
```

The database (`indoormap.db`) is created automatically on first run, including:
- 3 sample buildings (Main Academic Block, Science Block, Central Library)
- 4 floors with rooms
- A seeded navigation graph
- Demo user accounts

### 3 – Frontend
```bash
cd frontend
npm install
npm run dev
# → App running at http://localhost:5173
```

---

## 🔑 Demo Accounts

| Role    | Email                     | Password      |
|---------|---------------------------|---------------|
| Admin   | admin@indoormap.edu       | Admin@123     |
| Staff   | priya@indoormap.edu       | Staff@123     |
| Student | arjun@indoormap.edu       | Student@123   |

---

## 📁 Project Structure

```
IndoorMap/
├── backend/
│   ├── app.py                  # Flask app factory
│   ├── database/
│   │   └── db.py               # Schema, init, seed data
│   ├── routes/
│   │   ├── auth.py             # Login, register, refresh
│   │   ├── buildings.py        # Building CRUD
│   │   ├── floors.py           # Floor CRUD + graph
│   │   ├── rooms.py            # Room CRUD + search
│   │   ├── navigation.py       # Dijkstra / A* pathfinding
│   │   ├── users.py            # User management (admin)
│   │   └── dashboard.py        # Stats
│   ├── middleware/
│   │   └── roles.py            # RBAC decorator
│   └── utils/
│       ├── validators.py
│       ├── activity.py
│       └── error_handlers.py
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx             # Router + guards
│   │   ├── main.jsx
│   │   ├── context/
│   │   │   ├── AuthContext.jsx
│   │   │   └── ThemeContext.jsx
│   │   ├── services/
│   │   │   ├── api.js          # Axios + JWT interceptors
│   │   │   └── mapService.js   # Domain service functions
│   │   ├── components/
│   │   │   ├── shared/
│   │   │   │   └── AppLayout.jsx
│   │   │   ├── map/
│   │   │   │   └── FloorMap.jsx  # SVG renderer
│   │   │   └── admin/
│   │   │       └── AdminComponents.jsx
│   │   └── pages/
│   │       ├── auth/   LoginPage, RegisterPage
│   │       ├── MapPage.jsx
│   │       ├── NavigatePage.jsx
│   │       ├── SearchPage.jsx
│   │       └── admin/  Dashboard, Buildings, Floors, Rooms, Users, NavNodes
│   ├── index.html
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── package.json
│
├── docs/
│   ├── API.md
│   ├── ER_DIAGRAM.md
│   └── ARCHITECTURE.md
│
├── requirements.txt
└── README.md
```

---

## 🔌 API Reference

See [docs/API.md](docs/API.md) for full endpoint documentation.

| Method | Endpoint             | Auth  | Description         |
|--------|---------------------|-------|---------------------|
| POST   | /api/auth/login     | –     | Login               |
| POST   | /api/auth/register  | –     | Register            |
| GET    | /api/buildings      | JWT   | List buildings      |
| POST   | /api/buildings      | Admin | Create building     |
| GET    | /api/floors         | JWT   | List floors         |
| GET    | /api/rooms/search   | JWT   | Search rooms        |
| POST   | /api/path/find      | JWT   | Find shortest path  |
| GET    | /api/dashboard/stats| Admin | Dashboard stats     |

---

## 🧭 Navigation Algorithm

The pathfinding engine builds an in-memory **adjacency graph** from `navigation_nodes` and `navigation_edges` stored in the database.

```
User selects: Room A → Room B

1. Resolve rooms to their nearest navigation node
2. Run Dijkstra or A* on the graph
3. Reconstruct path from predecessor map
4. Annotate with floor-change steps (stairs/elevators)
5. Return path + step-by-step directions + distance + time
```

- **Dijkstra**: guaranteed shortest path, explores all neighbours
- **A\***: uses Euclidean distance heuristic for faster convergence
- **Walking speed**: 1.2 m/s (configurable in `navigation.py`)
- **Floor penalty**: +30 weight units per floor transition

---

## 🔒 Role Permissions

| Feature                   | Admin | Staff | Student |
|---------------------------|:-----:|:-----:|:-------:|
| View maps                 | ✓     | ✓     | ✓       |
| Search rooms              | ✓     | ✓     | ✓       |
| Navigate                  | ✓     | ✓     | ✓       |
| Admin dashboard           | ✓     |       |         |
| Manage buildings/floors   | ✓     |       |         |
| Manage rooms              | ✓     |       |         |
| Manage navigation graph   | ✓     |       |         |
| Manage users              | ✓     |       |         |

---

## 🗄️ Database

SQLite is used in development. To switch to PostgreSQL:

```bash
# Set environment variable
export DATABASE_URL=postgresql://user:password@localhost:5432/indoormap
pip install psycopg2-binary
```

---

## 🌐 Production Deployment

```bash
# Backend with Gunicorn
cd backend
gunicorn -w 4 -b 0.0.0.0:5000 "app:create_app()"

# Frontend build
cd frontend
npm run build
# Serve dist/ with nginx or any static host
```

---

## 📄 License

MIT © 2024 IndoorMap Project
