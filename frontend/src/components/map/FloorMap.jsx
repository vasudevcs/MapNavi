/**
 * FloorMap – SVG-based interactive floor plan renderer.
 * Renders rooms, navigation nodes, and highlighted paths.
 */
import { useRef, useState, useEffect, useCallback } from 'react'
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react'

const ROOM_TYPE_COLORS = {
  classroom:   '#dbeafe',
  lab:         '#dcfce7',
  office:      '#fef9c3',
  library:     '#ede9fe',
  washroom:    '#f3f4f6',
  seminar_hall:'#fce7f3',
  department:  '#fff7ed',
  staff_room:  '#ecfdf5',
  cafeteria:   '#fef3c7',
  staircase:   '#f1f5f9',
  elevator:    '#f0fdf4',
  junction:    '#f8fafc',
  entrance:    '#eff6ff',
  other:       '#f8fafc',
}

const ROOM_TYPE_STROKE = {
  classroom:   '#93c5fd',
  lab:         '#86efac',
  office:      '#fde047',
  library:     '#c4b5fd',
  washroom:    '#d1d5db',
  seminar_hall:'#f9a8d4',
  department:  '#fdba74',
  staff_room:  '#6ee7b7',
  cafeteria:   '#fcd34d',
  staircase:   '#cbd5e1',
  elevator:    '#86efac',
  other:       '#e2e8f0',
}

function RoomShape({ room, isSource, isDest, isOnPath, onClick }) {
  const fill   = isSource ? '#bbf7d0'
               : isDest   ? '#fecaca'
               : isOnPath ? '#fde68a'
               : ROOM_TYPE_COLORS[room.type] || '#e2e8f0'
  const stroke = isSource ? '#16a34a'
               : isDest   ? '#dc2626'
               : isOnPath ? '#d97706'
               : ROOM_TYPE_STROKE[room.type] || '#94a3b8'
  const sw     = (isSource || isDest || isOnPath) ? 2.5 : 1.5

  return (
    <g onClick={() => onClick(room)} style={{ cursor: 'pointer' }}>
      <rect
        x={room.x_coord} y={room.y_coord}
        width={room.width} height={room.height}
        rx={3} ry={3}
        fill={fill} stroke={stroke} strokeWidth={sw}
        style={{ transition: 'fill .15s, stroke .15s' }}
      />
      {room.width > 30 && room.height > 20 && (
        <text
          x={room.x_coord + room.width / 2}
          y={room.y_coord + room.height / 2}
          textAnchor="middle" dominantBaseline="middle"
          fontSize={room.width > 70 ? 9 : 7}
          fill="#334155" fontFamily="Inter, sans-serif" fontWeight="500"
          style={{ pointerEvents: 'none', userSelect: 'none' }}
        >
          {room.room_number}
        </text>
      )}
    </g>
  )
}

function PathOverlay({ pathNodes }) {
  if (!pathNodes || pathNodes.length < 2) return null
  const d = pathNodes
    .map((n, i) => `${i === 0 ? 'M' : 'L'} ${n.x} ${n.y}`)
    .join(' ')
  return (
    <>
      {/* Glow */}
      <path d={d} fill="none" stroke="#3b82f6" strokeWidth={8} strokeLinecap="round"
        strokeLinejoin="round" opacity={0.2} />
      {/* Main path */}
      <path d={d} fill="none" stroke="#2563eb" strokeWidth={3} strokeLinecap="round"
        strokeLinejoin="round" strokeDasharray="6 3" opacity={0.9}>
        <animate attributeName="strokeDashoffset" from="0" to="-18" dur="1s" repeatCount="indefinite" />
      </path>
      {/* Waypoint dots */}
      {pathNodes.map((n, i) => (
        <circle key={i} cx={n.x} cy={n.y} r={i === 0 || i === pathNodes.length-1 ? 6 : 3.5}
          fill={i === 0 ? '#16a34a' : i === pathNodes.length-1 ? '#dc2626' : '#3b82f6'}
          stroke="white" strokeWidth={1.5} />
      ))}
    </>
  )
}

