import { useState, useEffect } from 'react'
import { Network, Plus, Info } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../services/api'
import { getBuildings, getFloors, getFloorGraph } from '../../services/mapService'
import { AdminTable, Modal, FormField, PageHeader } from '../../components/admin/AdminComponents'

const NODE_TYPES = ['room','junction','staircase','elevator','entrance','exit']
const EDGE_TYPES = ['corridor','staircase','elevator','entrance']

const EMPTY_NODE = { floor_id:'', building_id:'', node_type:'junction', label:'', x_coord:100, y_coord:100, floor_number:0 }
const EMPTY_EDGE = { from_node:'', to_node:'', weight:1, edge_type:'corridor', bidirectional:1 }

export default function AdminNavNodes() {
  const [buildings, setBuildings] = useState([])
  const [floors,    setFloors]    = useState([])
  const [selBld,    setSelBld]    = useState('')
  const [selFloor,  setSelFloor]  = useState('')
  const [graph,     setGraph]     = useState({ nodes:[], edges:[] })
  const [loading,   setLoading]   = useState(false)
  const [nodeModal, setNodeModal] = useState(false)
  const [edgeModal, setEdgeModal] = useState(false)
  const [nodeForm,  setNodeForm]  = useState(EMPTY_NODE)
  const [edgeForm,  setEdgeForm]  = useState(EMPTY_EDGE)
  const [saving,    setSaving]    = useState(false)

  useEffect(() => {
    Promise.all([getBuildings(), getFloors()])
      .then(([bs, fs]) => { setBuildings(bs); setFloors(fs) })
  }, [])

  useEffect(() => {
    if (!selFloor) { setGraph({ nodes:[], edges:[] }); return }
    setLoading(true)
    getFloorGraph(selFloor)
      .then(setGraph)
      .catch(() => toast.error('Failed to load graph'))
      .finally(() => setLoading(false))
  }, [selFloor])

  const floorsByBld = floors.filter(f => !selBld || f.building_id === +selBld)
  const setN = k => e => setNodeForm(f => ({ ...f, [k]: e.target.value }))
  const setE = k => e => setEdgeForm(f => ({ ...f, [k]: e.target.value }))

  const submitNode = async e => {
    e.preventDefault()
    if (!nodeForm.floor_id || !nodeForm.building_id) { toast.error('Floor and building required'); return }
    setSaving(true)
    try {
      await api.post('/path/nodes', {
        ...nodeForm,
        floor_id: +nodeForm.floor_id, building_id: +nodeForm.building_id,
        x_coord: +nodeForm.x_coord, y_coord: +nodeForm.y_coord,
        floor_number: +nodeForm.floor_number,
      })
      toast.success('Node created')
      setNodeModal(false)
      if (selFloor) getFloorGraph(selFloor).then(setGraph)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed')
    } finally {
      setSaving(false)
    }
  }

  const submitEdge = async e => {
    e.preventDefault()
    if (!edgeForm.from_node || !edgeForm.to_node) { toast.error('Both nodes required'); return }
    setSaving(true)
    try {
      await api.post('/path/edges', {
        ...edgeForm,
        from_node: +edgeForm.from_node, to_node: +edgeForm.to_node,
        weight: +edgeForm.weight, bidirectional: +edgeForm.bidirectional,
      })
      toast.success('Edge created')
      setEdgeModal(false)
      if (selFloor) getFloorGraph(selFloor).then(setGraph)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed')
    } finally {
      setSaving(false)
    }
  }

  const nodeCols = [
    { key: 'id',          label: 'ID',     render: v => <span className="font-mono text-xs text-slate-400">#{v}</span> },
    { key: 'node_type',   label: 'Type',   render: v => <span className="badge badge-blue capitalize">{v}</span> },
    { key: 'label',       label: 'Label' },
    { key: 'room_name',   label: 'Room',   render: v => v || '—' },
    { key: 'x_coord',     label: 'X',      render: v => Math.round(v) },
    { key: 'y_coord',     label: 'Y',      render: v => Math.round(v) },
    { key: 'floor_number',label: 'Floor' },
  ]

  const edgeCols = [
    { key: 'id',           label: 'ID',       render: v => <span className="font-mono text-xs text-slate-400">#{v}</span> },
    { key: 'from_node',    label: 'From Node', render: v => <span className="font-mono badge badge-slate">#{v}</span> },
    { key: 'to_node',      label: 'To Node',   render: v => <span className="font-mono badge badge-slate">#{v}</span> },
    { key: 'weight',       label: 'Weight',    render: v => v?.toFixed(1) },
    { key: 'edge_type',    label: 'Type',      render: v => <span className="capitalize text-xs text-slate-500">{v}</span> },
    { key: 'bidirectional',label: '↔',        render: v => v ? '✓' : '×' },
  ]

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Navigation Graph"
        subtitle="Manage navigation nodes and edges for pathfinding"
        action={
          <div className="flex gap-2">
            <button onClick={() => setNodeModal(true)} className="btn-secondary"><Plus className="w-4 h-4" /> Node</button>
            <button onClick={() => setEdgeModal(true)} className="btn-primary"><Plus className="w-4 h-4" /> Edge</button>
          </div>
        }
      />

      {/* Info banner */}
      <div className="flex items-start gap-3 p-4 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
        <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
        <p className="text-sm text-blue-700 dark:text-blue-300">
          The navigation graph is seeded automatically for the Main Academic Block (MAB). Nodes represent
          rooms and junctions; edges are weighted walking paths. Use this page to add nodes and edges for
          additional floors and buildings.
        </p>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <select className="input max-w-[200px] py-1.5 text-sm" value={selBld}
          onChange={e => { setSelBld(e.target.value); setSelFloor('') }}>
          <option value="">All buildings</option>
          {buildings.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <select className="input max-w-[180px] py-1.5 text-sm" value={selFloor}
          onChange={e => setSelFloor(e.target.value)}>
          <option value="">Select floor to inspect…</option>
          {floorsByBld.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
        {graph.nodes.length > 0 && (
          <span className="ml-auto self-center text-xs text-slate-400">
            {graph.nodes.length} nodes · {graph.edges.length} edges
          </span>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : selFloor ? (
        <div className="space-y-6">
          <div>
            <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">Nodes</h3>
            <AdminTable columns={nodeCols} rows={graph.nodes} emptyMsg="No nodes on this floor." />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">Edges</h3>
            <AdminTable columns={edgeCols} rows={graph.edges} emptyMsg="No edges defined." />
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-center py-20 text-slate-400">
          <div className="text-center">
            <Network className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-sm">Select a building and floor to inspect its navigation graph</p>
          </div>
        </div>
      )}

      {/* Node modal */}
      {nodeModal && (
        <Modal title="Add Navigation Node" onClose={() => setNodeModal(false)}>
          <form onSubmit={submitNode} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Building *">
                <select className="input" value={nodeForm.building_id}
                  onChange={e => setNodeForm(f => ({ ...f, building_id: e.target.value, floor_id: '' }))}>
                  <option value="">Select…</option>
                  {buildings.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </FormField>
              <FormField label="Floor *">
                <select className="input" value={nodeForm.floor_id} onChange={setN('floor_id')}>
                  <option value="">Select…</option>
                  {floors.filter(f => !nodeForm.building_id || f.building_id === +nodeForm.building_id)
                    .map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </FormField>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Node Type">
                <select className="input" value={nodeForm.node_type} onChange={setN('node_type')}>
                  {NODE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </FormField>
              <FormField label="Floor Number">
                <input className="input" type="number" min={0} value={nodeForm.floor_number} onChange={setN('floor_number')} />
              </FormField>
            </div>
            <FormField label="Label">
              <input className="input" placeholder="J-GF-1" value={nodeForm.label} onChange={setN('label')} />
            </FormField>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="X (px)"><input className="input" type="number" value={nodeForm.x_coord} onChange={setN('x_coord')} /></FormField>
              <FormField label="Y (px)"><input className="input" type="number" value={nodeForm.y_coord} onChange={setN('y_coord')} /></FormField>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setNodeModal(false)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Create Node'}</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Edge modal */}
      {edgeModal && (
        <Modal title="Add Navigation Edge" onClose={() => setEdgeModal(false)}>
          <form onSubmit={submitEdge} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField label="From Node ID *">
                <input className="input" type="number" placeholder="Node ID" value={edgeForm.from_node} onChange={setE('from_node')} />
              </FormField>
              <FormField label="To Node ID *">
                <input className="input" type="number" placeholder="Node ID" value={edgeForm.to_node} onChange={setE('to_node')} />
              </FormField>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <FormField label="Weight (distance)">
                <input className="input" type="number" step="0.1" min="0" value={edgeForm.weight} onChange={setE('weight')} />
              </FormField>
              <FormField label="Edge Type">
                <select className="input" value={edgeForm.edge_type} onChange={setE('edge_type')}>
                  {EDGE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </FormField>
              <FormField label="Bidirectional">
                <select className="input" value={edgeForm.bidirectional} onChange={setE('bidirectional')}>
                  <option value={1}>Yes</option>
                  <option value={0}>No (one-way)</option>
                </select>
              </FormField>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setEdgeModal(false)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Create Edge'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
