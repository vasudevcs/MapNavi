import { useState, useEffect } from 'react'
import { Plus } from 'lucide-react'
import toast from 'react-hot-toast'
import { getFloors, getBuildings, createFloor, updateFloor, deleteFloor } from '../../services/mapService'
import { AdminTable, Modal, ConfirmDialog, FormField, PageHeader } from '../../components/admin/AdminComponents'

const EMPTY = { building_id:'', floor_number:0, name:'', description:'', width:900, height:700, scale_factor:1.0 }

export default function AdminFloors() {
  const [floors,    setFloors]    = useState([])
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
    Promise.all([getFloors(), getBuildings()])
      .then(([fs, bs]) => { setFloors(fs); setBuildings(bs) })
      .catch(() => toast.error('Failed to load'))
      .finally(() => setLoading(false))
  }
  useEffect(load, [])

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  const openCreate = () => { setForm(EMPTY); setEditing(null); setModal(true) }
  const openEdit   = row  => { setForm({ ...row }); setEditing(row.id); setModal(true) }
  const openDelete = row  => setConfirm(row)

  const submit = async e => {
    e.preventDefault()
    if (!form.building_id) { toast.error('Select a building'); return }
    if (!form.name)         { toast.error('Floor name is required'); return }
    setSaving(true)
    try {
      const payload = {
        ...form,
        building_id:  +form.building_id,
        floor_number: +form.floor_number,
        width:        +form.width,
        height:       +form.height,
        scale_factor: +form.scale_factor,
      }
      if (editing) { await updateFloor(editing, payload); toast.success('Floor updated') }
      else         { await createFloor(payload);           toast.success('Floor created') }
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
      await deleteFloor(confirm.id)
      toast.success('Floor deleted'); setConfirm(null); load()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Delete failed')
    } finally {
      setDeleting(false)
    }
  }

  const cols = [
    { key: 'building_name', label: 'Building', render: v => <span className="font-medium">{v}</span> },
    { key: 'floor_number',  label: 'Floor #', render: v => <span className="badge badge-blue font-mono">F{v}</span> },
    { key: 'name',          label: 'Name' },
    { key: 'room_count',    label: 'Rooms' },
    { key: 'width',         label: 'Canvas', render: (v,r) => `${v}×${r.height}` },
    { key: 'scale_factor',  label: 'Scale' },
  ]

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <PageHeader
        title="Floors"
        subtitle={`${floors.length} floor${floors.length !== 1 ? 's' : ''} across all buildings`}
        action={<button onClick={openCreate} className="btn-primary"><Plus className="w-4 h-4" /> Add Floor</button>}
      />

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : (
        <AdminTable columns={cols} rows={floors} onEdit={openEdit} onDelete={openDelete} emptyMsg="No floors yet." />
      )}

      {modal && (
        <Modal title={editing ? 'Edit Floor' : 'Add Floor'} onClose={() => setModal(false)}>
          <form onSubmit={submit} className="space-y-4">
            <FormField label="Building *">
              <select className="input" value={form.building_id} onChange={set('building_id')}>
                <option value="">Select building…</option>
                {buildings.map(b => <option key={b.id} value={b.id}>{b.name} ({b.code})</option>)}
              </select>
            </FormField>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Floor Number *">
                <input className="input" type="number" min={0} max={50} value={form.floor_number} onChange={set('floor_number')} />
              </FormField>
              <FormField label="Floor Name *">
                <input className="input" placeholder="Ground Floor" value={form.name} onChange={set('name')} />
              </FormField>
            </div>
            <FormField label="Description">
              <textarea className="input resize-none" rows={2} placeholder="What is on this floor?" value={form.description} onChange={set('description')} />
            </FormField>
            <div className="grid grid-cols-3 gap-4">
              <FormField label="Canvas Width (px)">
                <input className="input" type="number" min={400} value={form.width} onChange={set('width')} />
              </FormField>
              <FormField label="Canvas Height (px)">
                <input className="input" type="number" min={300} value={form.height} onChange={set('height')} />
              </FormField>
              <FormField label="Scale Factor">
                <input className="input" type="number" step="0.1" min="0.1" value={form.scale_factor} onChange={set('scale_factor')} />
              </FormField>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setModal(false)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? 'Saving…' : editing ? 'Update Floor' : 'Create Floor'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {confirm && (
        <ConfirmDialog
          message={`Delete floor "${confirm.name}"? All rooms and navigation nodes on this floor will be removed.`}
          onConfirm={doDelete} onCancel={() => setConfirm(null)} loading={deleting}
        />
      )}
    </div>
  )
}
