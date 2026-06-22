import { useState, useEffect } from 'react'
import { Building2, Layers, DoorOpen, Users, Network, GitBranch, TrendingUp, Activity } from 'lucide-react'
import { getDashboardStats } from '../../services/mapService'
import { Link } from 'react-router-dom'

function StatCard({ icon: Icon, label, value, color, to }) {
  const content = (
    <div className={`card p-5 flex items-center gap-4 hover:shadow-md transition-shadow ${to ? 'cursor-pointer' : ''}`}>
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
        <Icon className="w-6 h-6 text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-900 dark:text-white">{value ?? '—'}</p>
        <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
      </div>
    </div>
  )
  return to ? <Link to={to}>{content}</Link> : content
}

const TYPE_COLORS = {
  classroom:    '#3b82f6', lab:         '#22c55e', office:      '#eab308',
  library:      '#a855f7', seminar_hall:'#ec4899', department:  '#f97316',
  cafeteria:    '#ef4444', staff_room:  '#14b8a6', washroom:    '#94a3b8',
  staircase:    '#64748b', elevator:    '#10b981', other:       '#cbd5e1',
}

function MiniBar({ label, value, max, color }) {
  const pct = max ? Math.round((value / max) * 100) : 0
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs text-slate-500 dark:text-slate-400 w-28 truncate capitalize">{label.replace(/_/g,' ')}</span>
      <div className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-full h-2">
        <div className="h-2 rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: color || '#3b82f6' }} />
      </div>
      <span className="text-xs font-medium text-slate-700 dark:text-slate-300 w-6 text-right">{value}</span>
    </div>
  )
}

export default function AdminDashboard() {
  const [stats, setStats]   = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getDashboardStats()
      .then(setStats)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const maxType = stats?.rooms_by_type?.[0]?.count || 1

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Admin Dashboard</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Campus system overview and management</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {/* Stat cards */}
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <StatCard icon={Building2}   label="Buildings"    value={stats?.buildings}  color="bg-primary-600"  to="/admin/buildings" />
            <StatCard icon={Layers}      label="Floors"       value={stats?.floors}     color="bg-teal-600"     to="/admin/floors" />
            <StatCard icon={DoorOpen}    label="Rooms"        value={stats?.rooms}      color="bg-orange-500"   to="/admin/rooms" />
            <StatCard icon={Users}       label="Users"        value={stats?.users}      color="bg-purple-600"   to="/admin/users" />
            <StatCard icon={Network}     label="Nav Nodes"    value={stats?.nav_nodes}  color="bg-rose-500"     to="/admin/nodes" />
            <StatCard icon={GitBranch}   label="Nav Edges"    value={stats?.nav_edges}  color="bg-slate-500" />
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Rooms by type */}
            <div className="card p-5">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4 text-slate-500" />
                <h2 className="font-semibold text-slate-800 dark:text-white text-sm">Rooms by Type</h2>
              </div>
              <div className="space-y-3">
                {stats?.rooms_by_type?.map(r => (
                  <MiniBar key={r.type} label={r.type} value={r.count}
                    max={maxType} color={TYPE_COLORS[r.type]} />
                ))}
                {(!stats?.rooms_by_type?.length) && (
                  <p className="text-sm text-slate-400 text-center py-4">No room data yet</p>
                )}
              </div>
            </div>

            {/* Recent activity */}
            <div className="card p-5">
              <div className="flex items-center gap-2 mb-4">
                <Activity className="w-4 h-4 text-slate-500" />
                <h2 className="font-semibold text-slate-800 dark:text-white text-sm">Recent Activity</h2>
              </div>
              <div className="space-y-2.5">
                {stats?.recent_activity?.map((log, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className={`w-2 h-2 rounded-full shrink-0 ${
                      log.action === 'LOGIN'    ? 'bg-green-400' :
                      log.action === 'CREATE'   ? 'bg-blue-400'  :
                      log.action === 'DELETE'   ? 'bg-red-400'   :
                      log.action === 'NAVIGATE' ? 'bg-purple-400' : 'bg-slate-400'
                    }`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-slate-700 dark:text-slate-300 truncate">
                        <span className="font-medium">{log.user_name || 'System'}</span>{' '}
                        <span className="capitalize">{log.action.toLowerCase()}</span>{' '}
                        {log.entity && <span className="text-slate-400">{log.entity}</span>}
                      </p>
                    </div>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 shrink-0">
                      {new Date(log.created_at).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' })}
                    </p>
                  </div>
                ))}
                {(!stats?.recent_activity?.length) && (
                  <p className="text-sm text-slate-400 text-center py-4">No activity yet</p>
                )}
              </div>
            </div>
          </div>

          {/* Quick links */}
          <div className="card p-5">
            <h2 className="font-semibold text-slate-800 dark:text-white text-sm mb-4">Quick Actions</h2>
            <div className="flex flex-wrap gap-2">
              {[
                { to: '/admin/buildings', label: '+ Add Building',   color: 'btn-primary' },
                { to: '/admin/floors',    label: '+ Add Floor',      color: 'btn-secondary' },
                { to: '/admin/rooms',     label: '+ Add Room',       color: 'btn-secondary' },
                { to: '/admin/nodes',     label: 'Manage Nav Graph', color: 'btn-secondary' },
                { to: '/admin/users',     label: 'Manage Users',     color: 'btn-secondary' },
              ].map(a => (
                <Link key={a.to} to={a.to} className={a.color}>{a.label}</Link>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
