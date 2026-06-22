# IndoorMap API Documentation

Base URL: `http://localhost:5000/api`

All protected endpoints require `Authorization: Bearer <access_token>` header.

---

## Authentication

### POST /auth/register
Register a new user.

**Body**
```json
{
  "name": "Arjun Krishnan",
  "email": "arjun@university.edu",
  "password": "SecurePass1",
  "role": "student"
}
```

**Response 201**
```json
{
  "message": "Registration successful",
  "user": { "id": 4, "name": "Arjun Krishnan", "email": "...", "role": "student" },
  "access_token": "<jwt>",
  "refresh_token": "<jwt>"
}
```

---

### POST /auth/login
Authenticate and receive tokens.

**Body**
```json
{ "email": "admin@indoormap.edu", "password": "Admin@123" }
```

**Response 200**
```json
{
  "message": "Login successful",
  "user": { "id": 1, "name": "System Admin", "email": "...", "role": "admin" },
  "access_token": "<jwt>",
  "refresh_token": "<jwt>"
}
```

---

### POST /auth/refresh
Refresh access token using a refresh token.

**Header**: `Authorization: Bearer <refresh_token>`

**Response 200**
```json
{ "access_token": "<new_jwt>" }
```

---

### GET /auth/me
Get current user profile. Requires JWT.

---

### PUT /auth/change-password
Change password. Requires JWT.

**Body**
```json
{ "old_password": "...", "new_password": "..." }
```

---

## Buildings

### GET /buildings
List all active buildings (with floor and room counts).

**Response 200**
```json
[
  {
    "id": 1, "name": "Main Academic Block", "code": "MAB",
    "description": "...", "address": "...",
    "total_floors": 4, "actual_floors": 4, "room_count": 26,
    "latitude": 11.8745, "longitude": 75.3704
  }
]
```

---

### GET /buildings/:id
Get single building.

---

### POST /buildings *(Admin)*
Create a building.

**Body**
```json
{
  "name": "Engineering Block",
  "code": "EB",
  "description": "...",
  "address": "East Campus",
  "total_floors": 3,
  "latitude": 11.875,
  "longitude": 75.371
}
```

---

### PUT /buildings/:id *(Admin)*
Update building fields.

---

### DELETE /buildings/:id *(Admin)*
Soft-delete a building.

---

### GET /buildings/:id/floors
List all floors for a building.

---

## Floors

### GET /floors
List floors. Optional query params: `?building_id=1`

---

### POST /floors *(Admin)*
```json
{
  "building_id": 1,
  "floor_number": 0,
  "name": "Ground Floor",
  "description": "Entrance and Admin",
  "width": 900,
  "height": 700,
  "scale_factor": 1.0
}
```

---

### GET /floors/:id/rooms
List all rooms on a floor.

---

### GET /floors/:id/nodes
Get navigation graph for a floor (nodes + edges).

---

## Rooms

### GET /rooms
List rooms. Query params: `building_id`, `floor_id`, `type`, `department`, `q` (search).

---

### GET /rooms/search?q=:query
Full-text search across room name, number, department. Returns max 20 results.

**Response**
```json
[
  {
    "id": 5, "room_number": "1-002", "name": "Lab 1 - Programming",
    "type": "lab", "department": "CS",
    "floor_number": 1, "floor_name": "First Floor",
    "building_name": "Main Academic Block", "building_id": 1
  }
]
```

---

### POST /rooms *(Admin)*
```json
{
  "floor_id": 2,
  "building_id": 1,
  "room_number": "1-101",
  "name": "Classroom 101",
  "type": "classroom",
  "capacity": 60,
  "department": "CS",
  "x_coord": 200,
  "y_coord": 300,
  "width": 80,
  "height": 60
}
```

Valid `type` values: `classroom`, `lab`, `office`, `library`, `washroom`,
`seminar_hall`, `department`, `staff_room`, `cafeteria`, `staircase`,
`elevator`, `junction`, `other`

---

## Navigation

### POST /path/find
Find shortest path between two rooms.

**Body**
```json
{
  "from_room_id": 1,
  "to_room_id": 5,
  "building_id": 1,
  "algorithm": "dijkstra"
}
```

`algorithm` options: `dijkstra` | `astar`

**Response 200**
```json
{
  "algorithm": "dijkstra",
  "from_room": { "id": 1, "name": "Main Entrance" },
  "to_room":   { "id": 5, "name": "Lab 1 - Programming" },
  "path_nodes": [12, 25, 26, 30, 14],
  "node_details": [ ... ],
  "floor_segments": {
    "0": [{ "node_id": 12, "x": 110, "y": 50 }],
    "1": [{ "node_id": 14, "x": 250, "y": 130 }]
  },
  "steps": [
    { "action": "start",        "label": "Start at Main Entrance", "floor": 0, "x": 110, "y": 50 },
    { "action": "floor_change", "label": "Take stairs up to floor 1", "via": "staircase", "from_floor": 0, "to_floor": 1 },
    { "action": "arrive",       "label": "Arrive at Lab 1 - Programming", "floor": 1, "x": 250, "y": 130 }
  ],
  "distance_m": 45.2,
  "time_seconds": 38,
  "time_minutes": 0.6,
  "total_cost": 452.0
}
```

---

### GET /path/saved
Get current user's saved routes.

---

### POST /path/saved
Save a route.

```json
{
  "from_room_id": 1,
  "to_room_id": 5,
  "name": "Home → Lab",
  "path_data": { ... }
}
```

---

### POST /path/nodes *(Admin)*
Create a navigation node.

```json
{
  "floor_id": 1, "building_id": 1,
  "node_type": "junction",
  "label": "J-GF-9",
  "x_coord": 300, "y_coord": 200,
  "floor_number": 0
}
```

---

### POST /path/edges *(Admin)*
Create a navigation edge.

```json
{
  "from_node": 12,
  "to_node": 25,
  "weight": 45.5,
  "edge_type": "corridor",
  "bidirectional": 1
}
```

---

## Users *(Admin only)*

### GET /users
List all users.

### PUT /users/:id
Update user (name, email, role, is_active, password).

### DELETE /users/:id
Deactivate user.

### GET /users/activity
Recent activity log (last 200 entries).

---

## Dashboard *(Admin only)*

### GET /dashboard/stats
```json
{
  "buildings": 3,
  "floors": 9,
  "rooms": 26,
  "users": 3,
  "nav_nodes": 34,
  "nav_edges": 40,
  "rooms_by_type": [
    { "type": "classroom", "count": 10 },
    { "type": "lab", "count": 6 }
  ],
  "recent_activity": [ ... ]
}
```

---

## Error Responses

All errors return JSON:
```json
{ "error": "Human-readable error message" }
```

| Status | Meaning                  |
|--------|--------------------------|
| 400    | Bad request / validation |
| 401    | Unauthorized / bad token |
| 403    | Forbidden (role check)   |
| 404    | Not found                |
| 409    | Conflict (duplicate)     |
| 500    | Internal server error    |
