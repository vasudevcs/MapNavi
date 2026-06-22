import { useState } from 'react'
import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'
import {
  MapPin, Navigation, Search, LayoutDashboard, Building2,
  Layers, DoorOpen, Users, Network, Menu, X, Sun, Moon,
  LogOut, ChevronDown, GraduationCap
} from 'lucide-react'

const NAV_ITEMS = [
  { to: '/map',      icon: MapPin,      label: 'Campus Map',  roles: ['admin','staff','student'] },
  { to: '/navigate', icon: Navigation,  label: 'Navigate',    roles: ['admin','staff','student'] },
  { to: '/search',   icon: Search,      label: 'Search',      roles: ['admin','staff','student'] },
  { type: 'divider', roles: ['admin'] },
  { to: '/admin',          icon: LayoutDashboard, label: 'Dashboard',   roles: ['admin'], end: true },
  { to: '/admin/buildings',icon: Building2,       label: 'Buildings',   roles: ['admin'] },
  { to: '/admin/floors',   icon: Layers,          label: 'Floors',      roles: ['admin'] },
  { to: '/admin/rooms',    icon: DoorOpen,        label: 'Rooms',       roles: ['admin'] },
  { to: '/admin/nodes',    icon: Network,         label: 'Nav Nodes',   roles: ['admin'] },
  { to: '/admin/users',    icon: Users,           label: 'Users',       roles: ['admin'] },
]

const ROLE_COLORS = {
  admin:   'bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300',
  staff:   'bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300',
  student: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300',
}

export default function AppLayout() {
  const { user, logout } = useAuth()
  const { dark, toggle } = useTheme()
  const navigate         = useNavigate()
  const [open, setOpen]  = useState(false)

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const visibleNav = NAV_ITEMS.filter(i => !i.roles || i.roles.includes(user?.role))

  return (
    <div className="h-screen flex overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-40 flex flex-col w-64
        bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800
        shadow-lg transition-transform duration-300
        ${open ? 'translate-x-0' : '-translate-x-full'}
        lg:static lg:translate-x-0
      `}>
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="w-9 h-9 rounded-xl bg-primary-600 flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="font-bold text-slate-900 dark:text-white text-sm leading-none">IndoorMap</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Campus Navigation</p>
          </div>
          <button onClick={() => setOpen(false)} className="ml-auto lg:hidden p-1 rounded text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-0.5">
          {visibleNav.map((item, i) => {
            if (item.type === 'divider') {
              return <div key={i} className="my-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">Admin</p>
              </div>
            }
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </NavLink>
            )
          })}
        </nav>

        {/* User */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-primary-600 flex items-center justify-center text-white font-semibold text-sm shrink-0">
              {user?.name?.[0]?.toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-800 dark:text-white truncate">{user?.name}</p>
              <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${ROLE_COLORS[user?.role] || 'badge-slate'}`}>
                {user?.role}
              </span>
            </div>
            <button onClick={handleLogout} className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors" title="Logout">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Overlay */}
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Topbar */}
        <header className="h-14 flex items-center gap-4 px-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <button onClick={() => setOpen(true)} className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex-1" />
          <button onClick={toggle} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors">
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
