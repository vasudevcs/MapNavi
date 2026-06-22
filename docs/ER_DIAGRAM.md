# IndoorMap – Entity Relationship Diagram

```
┌──────────────┐         ┌─────────────────┐        ┌──────────────────┐
│    users     │         │    buildings     │        │     floors       │
├──────────────┤         ├─────────────────┤        ├──────────────────┤
│ id (PK)      │         │ id (PK)         │───┐    │ id (PK)          │
│ name         │    ┌────│ created_by (FK) │   └───>│ building_id (FK) │
│ email        │    │    │ name            │        │ floor_number     │
│ password     │<───┘    │ code            │        │ name             │
│ role         │         │ description     │        │ description      │
│ is_active    │         │ address         │        │ map_svg          │
│ created_at   │         │ image_url       │        │ scale_factor     │
│ updated_at   │         │ total_floors    │        │ width            │
└──────────────┘         │ latitude        │        │ height           │
                         │ longitude       │        │ created_at       │
                         │ is_active       │        │ updated_at       │
                         └─────────────────┘        └──────────────────┘
                                  │                         │
                                  │ 1:N                     │ 1:N
                                  ▼                         ▼
                         ┌────────────────────────────────────────┐
                         │                 rooms                  │
                         ├────────────────────────────────────────┤
                         │ id (PK)                                │
                         │ floor_id    (FK → floors.id)           │
                         │ building_id (FK → buildings.id)        │
                         │ room_number                            │
                         │ name                                   │
                         │ type  [classroom|lab|office|library    │
                         │        washroom|seminar_hall|dept|...] │
                         │ description                            │
                         │ capacity                               │
                         │ department                             │
                         │ x_coord, y_coord (SVG position)        │
                         │ width, height    (SVG dimensions)      │
                         │ is_active                              │
                         └────────────────────────────────────────┘
                                         │
                                         │ 0:1
                                         ▼
                         ┌────────────────────────────────────────┐
                         │           navigation_nodes              │
                         ├────────────────────────────────────────┤
                         │ id (PK)                                │
                         │ floor_id    (FK → floors.id)           │
                         │ building_id (FK → buildings.id)        │
                         │ room_id     (FK → rooms.id, nullable)  │
                         │ node_type   [room|junction|staircase   │
                         │              elevator|entrance|exit]   │
                         │ label                                  │
                         │ x_coord, y_coord                       │
                         │ floor_number                           │
                         └────────────────────────────────────────┘
                               │                      │
                               │ from_node            │ to_node
                               └──────────┬───────────┘
                                          ▼
                         ┌────────────────────────────────────────┐
                         │           navigation_edges              │
                         ├────────────────────────────────────────┤
                         │ id (PK)                                │
                         │ from_node    (FK → navigation_nodes)   │
                         │ to_node      (FK → navigation_nodes)   │
                         │ weight       (Euclidean distance px)   │
                         │ edge_type    [corridor|staircase|...] │
                         │ bidirectional                          │
                         └────────────────────────────────────────┘


┌──────────────┐         ┌──────────────────────────────────────┐
│    users     │         │            saved_routes               │
├──────────────┤    ┌───>├──────────────────────────────────────┤
│ id (PK)      │────┘    │ id (PK)                              │
│ ...          │         │ user_id      (FK → users.id)         │
└──────────────┘         │ from_room_id (FK → rooms.id)         │
                         │ to_room_id   (FK → rooms.id)         │
                         │ name                                  │
                         │ path_data    (JSON blob)              │
                         │ created_at                            │
                         └──────────────────────────────────────┘

┌──────────────┐         ┌──────────────────────────────────────┐
│    users     │         │           activity_logs               │
├──────────────┤    ┌───>├──────────────────────────────────────┤
│ id (PK)      │────┘    │ id (PK)                              │
│ ...          │         │ user_id   (FK → users.id, nullable)  │
└──────────────┘         │ action    [LOGIN|CREATE|UPDATE|...]  │
                         │ entity    (buildings/rooms/...)       │
                         │ entity_id                             │
                         │ details                               │
                         │ ip_address                            │
                         │ created_at                            │
                         └──────────────────────────────────────┘
```

## Relationships Summary

| Relationship | Cardinality | Notes |
|---|---|---|
| buildings → floors | 1:N | CASCADE delete |
| buildings → rooms  | 1:N | CASCADE delete |
| floors → rooms     | 1:N | CASCADE delete |
| rooms → navigation_nodes | 0:1 | One node per room (optional) |
| navigation_nodes → navigation_edges (from) | 1:N | CASCADE delete |
| navigation_nodes → navigation_edges (to)   | 1:N | CASCADE delete |
| users → saved_routes | 1:N | CASCADE delete |
| users → activity_logs | 1:N | SET NULL on user delete |
