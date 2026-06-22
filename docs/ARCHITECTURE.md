# IndoorMap – Architecture Diagram

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        BROWSER / CLIENT                          │
│                                                                   │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │                  React 18 + Vite SPA                        │  │
│  │                                                              │  │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐  │  │
│  │  │ AuthContext  │  │ ThemeContext │  │  React Router 6  │  │  │
│  │  └──────────────┘  └──────────────┘  └──────────────────┘  │  │
│  │                                                              │  │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌───────────┐  │  │
│  │  │ MapPage  │  │Navigate  │  │ Search   │  │   Admin   │  │  │
│  │  │ FloorMap │  │  Page    │  │  Page    │  │  Pages    │  │  │
│  │  │ (SVG)    │  │ A*/Dijk  │  │  Search  │  │ Dashboard │  │  │
│  │  └──────────┘  └──────────┘  └──────────┘  └───────────┘  │  │
│  │                                                              │  │
│  │  ┌────────────────────────────────────────────────────────┐  │  │
│  │  │  Axios API Service  (JWT interceptors, auto-refresh)   │  │  │
│  │  └────────────────────────────────────────────────────────┘  │  │
│  └────────────────────────────────────────────────────────────┘  │
└───────────────────────────────────┬─────────────────────────────┘
                                    │  HTTP/REST  (port 5173→5000)
                        ┌───────────▼─────────────┐
                        │     Vite Dev Proxy        │
                        │   /api  → :5000/api       │
                        └───────────┬─────────────┘
                                    │
┌───────────────────────────────────▼─────────────────────────────┐
│                    Flask REST API  (port 5000)                    │
│                                                                   │
│  ┌───────────┐  ┌───────────┐  ┌───────────┐  ┌─────────────┐  │
│  │/api/auth  │  │/api/build-│  │/api/rooms │  │ /api/path   │  │
│  │ login     │  │  ings     │  │  search   │  │  /find      │  │
│  │ register  │  │ floors    │  │  CRUD     │  │  Dijkstra   │  │
│  │ refresh   │  │  CRUD     │  │           │  │  A*         │  │
│  └───────────┘  └───────────┘  └───────────┘  └─────────────┘  │
│                                                                   │
│  ┌──────────────────────────┐  ┌──────────────────────────────┐  │
│  │   JWT Middleware          │  │     RBAC Decorator           │  │
│  │   (Flask-JWT-Extended)   │  │   @require_role('admin')     │  │
│  └──────────────────────────┘  └──────────────────────────────┘  │
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐    │
│  │                Navigation Engine                          │    │
│  │                                                            │    │
│  │  _build_graph() → adjacency dict from DB                  │    │
│  │  _dijkstra()    → O((V+E) log V) shortest path            │    │
│  │  _astar()       → heuristic-guided search                 │    │
│  │  _reconstruct() → path from predecessor map               │    │
│  │  _path_details()→ human-readable steps + floor changes    │    │
│  └──────────────────────────────────────────────────────────┘    │
└───────────────────────────────────┬─────────────────────────────┘
                                    │
                        ┌───────────▼─────────────┐
                        │   SQLite / PostgreSQL     │
                        │                           │
                        │  users                    │
                        │  buildings                │
                        │  floors                   │
                        │  rooms                    │
                        │  navigation_nodes         │
                        │  navigation_edges         │
                        │  saved_routes             │
                        │  activity_logs            │
                        └───────────────────────────┘
```

## Request Flow – Path Finding

```
Browser                   Flask API                  SQLite
  │                           │                         │
  │  POST /api/path/find      │                         │
  │  { from_room, to_room,    │                         │
  │    building, algorithm }  │                         │
  │──────────────────────────>│                         │
  │                           │  SELECT navigation_     │
  │                           │  nodes, edges WHERE     │
  │                           │  building_id = X        │
  │                           │────────────────────────>│
  │                           │<────────────────────────│
  │                           │                         │
  │                           │ _build_graph()           │
  │                           │ _dijkstra() / _astar()  │
  │                           │ _reconstruct()          │
  │                           │ _path_details()         │
  │                           │                         │
  │  { steps, distance_m,     │                         │
  │    time_minutes,          │                         │
  │    floor_segments }       │                         │
  │<──────────────────────────│                         │
  │                           │                         │
  │ FloorMap renders SVG path │                         │
  │ overlay on current floor  │                         │
```

## Component Hierarchy

```
App
├── AuthProvider
│   └── ThemeProvider
│       └── BrowserRouter
│           ├── /login       → LoginPage
│           ├── /register    → RegisterPage
│           └── AppLayout (sidebar + topbar)
│               ├── /map      → MapPage
│               │              └── FloorMap (SVG)
│               ├── /navigate → NavigatePage
│               │              └── FloorMap (SVG + path overlay)
│               ├── /search   → SearchPage
│               └── /admin/*  → Admin pages
│                   ├── AdminDashboard
│                   ├── AdminBuildings
│                   ├── AdminFloors
│                   ├── AdminRooms
│                   ├── AdminUsers
│                   └── AdminNavNodes
```
