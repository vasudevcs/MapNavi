import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'

// Auth pages
import LoginPage    from './pages/auth/LoginPage'
import RegisterPage from './pages/auth/RegisterPage'

// Layout
import AppLayout from './components/shared/AppLayout'

// Shared pages
import MapPage        from './pages/MapPage'
import NavigatePage   from './pages/NavigatePage'
import SearchPage     from './pages/SearchPage'

// Admin pages
import AdminDashboard   from './pages/admin/AdminDashboard'
import AdminBuildings   from './pages/admin/AdminBuildings'
import AdminFloors      from './pages/admin/AdminFloors'
import AdminRooms       from './pages/admin/AdminRooms'
import AdminUsers       from './pages/admin/AdminUsers'
import AdminNavNodes    from './pages/admin/AdminNavNodes'

function PrivateRoute({ children, roles }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="h-screen flex items-center justify-center text-primary-600 text-lg font-medium">Loading…</div>
  if (!user)   return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/map" replace />
  return children
}

function PublicRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return null
  if (user)    return <Navigate to={user.role === 'admin' ? '/admin' : '/map'} replace />
  return children
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Routes>
          {/* Public */}
          <Route path="/login"    element={<PublicRoute><LoginPage /></PublicRoute>} />
          <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />

          {/* Protected – all roles */}
          <Route element={<PrivateRoute><AppLayout /></PrivateRoute>}>
            <Route path="/map"      element={<MapPage />} />
            <Route path="/navigate" element={<NavigatePage />} />
            <Route path="/search"   element={<SearchPage />} />

            {/* Admin only */}
            <Route path="/admin"          element={<PrivateRoute roles={['admin']}><AdminDashboard /></PrivateRoute>} />
            <Route path="/admin/buildings"element={<PrivateRoute roles={['admin']}><AdminBuildings /></PrivateRoute>} />
            <Route path="/admin/floors"   element={<PrivateRoute roles={['admin']}><AdminFloors /></PrivateRoute>} />
            <Route path="/admin/rooms"    element={<PrivateRoute roles={['admin']}><AdminRooms /></PrivateRoute>} />
            <Route path="/admin/users"    element={<PrivateRoute roles={['admin']}><AdminUsers /></PrivateRoute>} />
            <Route path="/admin/nodes"    element={<PrivateRoute roles={['admin']}><AdminNavNodes /></PrivateRoute>} />
          </Route>

          {/* Default redirects */}
          <Route path="/"  element={<Navigate to="/map" replace />} />
          <Route path="*"  element={<Navigate to="/map" replace />} />
        </Routes>
      </AuthProvider>
    </ThemeProvider>
  )
}
