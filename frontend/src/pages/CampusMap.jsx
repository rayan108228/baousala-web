import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
// The map's background worker, bundled by Vite as its own file (needed for the production build).
import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import {
  Search, X, ShieldPlus, UtensilsCrossed, GraduationCap, Building2, BedDouble, Dumbbell, Landmark, Box, Navigation, ExternalLink,
  Clock, DoorOpen, Phone, UserRound, Layers, RotateCcw, ChevronLeft, MapPin, AlertTriangle, Info,
} from 'lucide-react'

maplibregl.setWorkerUrl(mapWorkerUrl)

// Satellite photos: Esri World Imagery (newest imagery of AUI, Feb 2025; real photos up to zoom 18, stretched beyond).
// Outlines: OpenStreetMap.
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
const ATTRIBUTION = 'Tiles © Esri — Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community · © OpenStreetMap contributors'
const CATS = {
  safety: { color: '#C62828', icon: ShieldPlus },
  dining: { color: '#C2531A', icon: UtensilsCrossed },
  academic: { color: '#1A5632', icon: GraduationCap },
  office: { color: '#00806E', icon: Building2 },
  residence: { color: '#61366E', icon: BedDouble },
  sports: { color: '#F5B335', icon: Dumbbell },
  landmark: { color: '#201747', icon: Landmark },
  unknown: { color: '#8A8F98', icon: Box },
}
const HOME = { center: [-5.1063, 33.5395], zoom: 16.4, pitch: 55, bearing: -18 }
const directionsUrl = (lat, lon) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=walking`
const placeUrl = (lat, lon) => `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`

function normalize(s) {
  return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

/* ---------------------------------------------------------------- details panel */
function Details({ place, onBack, highlightProf }) {
  const { t } = useTranslation()
  const [q, setQ] = useState(highlightProf || '')
  useEffect(() => setQ(highlightProf || ''), [place, highlightProf])
  const cat = CATS[place.category] || CATS.unknown
  const Icon = cat.icon
  const profs = (place.professors || []).filter((p) => !q || normalize(p.name + ' ' + p.title + ' ' + p.room).includes(normalize(q)))

  return (
    <motion.div key={place.id} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} className="flex min-h-0 flex-1 flex-col">
      <button type="button" onClick={onBack} className="mb-2 flex items-center gap-1 self-start text-sm font-semibold text-slate hover:text-aui-green">
        <ChevronLeft size={16} className="rtl:-scale-x-100" />{t('map.back')}
      </button>
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-white shadow" style={{ background: cat.color }}><Icon size={22} /></span>
        <div className="min-w-0">
          <h2 className="text-lg font-bold leading-tight text-ink">{place.name}</h2>
          <p className="text-sm font-semibold" style={{ color: cat.color }}>{t(`map.cats.${place.category}`)}</p>
        </div>
      </div>
      {place.approx && <p className="mt-2 flex gap-1.5 rounded-lg bg-aui-gold/15 p-2 text-xs text-aui-orange"><AlertTriangle size={14} className="mt-px shrink-0" />{t('map.approx')}</p>}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <a href={directionsUrl(place.lat, place.lon)} target="_blank" rel="noopener noreferrer"
          className="flex items-center justify-center gap-1.5 rounded-xl bg-aui-green py-2.5 text-sm font-semibold text-white shadow-md shadow-aui-green/20 hover:bg-aui-green-dark">
          <Navigation size={16} />{t('map.directions')}
        </a>
        <a href={placeUrl(place.lat, place.lon)} target="_blank" rel="noopener noreferrer"
          className="flex items-center justify-center gap-1.5 rounded-xl border border-line bg-surface py-2.5 text-sm font-semibold text-slate hover:text-aui-green">
          <ExternalLink size={15} />{t('map.openGoogle')}
        </a>
      </div>

      <div className="mt-4 min-h-0 flex-1 overflow-y-auto pe-1">
        <p className="mb-1.5 text-xs font-bold uppercase tracking-[0.14em] text-slate/70">{t('map.inside')}</p>
        {place.items?.length ? (
          <ul className="space-y-1.5">
            {place.items.map((it, i) => (
              <li key={i} className="rounded-xl bg-paper/80 px-3 py-2 text-sm text-ink">
                {it.text}<span className="mt-0.5 block text-[11px] text-slate/70">{t('map.source')}: {it.source}</span>
              </li>
            ))}
          </ul>
        ) : !place.professors?.length ? <p className="rounded-xl bg-paper/80 p-3 text-sm text-slate">{t('map.noInfo')}</p> : null}

        {place.professors?.length > 0 && (
          <>
            <p className="mb-1.5 mt-4 text-xs font-bold uppercase tracking-[0.14em] text-slate/70">{t('map.professors')} · {place.professors.length}</p>
            <div className="mb-2 flex items-center gap-2 rounded-xl border border-line bg-surface px-2.5">
              <Search size={15} className="text-slate/60" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('map.profSearch')} className="w-full bg-transparent py-2 text-sm outline-none" />
            </div>
            <ul className="space-y-2">
              {profs.map((p) => (
                <li key={p.url} className={`rounded-xl border p-3 ${highlightProf && normalize(p.name) === normalize(highlightProf) ? 'border-aui-gold bg-aui-gold/10' : 'border-line bg-surface'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold leading-tight text-ink">{p.name}</p>
                    {p.room && <span className="flex shrink-0 items-center gap-1 rounded-md bg-aui-green-soft px-1.5 py-0.5 text-xs font-bold text-aui-green"><DoorOpen size={12} />{t('map.room', { room: p.room })}</span>}
                  </div>
                  <p className="mt-0.5 text-xs text-slate">{p.title}</p>
                  <p className="mt-1.5 flex gap-1.5 text-xs text-ink"><Clock size={13} className="mt-px shrink-0 text-aui-orange" />
                    {p.hours ? <span><b>{t('map.hours')}:</b> {p.hours}</span> : <span className="text-slate">{p.hoursTBA ? t('map.hoursTBA') : t('map.noHours')}</span>}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-3 text-xs">
                    {p.ext && <span className="flex items-center gap-1 text-slate" dir="ltr"><Phone size={12} />{p.ext}</span>}
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 font-semibold text-aui-teal hover:underline"><UserRound size={12} />{t('map.profile')}</a>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </motion.div>
  )
}

