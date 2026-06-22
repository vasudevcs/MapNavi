import { useState, useEffect } from 'react'
import { Plus, Building2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { getBuildings, createBuilding, updateBuilding, deleteBuilding } from '../../services/mapService'
import { AdminTable, Modal, ConfirmDialog, FormField, PageHeader } from '../../components/admin/AdminComponents'

const EMPTY = { name:'', code:'', description:'', address:'', total_floors:1, latitude:'', longitude:'' }

export default function AdminBuildings() {
  const [buildings, setBuildings] = useState([])
  const [loading,   setLoading]   = useState(true)
  const [modal,     setModal]     = useState(false)
  const [confirm,   setConfirm]   = useState(null)
  const [form,      setForm]      = useState(EMPTY)
  const [editing,   setEditing]   = useState(null)
  const [saving,    setSaving]    = useState(false)
  const [deleting,  setDeleting]  = useState(false)

  const load = () => {
    setLoading(true)
    getBuildings().then(setBuildings).catch(() => toast.error('Failed to load buildings')).finally(() => setLoading(false))
  }
  useEffect(load, [])

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  const openCreate = () => { setForm(EMPTY); setEditing(null); setModal(true) }
  const openEdit   = row => { setForm({ ...row, latitude: row.latitude ?? '', longitude: row.longitude ?? '' }); setEditing(row.id); setModal(true) }
  const openDelete = row => setConfirm(row)

  const submit = async e => {
    e.preventDefault()
    if (!form.name || !form.code) { toast.error('Name and code are required'); return }
    setSaving(true)
    try {
      const payload = { ...form, total_floors: +form.total_floors, latitude: form.latitude || null, longitude: form.longitude || null }
      if (editing) { await updateBuilding(editing, payload); toast.success('Building updated') }
      else         { await createBuilding(payload);          toast.success('Building created') }
      setModal(false); load()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  const doDelete = async () => {
    setDeleting(true)
    try {
      await deleteBuilding(confirm.id)
      toast.success('Building deleted'); setConfirm(null); load()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Delete failed')
    } finally {
      setDeleting(false)
    }
  }

  const cols = [
    { key: 'code',         label: 'Code',    render: v => <span className="font-mono badge badge-blue">{v}</span> },
    { key: 'name',         label: 'Name',    render: (v,r) => <span className="font-medium">{v}</span> },
    { key: 'total_floors', label: 'Floors' },
    { key: 'room_count',   label: 'Rooms' },
    { key: 'address',      label: 'Address', render: v => <span className="text-slate-500 dark:text-slate-400">{v || '—'}</span> },
  ]

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <PageHeader
        title="Buildings"
        subtitle={`${buildings.length} building${buildings.length !== 1 ? 's' : ''} on campus`}
        action={<button onClick={openCreate} className="btn-primary"><Plus className="w-4 h-4" /> Add Building</button>}
      />

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : (
        <AdminTable columns={cols} rows={buildings} onEdit={openEdit} onDelete={openDelete} emptyMsg="No buildings yet. Add your first building." />
      )}

      {modal && (
        <Modal title={editing ? 'Edit Building' : 'Add Building'} onClose={() => setModal(false)}>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Building Name *">
                <input className="input" placeholder="Main Academic Block" value={form.name} onChange={set('name')} />
              </FormField>
              <FormField label="Code * (unique)">
                <input className="input" placeholder="MAB" value={form.code} onChange={set('code')} />
              </FormField>
            </div>
            <FormField label="Address">
              <input className="input" placeholder="Campus, Main Road" value={form.address} onChange={set('address')} />
            </FormField>
            <FormField label="Description">
              <textarea className="input resize-none" rows={2} placeholder="Brief description…" value={form.description} onChange={set('description')} />
            </FormField>
            <div className="grid grid-cols-3 gap-4">
              <FormField label="Total Floors">
                <input className="input" type="number" min={1} max={50} value={form.total_floors} onChange={set('total_floors')} />
              </FormField>
              <FormField label="Latitude (opt)">
                <input className="input" type="number" step="any" placeholder="11.8745" value={form.latitude} onChange={set('latitude')} />
              </FormField>
              <FormField label="Longitude (opt)">
                <input className="input" type="number" step="any" placeholder="75.3704" value={form.longitude} onChange={set('longitude')} />
              </FormField>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setModal(false)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? 'Saving…' : editing ? 'Update Building' : 'Create Building'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {confirm && (
        <ConfirmDialog
          message={`Delete building "${confirm.name}"? All floors, rooms and navigation data will be removed.`}
          onConfirm={doDelete} onCancel={() => setConfirm(null)} loading={deleting}
        />
      )}
    </div>
  )
}
