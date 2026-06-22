import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Navigation, ArrowRight, Clock, Ruler, RotateCcw, Bookmark, ChevronDown, ChevronRight, Zap, Route } from 'lucide-react'
import FloorMap from '../components/map/FloorMap'
import { getBuildings, getFloors, getFloorRooms, getRooms, findPath, saveRoute } from '../services/mapService'
import toast from 'react-hot-toast'

const ALGO_OPTIONS = [
  { value: 'dijkstra', label: 'Dijkstra', desc: 'Guaranteed shortest path' },
  { value: 'astar',    label: 'A* Search', desc: 'Faster with heuristic' },
]

function RoomPicker({ label, rooms, value, onChange, placeholder }) {
  const [q, setQ] = useState('')
  const filtered  = rooms.filter(r =>
    !q || r.name.toLowerCase().includes(q.toLowerCase()) ||
    r.room_number.toLowerCase().includes(q.toLowerCase()) ||
    (r.department || '').toLowerCase().includes(q.toLowerCase())
  )
  return (
    <div className="space-y-1.5">
      <label className="label">{label}</label>
      <input className="input text-sm" placeholder="Type to filter rooms…"
        value={q} onChange={e => setQ(e.target.value)} />
      <select className="input text-sm" size={4}
        value={value || ''}
        onChange={e => onChange(rooms.find(r => r.id === +e.target.value))}>
        <option value="">{placeholder}</option>
        {filtered.map(r => (
          <option key={r.id} value={r.id}>
            {r.room_number} – {r.name}{r.department ? ` (${r.department})` : ''}
          </option>
        ))}
      </select>
      {value && (
        <div className="rounded-lg bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 px-3 py-2 text-sm">
          <p className="font-medium text-primary-800 dark:text-primary-200">{value.name}</p>
          <p className="text-primary-600 dark:text-primary-400 text-xs">{value.room_number} · Floor {value.floor_number}</p>
        </div>
      )}
    </div>
  )
}

function StepItem({ step, isLast }) {
  const icons = {
    start:        '🟢',
    arrive:       '🔴',
    floor_change: step?.via === 'elevator' ? '🛗' : '🚶',
    waypoint:     '📍',
  }
  return (
    <div className="flex gap-3">
      <div className="flex flex-col items-center">
        <span className="text-lg leading-none">{icons[step.action] || '•'}</span>
        {!isLast && <div className="w-px flex-1 bg-slate-200 dark:bg-slate-700 my-1 min-h-[16px]" />}
      </div>
      <div className="pb-3 min-w-0">
        <p className="text-sm font-medium text-slate-800 dark:text-slate-200 leading-snug">{step.label}</p>
        {step.floor !== undefined && (
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">Floor {step.floor}</p>
        )}
      </div>
    </div>
  )
}

