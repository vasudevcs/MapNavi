import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { GraduationCap, Eye, EyeOff, LogIn } from 'lucide-react'
import toast from 'react-hot-toast'

export default function LoginPage() {
  const [form, setForm]     = useState({ email: '', password: '' })
  const [show, setShow]     = useState(false)
  const [loading, setLoading] = useState(false)
  const { login }   = useAuth()
  const navigate    = useNavigate()

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  const submit = async e => {
    e.preventDefault()
    if (!form.email || !form.password) { toast.error('Fill in all fields'); return }
    setLoading(true)
    try {
      const user = await login(form.email, form.password)
      toast.success(`Welcome back, ${user.name}!`)
      navigate(user.role === 'admin' ? '/admin' : '/map')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  const demoLogin = async (email, password) => {
    setForm({ email, password })
    setLoading(true)
    try {
      const user = await login(email, password)
      toast.success(`Logged in as ${user.role}`)
      navigate(user.role === 'admin' ? '/admin' : '/map')
    } catch {
      toast.error('Demo login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      {/* Left panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-primary-900 via-primary-800 to-primary-700 flex-col justify-between p-12">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
            <GraduationCap className="w-6 h-6 text-white" />
          </div>
          <span className="text-white font-bold text-xl">IndoorMap</span>
        </div>
        <div>
          <h1 className="text-4xl font-bold text-white leading-tight mb-4">
            Navigate your campus<br />with confidence.
          </h1>
          <p className="text-primary-200 text-lg leading-relaxed">
            Find classrooms, labs, offices and facilities in seconds. 
            Get the shortest walking route between any two points on campus.
          </p>
          <div className="mt-8 grid grid-cols-3 gap-4">
            {[['Buildings','3+'],['Rooms','50+'],['Floors','10+']].map(([label,val]) => (
              <div key={label} className="bg-white/10 rounded-xl p-4 text-center">
                <p className="text-2xl font-bold text-white">{val}</p>
                <p className="text-primary-300 text-sm mt-1">{label}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="text-primary-300 text-sm">© 2024 IndoorMap · University Campus System</p>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="lg:hidden inline-flex items-center gap-2 mb-4">
              <GraduationCap className="w-8 h-8 text-primary-600" />
              <span className="font-bold text-xl text-slate-800 dark:text-white">IndoorMap</span>
            </div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Sign in</h2>
            <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">Access your campus navigation dashboard</p>
          </div>

          <form onSubmit={submit} className="card p-6 space-y-4">
            <div>
              <label className="label">Email address</label>
              <input className="input" type="email" placeholder="you@university.edu"
                value={form.email} onChange={set('email')} autoComplete="email" />
            </div>
            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input className="input pr-10" type={show ? 'text' : 'password'} placeholder="••••••••"
                  value={form.password} onChange={set('password')} autoComplete="current-password" />
                <button type="button" onClick={() => setShow(s => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                  {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-2.5">
              {loading ? 'Signing in…' : <><LogIn className="w-4 h-4" /> Sign in</>}
            </button>
          </form>

          {/* Demo accounts */}
          <div className="mt-4 card p-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">Quick demo access</p>
            <div className="space-y-2">
              {[
                { role:'Admin',   email:'admin@indoormap.edu',  pwd:'Admin@123',   color:'bg-primary-600' },
                { role:'Staff',   email:'priya@indoormap.edu',  pwd:'Staff@123',   color:'bg-teal-600' },
                { role:'Student', email:'arjun@indoormap.edu',  pwd:'Student@123', color:'bg-orange-500' },
              ].map(d => (
                <button key={d.role} onClick={() => demoLogin(d.email, d.pwd)} disabled={loading}
                  className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left">
                  <span className={`w-7 h-7 rounded-full ${d.color} flex items-center justify-center text-white text-xs font-bold shrink-0`}>
                    {d.role[0]}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{d.role}</p>
                    <p className="text-xs text-slate-400 truncate">{d.email}</p>
                  </div>
                  <span className="ml-auto font-mono text-xs text-slate-400">{d.pwd}</span>
                </button>
              ))}
            </div>
          </div>

          <p className="text-center text-sm text-slate-500 mt-4">
            No account?{' '}
            <Link to="/register" className="text-primary-600 hover:underline font-medium">Register here</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
