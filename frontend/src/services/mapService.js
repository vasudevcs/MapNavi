import api from './api'

// ── Buildings ──────────────────────────────────────────────────────────────────
export const getBuildings    = ()        => api.get('/buildings').then(r => r.data)
export const getBuilding     = id        => api.get(`/buildings/${id}`).then(r => r.data)
export const createBuilding  = data      => api.post('/buildings', data).then(r => r.data)
export const updateBuilding  = (id,data) => api.put(`/buildings/${id}`, data).then(r => r.data)
export const deleteBuilding  = id        => api.delete(`/buildings/${id}`).then(r => r.data)
export const getBuildingFloors = id      => api.get(`/buildings/${id}/floors`).then(r => r.data)

// ── Floors ─────────────────────────────────────────────────────────────────────
export const getFloors       = params    => api.get('/floors', { params }).then(r => r.data)
export const getFloor        = id        => api.get(`/floors/${id}`).then(r => r.data)
export const createFloor     = data      => api.post('/floors', data).then(r => r.data)
export const updateFloor     = (id,data) => api.put(`/floors/${id}`, data).then(r => r.data)
export const deleteFloor     = id        => api.delete(`/floors/${id}`).then(r => r.data)
export const getFloorRooms   = id        => api.get(`/floors/${id}/rooms`).then(r => r.data)
export const getFloorGraph   = id        => api.get(`/floors/${id}/nodes`).then(r => r.data)

// ── Rooms ──────────────────────────────────────────────────────────────────────
export const getRooms        = params    => api.get('/rooms', { params }).then(r => r.data)
export const searchRooms     = q         => api.get('/rooms/search', { params: { q } }).then(r => r.data)
export const getRoom         = id        => api.get(`/rooms/${id}`).then(r => r.data)
export const createRoom      = data      => api.post('/rooms', data).then(r => r.data)
export const updateRoom      = (id,data) => api.put(`/rooms/${id}`, data).then(r => r.data)
export const deleteRoom      = id        => api.delete(`/rooms/${id}`).then(r => r.data)

// ── Navigation ─────────────────────────────────────────────────────────────────
export const findPath        = data      => api.post('/path/find', data).then(r => r.data)
export const getSavedRoutes  = ()        => api.get('/path/saved').then(r => r.data)
export const saveRoute       = data      => api.post('/path/saved', data).then(r => r.data)

// ── Users ──────────────────────────────────────────────────────────────────────
export const getUsers        = ()        => api.get('/users').then(r => r.data)
export const updateUser      = (id,data) => api.put(`/users/${id}`, data).then(r => r.data)
export const deleteUser      = id        => api.delete(`/users/${id}`).then(r => r.data)
export const getActivityLogs = ()        => api.get('/users/activity').then(r => r.data)

// ── Dashboard ──────────────────────────────────────────────────────────────────
export const getDashboardStats = () => api.get('/dashboard/stats').then(r => r.data)
