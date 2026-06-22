import { useState, useEffect } from 'react'
import { Plus, Filter } from 'lucide-react'
import toast from 'react-hot-toast'
import { getRooms, getBuildings, getFloors, createRoom, updateRoom, deleteRoom } from '../../services/mapService'
import { AdminTable, Modal, ConfirmDialog, FormField, PageHeader } from '../../components/admin/AdminComponents'

const ROOM_TYPES = ['classroom','lab','office','library','washroom','seminar_hall','department','staff_room','cafeteria','staircase','elevator','junction','other']
const EMPTY = { floor_id:'', building_id:'', room_number:'', name:'', type:'classroom', description:'', capacity:'', department:'', x_coord:100, y_coord:100, width:80, height:60 }

const TYPE_BADGE = {
  classroom:'badge-blue', lab:'badge-green', office:'badge-orange',
  library:'badge-blue', seminar_hall:'badge-orange', department:'badge-orange',
  default:'badge-slate',
}

export default function AdminRooms() {
  const [rooms,     setRooms]     = useState([])
  const [buildings, setBuildings] = useState([])
  const [floors,    setFloors]    = useState([])
  const [loading,   setLoading]   = useState(true)
  const [modal,     setModal]     = useState(false)
  const [confirm,   setConfirm]   = useState(null)
  const [form,      setForm]      = useState(EMPTY)
  const [editing,   setEditing]   = useState(null)
  const [saving,    setSaving]    = useState(false)
  const [deleting,  setDeleting]  = useState(false)
  const [filterBld, setFilterBld] = useState('')
  const [filterType,setFilterType]= useState('')

  const load = () => {
    setLoading(true)
    const params = {}
    if (filterBld)  params.building_id = filterBld
    if (filterType) params.type        = filterType
    Promise.all([getRooms(params), getBuildings(), getFloors()])
      .then(([rs, bs, fs]) => { setRooms(rs); setBuildings(bs); setFloors(fs) })
      .catch(() => toast.error('Failed to load'))
      .finally(() => setLoading(false))
  }
  useEffect(load, [filterBld, filterType])

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))
  const floorsByBuilding = floors.filter(f => !form.building_id || f.building_id === +form.building_id)

  const openCreate = () => { setForm(EMPTY); setEditing(null); setModal(true) }
  const openEdit   = row  => { setForm({ ...row, capacity: row.capacity ?? '' }); setEditing(row.id); setModal(true) }
  const openDelete = row  => setConfirm(row)

  const submit = async e => {
    e.preventDefault()
    if (!form.floor_id || !form.building_id || !form.room_number || !form.name) {
      toast.error('Floor, room number and name are required'); return
    }
    setSaving(true)
    try {
      const payload = {
        ...form,
        floor_id: +form.floor_id, building_id: +form.building_id,
        capacity: form.capacity ? +form.capacity : null,
        x_coord: +form.x_coord, y_coord: +form.y_coord,
        width: +form.width,     height: +form.height,
      }
      if (editing) { await updateRoom(editing, payload); toast.success('Room updated') }
      else         { await createRoom(payload);           toast.success('Room created') }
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
      await deleteRoom(confirm.id)
      toast.success('Room deleted'); setConfirm(null); load()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Delete failed')
    } finally {
      setDeleting(false)
    }
  }

  const cols = [
    { key: 'room_number',   label: '#',         render: v => <span className="font-mono text-xs badge badge-slate">{v}</span> },
    { key: 'name',          label: 'Name',      render: v => <span className="font-medium">{v}</span> },
    { key: 'type',          label: 'Type',      render: v => <span className={TYPE_BADGE[v] || TYPE_BADGE.default}>{v.replace(/_/g,' ')}</span> },
    { key: 'floor_name',    label: 'Floor' },
    { key: 'building_name', label: 'Building' },
    { key: 'department',    label: 'Dept',      render: v => v || '—' },
    { key: 'capacity',      label: 'Cap.',      render: v => v || '—' },
  ]

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <PageHeader
        title="Rooms"
        subtitle={`${rooms.length} room${rooms.length !== 1 ? 's' : ''}`}
        action={<button onClick={openCreate} className="btn-primary"><Plus className="w-4 h-4" /> Add Room</button>}
      />

      {/* Filters */}
      <div className="flex gap-3 mb-4 flex-wrap">
        <select className="input max-w-[180px] py-1.5 text-sm" value={filterBld} onChange={e => setFilterBld(e.target.value)}>
          <option value="">All buildings</option>
          {buildings.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <select className="input max-w-[160px] py-1.5 text-sm" value={filterType} onChange={e => setFilterType(e.target.value)}>
          <option value="">All types</option>
          {ROOM_TYPES.map(t => <option key={t} value={t}>{t.replace(/_/g,' ')}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : (
        <AdminTable columns={cols} rows={rooms} onEdit={openEdit} onDelete={openDelete} emptyMsg="No rooms found." />
      )}

      {modal && (
        <Modal title={editing ? 'Edit Room' : 'Add Room'} onClose={() => setModal(false)} size="lg">
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Building *">
                <select className="input" value={form.building_id}
                  onChange={e => setForm(f => ({ ...f, building_id: e.target.value, floor_id: '' }))}>
                  <option value="">Select building…</option>
                  {buildings.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </FormField>
              <FormField label="Floor *">
                <select className="input" value={form.floor_id} onChange={set('floor_id')}>
                  <option value="">Select floor…</option>
                  {floorsByBuilding.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </FormField>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Room Number *">
                <input className="input" placeholder="G-101" value={form.room_number} onChange={set('room_number')} />
              </FormField>
              <FormField label="Room Name *">
                <input className="input" placeholder="Computer Lab 1" value={form.name} onChange={set('name')} />
              </FormField>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Type">
                <select className="input" value={form.type} onChange={set('type')}>
                  {ROOM_TYPES.map(t => <option key={t} value={t}>{t.replace(/_/g,' ')}</option>)}
                </select>
              </FormField>
              <FormField label="Department">
                <input className="input" placeholder="Computer Science" value={form.department} onChange={set('department')} />
              </FormField>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Capacity">
                <input className="input" type="number" min={0} placeholder="60" value={form.capacity} onChange={set('capacity')} />
              </FormField>
              <div />
            </div>
            <FormField label="Description">
              <textarea className="input resize-none" rows={2} value={form.description} onChange={set('description')} />
            </FormField>

            {/* SVG position */}
            <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-4">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">Map Position (px)</p>
              <div className="grid grid-cols-4 gap-3">
                {[['x_coord','X'],['y_coord','Y'],['width','W'],['height','H']].map(([k,l]) => (
                  <FormField key={k} label={l}>
                    <input className="input" type="number" min={0} value={form[k]} onChange={set(k)} />
                  </FormField>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setModal(false)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? 'Saving…' : editing ? 'Update Room' : 'Create Room'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {confirm && (
        <ConfirmDialog
          message={`Delete room "${confirm.name}" (${confirm.room_number})?`}
          onConfirm={doDelete} onCancel={() => setConfirm(null)} loading={deleting}
        />
      )}
    </div>
  )
}
