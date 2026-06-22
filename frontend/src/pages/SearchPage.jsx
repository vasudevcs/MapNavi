import { useState, useEffect, useRef, useCallback } from 'react'
import { Search, MapPin, Building2, Layers, Navigation, X, DoorOpen } from 'lucide-react'
import { searchRooms } from '../services/mapService'
import { Link } from 'react-router-dom'

const TYPE_ICONS = {
  classroom:    '🏫', lab:       '🔬', office:    '🏢',
  library:      '📚', washroom:  '🚻', seminar_hall:'🎓',
  department:   '🏛️', staff_room:'👩‍💼', cafeteria: '🍽️',
  staircase:    '🪜', elevator:  '🛗', other:      '📍',
}

const CATEGORIES = [
  { key: 'classroom',    label: 'Classrooms',    icon: '🏫', color: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/20 dark:text-blue-300 dark:border-blue-800' },
  { key: 'lab',         label: 'Labs',           icon: '🔬', color: 'bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-300 dark:border-green-800' },
  { key: 'office',      label: 'Offices',        icon: '🏢', color: 'bg-yellow-50 text-yellow-700 border-yellow-200 dark:bg-yellow-900/20 dark:text-yellow-300 dark:border-yellow-800' },
  { key: 'library',     label: 'Library',        icon: '📚', color: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-900/20 dark:text-purple-300 dark:border-purple-800' },
  { key: 'seminar_hall',label: 'Seminar Halls',  icon: '🎓', color: 'bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-900/20 dark:text-pink-300 dark:border-pink-800' },
  { key: 'department',  label: 'Departments',    icon: '🏛️', color: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-900/20 dark:text-orange-300 dark:border-orange-800' },
  { key: 'cafeteria',   label: 'Cafeteria',      icon: '🍽️', color: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-300 dark:border-red-800' },
  { key: 'washroom',    label: 'Washrooms',      icon: '🚻', color: 'bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' },
]

function RoomCard({ room }) {
  return (
    <div className="card p-4 hover:shadow-md transition-shadow group">
      <div className="flex items-start gap-3">
        <span className="text-2xl shrink-0 mt-0.5">{TYPE_ICONS[room.type] || '📍'}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-slate-900 dark:text-white text-sm">{room.name}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">{room.room_number}</p>
            </div>
            <span className="text-[10px] shrink-0 font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 capitalize">
              {room.type?.replace(/_/g, ' ')}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1"><Building2 className="w-3 h-3" />{room.building_name}</span>
            <span className="flex items-center gap-1"><Layers className="w-3 h-3" />{room.floor_name}</span>
            {room.department && <span className="flex items-center gap-1"><DoorOpen className="w-3 h-3" />{room.department}</span>}
          </div>
          <div className="mt-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <Link
              to={`/navigate?to=${room.id}&building=${room.building_id}`}
              className="btn-primary py-1 px-2.5 text-xs">
              <Navigation className="w-3 h-3" /> Navigate
            </Link>
            <Link to="/map" className="btn-secondary py-1 px-2.5 text-xs">
              <MapPin className="w-3 h-3" /> View on Map
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function SearchPage() {
  const [query,       setQuery]    = useState('')
  const [results,     setResults]  = useState([])
  const [loading,     setLoading]  = useState(false)
  const [searched,    setSearched] = useState(false)
  const [activeType,  setActiveType] = useState(null)
  const inputRef  = useRef(null)
  const debounceRef = useRef(null)

  useEffect(() => { inputRef.current?.focus() }, [])

  const doSearch = useCallback(async (q, type) => {
    const searchQ = type ? (q ? `${q} ${type}` : type) : q
    if (!searchQ.trim()) { setResults([]); setSearched(false); return }
    setLoading(true)
    try {
      const data = await searchRooms(searchQ)
      const filtered = type ? data.filter(r => r.type === type) : data
      setResults(filtered)
      setSearched(true)
    } catch {
      setResults([])
    } finally {
      setLoading(false)
    }
  }, [])

  const handleInput = e => {
    const val = e.target.value
    setQuery(val)
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => doSearch(val, activeType), 280)
  }

  const handleCategory = type => {
    const next = activeType === type ? null : type
    setActiveType(next)
    doSearch(query, next)
  }

  const clearSearch = () => {
    setQuery(''); setResults([]); setSearched(false); setActiveType(null)
    inputRef.current?.focus()
  }

  return (
    <div className="max-w-4xl mx-auto px-5 py-8">
      {/* Header */}
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Find a Location</h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm">
          Search by room number, name, department, or browse by category
        </p>
      </div>

      {/* Search box */}
      <div className="relative mb-6">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          ref={inputRef}
          className="input pl-10 pr-10 py-3 text-base shadow-sm"
          placeholder="Search classrooms, labs, offices, departments…"
          value={query}
          onChange={handleInput}
        />
        {query && (
          <button onClick={clearSearch} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Categories */}
      <div className="flex flex-wrap gap-2 mb-8">
        {CATEGORIES.map(cat => (
          <button
            key={cat.key}
            onClick={() => handleCategory(cat.key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition-all ${
              activeType === cat.key
                ? cat.color + ' shadow-sm'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
            }`}>
            {cat.icon} {cat.label}
          </button>
        ))}
      </div>

      {/* Results */}
      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : searched && results.length === 0 ? (
        <div className="text-center py-16">
          <Search className="w-12 h-12 mx-auto mb-3 text-slate-300 dark:text-slate-600" />
          <p className="font-semibold text-slate-600 dark:text-slate-400">No results found</p>
          <p className="text-sm text-slate-400 dark:text-slate-500 mt-1">Try a different search term or category</p>
        </div>
      ) : results.length > 0 ? (
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3 font-medium">
            {results.length} result{results.length !== 1 ? 's' : ''} found
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {results.map(r => <RoomCard key={r.id} room={r} />)}
          </div>
        </div>
      ) : (
        <div className="text-center py-16 text-slate-400 dark:text-slate-500">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-lg mx-auto">
            {['Search by room number', 'Filter by department', 'Browse categories', 'Navigate directly'].map((tip, i) => (
              <div key={i} className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400">{tip}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
