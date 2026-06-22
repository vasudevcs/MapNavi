import { useState, useEffect } from 'react'
import { Users, ShieldCheck, GraduationCap, Briefcase } from 'lucide-react'
import toast from 'react-hot-toast'
import { getUsers, updateUser, deleteUser } from '../../services/mapService'
import { AdminTable, Modal, ConfirmDialog, FormField, PageHeader } from '../../components/admin/AdminComponents'

const ROLE_BADGES = {
  admin:   <span className="badge badge-blue">Admin</span>,
  staff:   <span className="badge badge-green">Staff</span>,
  student: <span className="badge badge-orange">Student</span>,
}

const EMPTY_FORM = { name:'', email:'', role:'student', is_active:1, password:'' }

export default function AdminUsers() {
  const [users,    setUsers]    = useState([])
  const [loading,  setLoading]  = useState(true)
  const [modal,    setModal]    = useState(false)
  const [confirm,  setConfirm]  = useState(null)
  const [form,     setForm]     = useState(EMPTY_FORM)
  const [editing,  setEditing]  = useState(null)
  const [saving,   setSaving]   = useState(false)
  const [deleting, setDeleting] = useState(false)

  const load = () => {
    setLoading(true)
    getUsers().then(setUsers).catch(() => toast.error('Failed to load users')).finally(() => setLoading(false))
  }
  useEffect(load, [])

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.type === 'checkbox' ? (e.target.checked ? 1 : 0) : e.target.value }))

  const openEdit   = row => { setForm({ name: row.name, email: row.email, role: row.role, is_active: row.is_active, password: '' }); setEditing(row.id); setModal(true) }
  const openDelete = row => setConfirm(row)

  const submit = async e => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = { ...form }
      if (!payload.password) delete payload.password
      await updateUser(editing, payload)
      toast.success('User updated'); setModal(false); load()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  const doDelete = async () => {
    setDeleting(true)
    try {
      await deleteUser(confirm.id)
      toast.success('User deactivated'); setConfirm(null); load()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Delete failed')
    } finally {
      setDeleting(false)
    }
  }

  const roleCounts = users.reduce((acc, u) => { acc[u.role] = (acc[u.role] || 0) + 1; return acc }, {})

  const cols = [
    { key: 'name',       label: 'Name',    render: v => <span className="font-medium">{v}</span> },
    { key: 'email',      label: 'Email',   render: v => <span className="text-slate-500 dark:text-slate-400 text-xs">{v}</span> },
    { key: 'role',       label: 'Role',    render: v => ROLE_BADGES[v] },
    { key: 'is_active',  label: 'Status',  render: v => v ? <span className="badge badge-green">Active</span> : <span className="badge badge-red">Inactive</span> },
    { key: 'created_at', label: 'Joined',  render: v => new Date(v).toLocaleDateString() },
  ]

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <PageHeader title="Users" subtitle={`${users.length} registered users`} />

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { icon: ShieldCheck,   label: 'Admins',   count: roleCounts.admin   || 0, color: 'bg-primary-600' },
          { icon: Briefcase,     label: 'Staff',    count: roleCounts.staff   || 0, color: 'bg-teal-600'    },
          { icon: GraduationCap, label: 'Students', count: roleCounts.student || 0, color: 'bg-orange-500'  },
        ].map(({ icon: Icon, label, count, color }) => (
          <div key={label} className="card p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center shrink-0`}>
              <Icon className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-xl font-bold text-slate-900 dark:text-white">{count}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : (
        <AdminTable columns={cols} rows={users} onEdit={openEdit} onDelete={openDelete} emptyMsg="No users yet." />
      )}

      {modal && (
        <Modal title="Edit User" onClose={() => setModal(false)}>
          <form onSubmit={submit} className="space-y-4">
            <FormField label="Full Name">
              <input className="input" value={form.name} onChange={set('name')} />
            </FormField>
            <FormField label="Email">
              <input className="input" type="email" value={form.email} onChange={set('email')} />
            </FormField>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Role">
                <select className="input" value={form.role} onChange={set('role')}>
                  <option value="student">Student</option>
                  <option value="staff">Staff</option>
                  <option value="admin">Admin</option>
                </select>
              </FormField>
              <FormField label="Status">
                <select className="input" value={form.is_active} onChange={e => setForm(f => ({ ...f, is_active: +e.target.value }))}>
                  <option value={1}>Active</option>
                  <option value={0}>Inactive</option>
                </select>
              </FormField>
            </div>
            <FormField label="New Password (leave blank to keep current)">
              <input className="input" type="password" placeholder="••••••••" value={form.password} onChange={set('password')} />
            </FormField>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setModal(false)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Update User'}</button>
            </div>
          </form>
        </Modal>
      )}

      {confirm && (
        <ConfirmDialog
          message={`Deactivate user "${confirm.name}"? They will no longer be able to log in.`}
          onConfirm={doDelete} onCancel={() => setConfirm(null)} loading={deleting}
        />
      )}
    </div>
  )
}