/* ---------------------------------------------------------------- page */
export default function CampusMap() {
  const { t } = useTranslation()
  const box = useRef(null)
  const mapRef = useRef(null)
  const markersRef = useRef([])
  const [data, setData] = useState(null)
  const [active, setActive] = useState(new Set(Object.keys(CATS)))
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(null)
  const [profHint, setProfHint] = useState('')
  const [is3d, setIs3d] = useState(true)
  const [zoomClass, setZoomClass] = useState('')
  const [sheetOpen, setSheetOpen] = useState(false)

  useEffect(() => { fetch('/data/campus.json').then((r) => r.json()).then(setData) }, [])

  const places = useMemo(() => {
    if (!data) return []
    return [...data.buildings.features, ...data.pois.features].map((f) => ({ ...f.properties, kind: f.geometry.type }))
  }, [data])

  // ---- build the map once the data is loaded
  useEffect(() => {
    if (!data || !box.current || mapRef.current) return
    const map = new maplibregl.Map({
      container: box.current,
      style: {
        version: 8,
        sources: { esri: { type: 'raster', tiles: [ESRI], tileSize: 256, maxzoom: 18, attribution: ATTRIBUTION } },
        layers: [{ id: 'satellite', type: 'raster', source: 'esri' }],
      },
      ...HOME,
      maxPitch: 70,
      maxBounds: [[-5.125, 33.528], [-5.088, 33.552]],
      attributionControl: { compact: true },
    })
    mapRef.current = map
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right')
    map.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true } }), 'bottom-right')
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left')

    map.on('load', () => {
      map.addSource('campus', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: data.campus } } })
      map.addLayer({ id: 'campus-line', type: 'line', source: 'campus', paint: { 'line-color': '#F7C668', 'line-width': 2.5, 'line-dasharray': [2, 1.5], 'line-opacity': 0.9 } })
      map.addSource('buildings', { type: 'geojson', data: data.buildings, promoteId: 'id' })
      const color = ['match', ['get', 'category'], ...Object.entries(CATS).flatMap(([k, v]) => [k, v.color]), '#8A8F98']
      map.addLayer({
        id: 'buildings-3d', type: 'fill-extrusion', source: 'buildings',
        paint: {
          'fill-extrusion-color': ['case', ['boolean', ['feature-state', 'selected'], false], '#F7C668', color],
          'fill-extrusion-height': ['case', ['boolean', ['feature-state', 'selected'], false], ['+', ['get', 'height'], 4], ['get', 'height']],
          'fill-extrusion-base': 0,
          'fill-extrusion-opacity': 0.88,
          'fill-extrusion-vertical-gradient': true,
        },
      })
      map.on('click', 'buildings-3d', (e) => {
        const f = e.features?.[0]
        if (f) select(f.properties.id)
      })
      map.on('mouseenter', 'buildings-3d', () => { map.getCanvas().style.cursor = 'pointer' })
      map.on('mouseleave', 'buildings-3d', () => { map.getCanvas().style.cursor = '' })
    })

    // Labels appear in steps so they do not pile up: main buildings first, then the others, then details.
    const onZoom = () => { const z = map.getZoom(); setZoomClass(z >= 17.6 ? 'map-detail map-mid' : z >= 16.9 ? 'map-mid' : '') }
    map.on('zoom', onZoom)
    return () => { map.remove(); mapRef.current = null }
  }, [data]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- labels on the map (HTML markers: number badge, details appear when zoomed in)
  useEffect(() => {
    const map = mapRef.current
    if (!map || !places.length) return
    markersRef.current.forEach((m) => m.remove())
    markersRef.current = places.filter((p) => p.kind === 'Point' || p.label).map((p) => {
      const cat = CATS[p.category] || CATS.unknown
      const el = document.createElement('button')
      el.type = 'button'
      el.className = `campus-marker${p.category === 'unknown' ? ' campus-marker--minor' : ''}${p.kind === 'Point' ? ' campus-marker--poi' : ''}`
      el.title = p.name
      el.style.setProperty('--c', cat.color)
      const first = p.items?.[0]?.text || (p.professors?.length ? `${p.professors.length} ${t('map.professors').toLowerCase()}` : '')
      const SHORT = { Library: t('map.short.library'), Mosque: t('map.short.mosque'), GM: t('map.short.gm') }
      const label = p.kind === 'Point' ? p.name : (SHORT[p.key] || p.label || p.name)
      el.innerHTML = `<span class="campus-marker-badge">${escapeHtml(label)}</span><span class="campus-marker-detail"><b>${escapeHtml(p.name)}</b>${first ? `<br/>${escapeHtml(first)}` : ''}</span>`
      el.addEventListener('click', (ev) => { ev.stopPropagation(); select(p.id) })
      return { m: new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([p.lon, p.lat]).addTo(map), p }
    }).map(({ m, p }) => { m._place = p; return m })
    // Open a building directly from a link like /map?place=26 (used by the Safety page)
    const want = new URLSearchParams(window.location.search).get('place')
    if (want) {
      const go = () => select(want)
      if (map.isStyleLoaded()) go(); else map.once('load', go)
    }
  }, [places, t]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- category filter
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const apply = () => {
      if (map.getLayer('buildings-3d')) map.setFilter('buildings-3d', ['in', ['get', 'category'], ['literal', [...active]]])
      markersRef.current.forEach((m) => { m.getElement().style.display = active.has(m._place.category) ? '' : 'none' })
    }
    if (map.isStyleLoaded()) apply(); else map.once('load', apply)
  }, [active, places])

  function select(id, prof = '') {
    const map = mapRef.current
    const p = placesRef.current.find((x) => x.id === id)
    if (!p || !map) return
    if (selectedRef.current && map.getSource('buildings')) map.setFeatureState({ source: 'buildings', id: selectedRef.current }, { selected: false })
    if (p.kind !== 'Point') map.setFeatureState({ source: 'buildings', id }, { selected: true })
    selectedRef.current = p.kind !== 'Point' ? id : null
    setSelected(p)
    setProfHint(prof)
    setSheetOpen(true)
    map.flyTo({ center: [p.lon, p.lat], zoom: 18.2, pitch: is3dRef.current ? 60 : 0, duration: 1400, essential: true })
  }
  const placesRef = useRef([]); placesRef.current = places
  const selectedRef = useRef(null)
  const is3dRef = useRef(true); is3dRef.current = is3d

  const toggle3d = () => {
    const map = mapRef.current
    const next = !is3d
    setIs3d(next)
    map?.easeTo({ pitch: next ? 55 : 0, bearing: next ? -18 : 0, duration: 800 })
  }
  const reset = () => {
    setSelected(null)
    if (selectedRef.current) mapRef.current?.setFeatureState({ source: 'buildings', id: selectedRef.current }, { selected: false })
    selectedRef.current = null
    mapRef.current?.flyTo({ ...HOME, pitch: is3d ? HOME.pitch : 0, duration: 1200 })
  }

  // ---- search: buildings, what's inside, places, professors
  const results = useMemo(() => {
    const q = normalize(query.trim())
    if (q.length < 2) return []
    const out = []
    for (const p of places) {
      if (normalize(`${p.name} ${p.label} building ${p.key || ''}`).includes(q)) out.push({ type: p.kind === 'Point' ? 'place' : 'building', place: p, text: p.name })
      for (const it of p.items || []) if (normalize(it.text).includes(q)) out.push({ type: 'place', place: p, text: it.text })
      for (const pr of p.professors || []) if (normalize(pr.name).includes(q)) out.push({ type: 'prof', place: p, text: pr.name, sub: `${p.name}${pr.room ? ' · ' + t('map.room', { room: pr.room }) : ''}` })
    }
    return out.slice(0, 40)
  }, [query, places, t])

  const missingProfs = data ? Object.values(data.professorsInMissing || {}).flat() : []

  return (
    <section className={`relative h-[calc(100vh-7.6rem)] min-h-[520px] overflow-hidden ${zoomClass}`}>
      <div className="absolute inset-0"><div ref={box} className="h-full w-full" /></div>

      {/* top-right tools */}
      <div className="absolute end-3 top-3 z-10 flex gap-2">
        <button type="button" onClick={toggle3d} className="flex items-center gap-1.5 rounded-full bg-surface/95 px-3.5 py-2 text-sm font-bold text-aui-green shadow-lg backdrop-blur hover:bg-surface">
          <Layers size={16} />{is3d ? t('map.view2d') : t('map.view3d')}
        </button>
        <button type="button" onClick={reset} className="flex items-center gap-1.5 rounded-full bg-surface/95 px-3.5 py-2 text-sm font-semibold text-slate shadow-lg backdrop-blur hover:text-aui-green">
          <RotateCcw size={15} />{t('map.reset')}
        </button>
      </div>

      {/* side panel */}
      <aside className={`absolute inset-x-3 bottom-3 z-10 flex flex-col rounded-3xl border border-white/60 bg-surface/92 p-4 shadow-2xl shadow-black/20 backdrop-blur-xl transition-[max-height] duration-300 md:inset-x-auto md:start-3 md:top-3 md:max-h-none md:w-[380px] ${sheetOpen ? 'max-h-[58%]' : 'max-h-[92px]'}`}>
        {/* phones: tap the handle to open or close the panel so the map stays visible */}
        <button type="button" onClick={() => setSheetOpen((o) => !o)} className="mx-auto -mt-1 mb-2 h-1.5 w-12 shrink-0 rounded-full bg-slate/30 md:hidden" aria-label={t('map.togglePanel')} />
        <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface px-3 shadow-sm focus-within:border-aui-green">
          <Search size={17} className="text-slate/60" />
          <input value={query} onChange={(e) => { setQuery(e.target.value); setSelected(null) }} placeholder={t('map.search')} className="w-full bg-transparent py-2.5 text-sm outline-none" />
          {query && <button type="button" onClick={() => setQuery('')} aria-label={t('map.close')}><X size={16} className="text-slate" /></button>}
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {Object.entries(CATS).map(([k, v]) => {
            const Icon = v.icon
            const on = active.has(k)
            return (
              <button key={k} type="button" aria-pressed={on}
                onClick={() => setActive((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n.size ? n : new Set([k]) })}
                onDoubleClick={() => setActive(new Set([k]))}
                className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${on ? 'border-transparent text-white shadow' : 'border-line bg-surface text-slate/60'}`}
                style={on ? { background: v.color } : undefined}>
                <Icon size={13} />{t(`map.cats.${k}`)}
              </button>
            )
          })}
        </div>

        <div className="mt-3 flex min-h-0 flex-1 flex-col">
          <AnimatePresence mode="wait">
            {selected ? (
              <Details place={selected} highlightProf={profHint} onBack={() => setSelected(null)} />
            ) : query.trim().length >= 2 ? (
              <motion.div key="results" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="min-h-0 flex-1 overflow-y-auto">
                <p className="mb-2 text-xs font-semibold text-slate">{results.length ? t('map.results', { n: results.length }) : t('map.noResults')}</p>
                <ul className="space-y-1">
                  {results.map((r, i) => {
                    const cat = CATS[r.place.category] || CATS.unknown
                    const Icon = r.type === 'prof' ? UserRound : cat.icon
                    return (
                      <li key={i}>
                        <button type="button" onClick={() => select(r.place.id, r.type === 'prof' ? r.text : '')}
                          className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-start transition hover:bg-aui-green-soft">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white" style={{ background: r.type === 'prof' ? '#00806E' : cat.color }}><Icon size={15} /></span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-ink">{r.text}</span>
                            <span className="block truncate text-xs text-slate">{r.sub || (r.type === 'building' ? t(`map.cats.${r.place.category}`) : r.place.name)}</span>
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </motion.div>
            ) : (
              <motion.div key="home" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="min-h-0 flex-1 space-y-3 overflow-y-auto text-sm">
                <p className="flex gap-2 rounded-xl bg-aui-green-soft p-3 text-aui-green-dark"><Info size={16} className="mt-px shrink-0" />{t('map.hint')}</p>
                <ul className="space-y-1">
                  {places.filter((p) => active.has(p.category) && (p.items?.length || p.professors?.length || p.kind === 'Point')).sort((a, b) => a.category.localeCompare(b.category) || (parseInt(a.key) || 99) - (parseInt(b.key) || 99)).map((p) => {
                    const cat = CATS[p.category] || CATS.unknown
                    const Icon = cat.icon
                    return (
                      <li key={p.id}>
                        <button type="button" onClick={() => select(p.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-start transition hover:bg-aui-green-soft">
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white" style={{ background: cat.color }}><Icon size={14} /></span>
                          <span className="min-w-0 flex-1 truncate font-semibold text-ink">{p.name}</span>
                          {p.professors?.length > 0 && <span className="shrink-0 text-xs text-slate">{p.professors.length} <UserRound size={11} className="inline" /></span>}
                        </button>
                      </li>
                    )
                  })}
                </ul>
                {missingProfs.length > 0 && (
                  <details className="rounded-xl border border-aui-gold/50 bg-aui-gold/10 p-3">
                    <summary className="cursor-pointer font-semibold text-aui-orange"><MapPin size={14} className="me-1 inline" />{t('map.missingTitle')}</summary>
                    <p className="mt-2 text-xs text-slate">{t('map.missingBody', { n: missingProfs.length })}</p>
                    <ul className="mt-2 space-y-1.5 text-xs">
                      {missingProfs.map((p) => (
                        <li key={p.url}><b>{p.name}</b>{p.room ? ` · ${t('map.room', { room: p.room })}` : ''}<br /><span className="text-slate">{p.hours || (p.hoursTBA ? t('map.hoursTBA') : t('map.noHours'))}</span></li>
                      ))}
                    </ul>
                  </details>
                )}
                <p className="text-[11px] text-slate/60">{t('map.heightsNote')}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </aside>
    </section>
  )
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}