export default function FloorMap({
  rooms = [],
  pathData = null,
  sourceRoomId = null,
  destRoomId   = null,
  width  = 900,
  height = 700,
  onRoomClick,
}) {
  const svgRef   = useRef(null)
  const [vb, setVb] = useState({ x: 0, y: 0, w: width, h: height })
  const [dragging, setDragging] = useState(false)
  const [dragStart, setDragStart] = useState(null)
  const [tooltip, setTooltip] = useState(null)
  const MIN_ZOOM = 0.3, MAX_ZOOM = 5

  const zoom = useCallback((factor, cx, cy) => {
    setVb(prev => {
      const newW = Math.min(Math.max(prev.w * factor, width / MAX_ZOOM), width / MIN_ZOOM)
      const newH = Math.min(Math.max(prev.h * factor, height / MAX_ZOOM), height / MIN_ZOOM)
      const dw = newW - prev.w, dh = newH - prev.h
      const px = cx !== undefined ? (cx - prev.x) / prev.w : 0.5
      const py = cy !== undefined ? (cy - prev.y) / prev.h : 0.5
      return { x: prev.x - dw * px, y: prev.y - dh * py, w: newW, h: newH }
    })
  }, [width, height])

  const resetView = () => setVb({ x: 0, y: 0, w: width, h: height })

  const onWheel = e => {
    e.preventDefault()
    const rect = svgRef.current.getBoundingClientRect()
    const cx = ((e.clientX - rect.left) / rect.width)  * vb.w + vb.x
    const cy = ((e.clientY - rect.top)  / rect.height) * vb.h + vb.y
    zoom(e.deltaY > 0 ? 1.15 : 0.87, cx, cy)
  }

  const onMouseDown = e => {
    if (e.button !== 0) return
    setDragging(true)
    setDragStart({ x: e.clientX, y: e.clientY, vb: { ...vb } })
  }

  const onMouseMove = e => {
    if (!dragging || !dragStart) return
    const rect  = svgRef.current.getBoundingClientRect()
    const scaleX = vb.w / rect.width
    const scaleY = vb.h / rect.height
    setVb({
      ...dragStart.vb,
      x: dragStart.vb.x - (e.clientX - dragStart.x) * scaleX,
      y: dragStart.vb.y - (e.clientY - dragStart.y) * scaleY,
    })
  }

  const onMouseUp = () => { setDragging(false); setDragStart(null) }

  // Build set of on-path room ids from path data
  const pathRoomIds = new Set()
  let pathNodePoints = []
  if (pathData?.node_details) {
    pathData.node_details.forEach(n => { if (n.room_id) pathRoomIds.add(n.room_id) })
    pathNodePoints = pathData.node_details.map(n => ({ x: n.x_coord, y: n.y_coord }))
  }

  const viewBox = `${vb.x} ${vb.y} ${vb.w} ${vb.h}`

  return (
    <div className="relative w-full h-full bg-slate-100 dark:bg-slate-800 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
      {/* Controls */}
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-1.5">
        <button onClick={() => zoom(0.8)} className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900 shadow border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors" title="Zoom in">
          <ZoomIn className="w-4 h-4 text-slate-600 dark:text-slate-300" />
        </button>
        <button onClick={() => zoom(1.25)} className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900 shadow border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors" title="Zoom out">
          <ZoomOut className="w-4 h-4 text-slate-600 dark:text-slate-300" />
        </button>
        <button onClick={resetView} className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900 shadow border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors" title="Reset view">
          <Maximize2 className="w-4 h-4 text-slate-600 dark:text-slate-300" />
        </button>
      </div>

      {/* Tooltip */}
      {tooltip && (
        <div className="absolute z-20 bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs rounded-lg px-3 py-2 shadow-xl pointer-events-none max-w-[200px]"
          style={{ left: tooltip.px + 12, top: tooltip.py - 10 }}>
          <p className="font-semibold">{tooltip.room.name}</p>
          <p className="text-slate-300 dark:text-slate-500">{tooltip.room.room_number}</p>
          {tooltip.room.department && <p className="text-slate-400 dark:text-slate-500 capitalize">{tooltip.room.department}</p>}
          <p className="text-slate-400 dark:text-slate-500 capitalize mt-0.5">{tooltip.room.type?.replace(/_/g,' ')}</p>
        </div>
      )}

      <svg
        ref={svgRef}
        viewBox={viewBox}
        className="w-full h-full"
        style={{ cursor: dragging ? 'grabbing' : 'grab' }}
        onWheel={onWheel}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
      >
        {/* Grid */}
        <defs>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#e2e8f0" strokeWidth="0.5" />
          </pattern>
        </defs>
        <rect width={width} height={height} fill="url(#grid)" />

        {/* Rooms */}
        {rooms.map(room => (
          <RoomShape
            key={room.id}
            room={room}
            isSource={room.id === sourceRoomId}
            isDest={room.id === destRoomId}
            isOnPath={pathRoomIds.has(room.id)}
            onClick={r => {
              onRoomClick?.(r)
            }}
          />
        ))}

        {/* Path overlay */}
        <PathOverlay pathNodes={pathNodePoints} />
      </svg>

      {/* Legend */}
      <div className="absolute bottom-3 left-3 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm rounded-lg p-2.5 shadow-sm border border-slate-200 dark:border-slate-700">
        <div className="grid grid-cols-2 gap-x-4 gap-y-1">
          {[
            ['#bbf7d0','#16a34a','Source'],
            ['#fecaca','#dc2626','Destination'],
            ['#fde68a','#d97706','On Path'],
            ['#dbeafe','#93c5fd','Classroom'],
            ['#dcfce7','#86efac','Lab'],
            ['#ede9fe','#c4b5fd','Library'],
          ].map(([fill, stroke, label]) => (
            <div key={label} className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm shrink-0" style={{ background: fill, border: `1.5px solid ${stroke}` }} />
              <span className="text-[10px] text-slate-600 dark:text-slate-300">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
