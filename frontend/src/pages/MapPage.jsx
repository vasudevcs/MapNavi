import { useState, useEffect } from 'react'
import { Building2, Layers, DoorOpen, Info } from 'lucide-react'
import FloorMap from '../components/map/FloorMap'
import { getBuildings, getFloors, getFloorRooms } from '../services/mapService'
import toast from 'react-hot-toast'

export default function MapPage() {
  const [buildings, setBuildings] = useState([])
  const [floors,    setFloors]    = useState([])
  const [rooms,     setRooms]     = useState([])
  const [selBld,    setSelBld]    = useState(null)
  const [selFloor,  setSelFloor]  = useState(null)
  const [selRoom,   setSelRoom]   = useState(null)
  const [loading,   setLoading]   = useState(false)

  useEffect(() => {
    getBuildings().then(bs => {
      setBuildings(bs)
      if (bs.length) setSelBld(bs[0])
    }).catch(() => toast.error('Could not load buildings'))
  }, [])

  useEffect(() => {
    if (!selBld) return
    getFloors({ building_id: selBld.id }).then(fs => {
      setFloors(fs)
      if (fs.length) setSelFloor(fs[0])
    })
  }, [selBld])

  useEffect(() => {
    if (!selFloor) return
    setLoading(true)
    getFloorRooms(selFloor.id)
      .then(setRooms)
      .catch(() => toast.error('Could not load rooms'))
      .finally(() => setLoading(false))
  }, [selFloor])

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-5 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex-wrap">
        <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
        <select className="input max-w-[180px] py-1.5"
          value={selBld?.id || ''}
          onChange={e => setSelBld(buildings.find(b => b.id === +e.target.value))}>
          <option value="">Select building…</option>
          {buildings.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>

        <Layers className="w-4 h-4 text-slate-400 shrink-0" />
        <select className="input max-w-[160px] py-1.5"
          value={selFloor?.id || ''}
          onChange={e => setSelFloor(floors.find(f => f.id === +e.target.value))}>
          <option value="">Select floor…</option>
          {floors.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>

        {selFloor && (
          <span className="ml-auto text-xs text-slate-400 dark:text-slate-500">
            {rooms.length} rooms · click a room for details
          </span>
        )}
      </div>

      {/* Map + info panel */}
      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 p-4 min-w-0">
          {loading ? (
            <div className="h-full flex items-center justify-center text-slate-400">
              <div className="text-center">
                <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-sm">Loading floor plan…</p>
              </div>
            </div>
          ) : selFloor ? (
            <FloorMap
              rooms={rooms}
              width={selFloor.width || 900}
              height={selFloor.height || 700}
              onRoomClick={setSelRoom}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-slate-400">
              <div className="text-center">
                <Building2 className="w-12 h-12 mx-auto mb-3 opacity-40" />
                <p className="text-sm font-medium">Select a building and floor to view the map</p>
              </div>
            </div>
          )}
        </div>

        {/* Room info panel */}
        {selRoom && (
          <aside className="w-64 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 overflow-y-auto shrink-0">
            <div className="flex items-start justify-between mb-3">
              <div>
                <p className="font-bold text-slate-900 dark:text-white">{selRoom.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{selRoom.room_number}</p>
              </div>
              <button onClick={() => setSelRoom(null)} className="text-slate-400 hover:text-slate-600 text-lg leading-none">×</button>
            </div>

            <div className="space-y-3">
              <Detail label="Type"    value={selRoom.type?.replace(/_/g,' ')} />
              {selRoom.department && <Detail label="Department" value={selRoom.department} />}
              {selRoom.capacity   && <Detail label="Capacity"   value={`${selRoom.capacity} seats`} />}
              {selRoom.floor_name && <Detail label="Floor"      value={selRoom.floor_name} />}
              {selRoom.description && (
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Description</p>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{selRoom.description}</p>
                </div>
              )}
            </div>

            <a href={`/navigate?to=${selRoom.id}&building=${selRoom.building_id || selBld?.id}`}
               className="btn-primary w-full justify-center mt-4 text-xs">
              Navigate here
            </a>
          </aside>
        )}
      </div>
    </div>
  )
}

function Detail({ label, value }) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-0.5">{label}</p>
      <p className="text-sm text-slate-800 dark:text-slate-200 capitalize">{value}</p>
    </div>
  )
}