export default function NavigatePage() {
  const [searchParams] = useSearchParams()
  const [buildings, setBuildings] = useState([])
  const [selBld,    setSelBld]    = useState(null)
  const [floors,    setFloors]    = useState([])
  const [selFloor,  setSelFloor]  = useState(null)
  const [rooms,     setRooms]     = useState([])
  const [mapRooms,  setMapRooms]  = useState([])
  const [fromRoom,  setFromRoom]  = useState(null)
  const [toRoom,    setToRoom]    = useState(null)
  const [algorithm, setAlgorithm] = useState('dijkstra')
  const [result,    setResult]    = useState(null)
  const [loading,   setLoading]   = useState(false)
  const [stepsOpen, setStepsOpen] = useState(true)

  useEffect(() => {
    getBuildings().then(bs => {
      setBuildings(bs)
      if (bs.length) setSelBld(bs[0])
    })
  }, [])

  useEffect(() => {
    if (!selBld) return
    getFloors({ building_id: selBld.id }).then(fs => {
      setFloors(fs)
      if (fs.length) setSelFloor(fs[0])
    })
    getRooms({ building_id: selBld.id }).then(rs => {
      setRooms(rs)
      // Pre-fill destination from URL param
      const toId = searchParams.get('to')
      if (toId) setToRoom(rs.find(r => r.id === +toId) || null)
    })
  }, [selBld, searchParams])

  useEffect(() => {
    if (!selFloor) return
    getFloorRooms(selFloor.id).then(setMapRooms)
  }, [selFloor])

  const handleFind = async () => {
    if (!fromRoom || !toRoom)  { toast.error('Select both source and destination');  return }
    if (!selBld)               { toast.error('Select a building');                   return }
    if (fromRoom.id === toRoom.id) { toast.error('Source and destination are the same'); return }
    setLoading(true)
    setResult(null)
    try {
      const data = await findPath({ from_room_id: fromRoom.id, to_room_id: toRoom.id, building_id: selBld.id, algorithm })
      setResult(data)
      toast.success(`Route found via ${data.algorithm}!`)
      // Switch to the floor of the source
      if (floors.length) {
        const srcFloor = floors.find(f => f.floor_number === (data.node_details[0]?.floor_number ?? 0))
        if (srcFloor) setSelFloor(srcFloor)
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not find path')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    if (!result) return
    try {
      await saveRoute({ from_room_id: fromRoom.id, to_room_id: toRoom.id, name: `${fromRoom.name} → ${toRoom.name}`, path_data: result })
      toast.success('Route saved!')
    } catch { toast.error('Could not save route') }
  }

  const handleReset = () => {
    setFromRoom(null); setToRoom(null); setResult(null)
  }

  // Build path data filtered to current floor
  const currentFloorNum = selFloor?.floor_number ?? 0
  const floorPathNodes  = result?.floor_segments?.[currentFloorNum] || []

  return (
    <div className="flex h-full overflow-hidden">
      {/* Sidebar */}
      <aside className="w-80 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Navigation className="w-5 h-5 text-primary-600" />
            <h1 className="font-bold text-slate-900 dark:text-white">Indoor Navigation</h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Find the shortest path between two locations</p>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Building */}
          <div>
            <label className="label">Building</label>
            <select className="input text-sm"
              value={selBld?.id || ''}
              onChange={e => { setSelBld(buildings.find(b => b.id === +e.target.value)); setResult(null) }}>
              {buildings.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>

          {/* Algorithm */}
          <div>
            <label className="label">Algorithm</label>
            <div className="grid grid-cols-2 gap-2">
              {ALGO_OPTIONS.map(opt => (
                <button key={opt.value}
                  onClick={() => setAlgorithm(opt.value)}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    algorithm === opt.value
                      ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/30 dark:border-primary-600'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}>
                  <p className={`text-xs font-semibold ${algorithm === opt.value ? 'text-primary-700 dark:text-primary-300' : 'text-slate-700 dark:text-slate-300'}`}>{opt.label}</p>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Room pickers */}
          <RoomPicker label="From" rooms={rooms} value={fromRoom} onChange={setFromRoom} placeholder="Select source room…" />
          <RoomPicker label="To"   rooms={rooms} value={toRoom}   onChange={setToRoom}   placeholder="Select destination…" />

          {/* Actions */}
          <div className="flex gap-2">
            <button onClick={handleFind} disabled={loading || !fromRoom || !toRoom}
              className="btn-primary flex-1 justify-center">
              {loading ? <><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Finding…</> : <><Route className="w-4 h-4" /> Find Path</>}
            </button>
            <button onClick={handleReset} className="btn-secondary px-3" title="Reset">
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {/* Results */}
          {result && (
            <div className="space-y-3">
              {/* Stats */}
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 p-3 text-center">
                  <Ruler className="w-4 h-4 text-blue-600 dark:text-blue-400 mx-auto mb-1" />
                  <p className="text-lg font-bold text-blue-700 dark:text-blue-300">{result.distance_m}m</p>
                  <p className="text-[10px] text-blue-500 dark:text-blue-400">Distance</p>
                </div>
                <div className="rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 p-3 text-center">
                  <Clock className="w-4 h-4 text-green-600 dark:text-green-400 mx-auto mb-1" />
                  <p className="text-lg font-bold text-green-700 dark:text-green-300">{result.time_minutes}min</p>
                  <p className="text-[10px] text-green-500 dark:text-green-400">Walk time</p>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Zap className="w-3.5 h-3.5" />
                <span>Algorithm: <span className="font-medium text-slate-700 dark:text-slate-300 capitalize">{result.algorithm}</span></span>
                <button onClick={handleSave} className="ml-auto flex items-center gap-1 text-primary-600 dark:text-primary-400 hover:underline">
                  <Bookmark className="w-3 h-3" /> Save
                </button>
              </div>

              {/* Steps */}
              <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
                <button
                  onClick={() => setStepsOpen(o => !o)}
                  className="w-full flex items-center gap-2 px-3 py-2.5 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors">
                  <ChevronDown className={`w-4 h-4 transition-transform ${stepsOpen ? '' : '-rotate-90'}`} />
                  Step-by-step directions ({result.steps?.length || 0})
                </button>
                {stepsOpen && (
                  <div className="p-3 space-y-0 max-h-72 overflow-y-auto">
                    {result.steps?.map((step, i) => (
                      <StepItem key={i} step={step} isLast={i === result.steps.length - 1} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Map area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Floor selector bar */}
        <div className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 font-medium">Floor:</span>
          {floors.map(f => (
            <button key={f.id}
              onClick={() => setSelFloor(f)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                selFloor?.id === f.id
                  ? 'bg-primary-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}>
              {f.name}
            </button>
          ))}
          {result && floorPathNodes.length === 0 && (
            <span className="ml-auto text-xs text-slate-400 dark:text-slate-500">No path segment on this floor</span>
          )}
        </div>

        <div className="flex-1 p-4 min-w-0">
          {selFloor ? (
            <FloorMap
              rooms={mapRooms}
              pathData={result ? { node_details: floorPathNodes.map(n => ({ ...n, x_coord: n.x, y_coord: n.y })) } : null}
              sourceRoomId={fromRoom?.id}
              destRoomId={toRoom?.id}
              width={selFloor.width  || 900}
              height={selFloor.height || 700}
              onRoomClick={room => {
                if (!fromRoom) setFromRoom(room)
                else if (!toRoom && room.id !== fromRoom.id) setToRoom(room)
              }}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-slate-400">
              <div className="text-center">
                <Navigation className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p className="text-sm">Select a building to begin</p>
              </div>
            </div>
          )}
        </div>
        {!fromRoom && !toRoom && selFloor && (
          <p className="text-center text-xs text-slate-400 dark:text-slate-500 pb-3">
            💡 Click rooms on the map to set source / destination, or use the panels on the left
          </p>
        )}
      </div>
    </div>
  )
}
