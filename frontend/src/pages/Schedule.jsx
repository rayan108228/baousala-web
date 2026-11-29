import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import {
  CalendarClock, Plus, Pencil, Trash2, X, Loader2, AlertTriangle, AlertCircle, Timer, CalendarDays, MapPin, ChevronLeft, ChevronRight,
  GraduationCap, Users, Presentation, Circle, Sparkles, Radar, Info,
} from 'lucide-react'
import { api } from '../lib/api'

const LETTERS = ['M', 'T', 'W', 'R', 'F', 'S', 'U'] // Monday ... Sunday
const PATTERNS = ['MWF', 'MW', 'TR', 'R']
const KIND_STYLE = {
  class: { bg: 'bg-aui-green', soft: 'bg-aui-green/10 text-aui-green border-aui-green/30', icon: GraduationCap },
  ta: { bg: 'bg-aui-teal', soft: 'bg-aui-teal/10 text-aui-teal border-aui-teal/30', icon: Presentation },
  meeting: { bg: 'bg-aui-navy', soft: 'bg-aui-navy/10 text-aui-navy border-aui-navy/30', icon: Users },
  other: { bg: 'bg-slate', soft: 'bg-slate/10 text-slate border-slate/30', icon: Circle },
}
const SEV = {
  clash: { cls: 'bg-red-600 text-white', ring: 'border-red-200 bg-red-50/40', icon: AlertTriangle },
  tight: { cls: 'bg-aui-amber text-ink', ring: 'border-aui-amber/40 bg-aui-gold/10', icon: Timer },
  possible: { cls: 'bg-slate/15 text-slate', ring: 'border-line bg-surface', icon: AlertCircle },
}
const IMP = { high: 'bg-aui-orange text-white', medium: 'bg-aui-gold/40 text-aui-orange', low: 'bg-paper text-slate' }
// Buildings: numbers confirmed in the map data (OpenStreetMap) and AUI documents; more come with the Campus Map task.
const BUILDINGS = [...Array.from({ length: 39 }, (_, i) => String(i + 1)), '8B', 'Library', 'Sports Complex', 'Online']
  .sort((a, b) => (parseInt(a) || 999) - (parseInt(b) || 999) || a.localeCompare(b))
const DAY_START = 8, DAY_END = 22, HOUR_PX = 44

const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m }
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const mondayOf = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x }
const locale = (lang) => (lang === 'ar' ? 'ar-MA' : lang === 'fr' ? 'fr-FR' : 'en-GB')

function useBuildingLabel() {
  const { t } = useTranslation()
  return (b) => !b ? '' : b === 'Library' ? t('schedule.library') : b === 'Sports Complex' ? t('schedule.sports') : b === 'Online' ? t('schedule.online') : b === '16' ? t('schedule.nab') : t('schedule.bldg', { n: b })
}

/* ---------------------------------------------------------------- add / edit form */
function ItemForm({ initial, onClose, onSaved }) {
  const { t } = useTranslation()
  const bLabel = useBuildingLabel()
  const [kind, setKind] = useState(initial?.kind || 'class')
  const [title, setTitle] = useState(initial?.title || '')
  const [days, setDays] = useState(new Set((initial?.days || '').split('').filter(Boolean)))
  const [start, setStart] = useState(initial?.start || '09:00')
  const [end, setEnd] = useState(initial?.end || '10:15')
  const [building, setBuilding] = useState(initial?.building || '')
  const [room, setRoom] = useState(initial?.room || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const toggle = (l) => setDays((s) => { const n = new Set(s); n.has(l) ? n.delete(l) : n.add(l); return n })
  const dayStr = LETTERS.filter((l) => days.has(l)).join('')

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError(null)
    try {
      const body = { kind, title, days: dayStr, start, end, building, room }
      const data = initial ? await api(`/schedule/${initial.id}`, { method: 'PUT', body }) : await api('/schedule', { method: 'POST', body })
      onSaved(data)
    } catch (err) {
      setError(t(`schedule.errors.${['invalid', 'tooManyItems'].includes(err.detail?.code) ? err.detail.code : 'generic'}`))
    } finally { setBusy(false) }
  }

  const input = 'w-full rounded-xl border border-line bg-surface px-3 py-2.5 outline-none transition focus:border-aui-green focus:ring-4 focus:ring-aui-green/10'
  return (
    <motion.div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={onClose}>
      <motion.form onSubmit={submit} onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-modal="true"
        initial={{ opacity: 0, y: 20, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.97 }}
        className="max-h-[92vh] w-full max-w-lg overflow-auto rounded-3xl bg-surface p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-ink">{initial ? t('schedule.editTitle') : t('schedule.addTitle')}</h2>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-slate hover:bg-paper" aria-label={t('schedule.cancel')}><X size={18} /></button>
        </div>

        {/* type */}
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {Object.keys(KIND_STYLE).map((k) => {
            const Icon = KIND_STYLE[k].icon
            return (
              <button key={k} type="button" onClick={() => setKind(k)} aria-pressed={kind === k}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-sm font-semibold transition ${kind === k ? `${KIND_STYLE[k].bg} border-transparent text-white` : 'border-line text-slate hover:border-aui-green/40'}`}>
                <Icon size={15} />{t(`schedule.kinds.${k}`)}
              </button>
            )
          })}
        </div>

        <label className="mt-4 block">
          <span className="mb-1.5 block text-sm font-semibold text-ink">{t('schedule.titleLabel')}</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} required placeholder={t('schedule.titlePh')} className={input} />
        </label>

        {/* days */}
        <div className="mt-4">
          <span className="mb-1.5 block text-sm font-semibold text-ink">{t('schedule.days')}</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="me-1 text-xs font-semibold text-slate/70">{t('schedule.patterns')}:</span>
            {PATTERNS.map((p) => (
              <button key={p} type="button" onClick={() => setDays(new Set(p.split('')))}
                className={`rounded-lg border px-2.5 py-1 font-mono text-sm font-bold transition ${dayStr === p ? 'border-aui-green bg-aui-green text-white' : 'border-line text-aui-green hover:bg-aui-green-soft'}`}>{p}</button>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-7 gap-1.5">
            {LETTERS.map((l) => (
              <button key={l} type="button" onClick={() => toggle(l)} aria-pressed={days.has(l)}
                className={`flex flex-col items-center rounded-xl border py-1.5 transition ${days.has(l) ? 'border-aui-green bg-aui-green text-white' : 'border-line text-slate hover:border-aui-green/40'}`}>
                <span className="font-mono text-sm font-bold">{l}</span>
                <span className="text-[10px] opacity-80">{t(`schedule.dayShort.${l}`)}</span>
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-slate/70">{t('schedule.dayHelp')}</p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <label><span className="mb-1.5 block text-sm font-semibold text-ink">{t('schedule.start')}</span><input type="time" value={start} onChange={(e) => setStart(e.target.value)} required className={input} /></label>
          <label><span className="mb-1.5 block text-sm font-semibold text-ink">{t('schedule.end')}</span><input type="time" value={end} onChange={(e) => setEnd(e.target.value)} required className={input} /></label>
        </div>

        <div className="mt-4 grid grid-cols-[1.4fr_1fr] gap-3">
          <label>
            <span className="mb-1.5 block text-sm font-semibold text-ink">{t('schedule.building')}</span>
            <select value={building} onChange={(e) => setBuilding(e.target.value)} className={`${input} cursor-pointer`}>
              <option value="">{t('schedule.chooseBuilding')}</option>
              {BUILDINGS.map((b) => <option key={b} value={b}>{bLabel(b)}</option>)}
            </select>
          </label>
          <label><span className="mb-1.5 block text-sm font-semibold text-ink">{t('schedule.room')}</span><input value={room} onChange={(e) => setRoom(e.target.value)} maxLength={20} placeholder={t('schedule.roomPh')} className={input} /></label>
        </div>

        {error && <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-red-600" role="alert"><AlertCircle size={15} />{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 font-semibold text-slate hover:bg-paper">{t('schedule.cancel')}</button>
          <button type="submit" disabled={busy || !title.trim() || !dayStr || end <= start}
            className="flex items-center gap-2 rounded-xl bg-aui-green px-5 py-2.5 font-semibold text-white shadow-lg shadow-aui-green/20 disabled:opacity-50">
            {busy && <Loader2 size={16} className="animate-spin" />}{t('schedule.save')}
          </button>
        </div>
      </motion.form>
    </motion.div>
  )
}

/* ---------------------------------------------------------------- one conflict */
function ConflictCard({ c, index }) {
  const { t, i18n } = useTranslation()
  const bLabel = useBuildingLabel()
  const s = SEV[c.severity]
  const Icon = s.icon
  const itemLabel = `${c.item.title} (${c.item.start}–${c.item.end})`
  const gapMin = c.severity === 'tight' ? Math.min(
    Math.abs(toMin(c.event_start) - toMin(c.item.end)), Math.abs(toMin(c.item.start) - toMin(c.event_end))) : 0
  const dateLabel = new Date(c.date + 'T12:00').toLocaleDateString(locale(i18n.language), { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <motion.article initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 * index }}
      className={`rounded-2xl border p-4 ${s.ring}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${s.cls}`}><Icon size={13} />{t(`schedule.sev.${c.severity}`)}</span>
        <span className="text-sm font-semibold text-slate">{dateLabel}</span>
        {c.importance ? (
          <span className={`ms-auto rounded-full px-2.5 py-0.5 text-xs font-bold ${IMP[c.importance]}`}>{t(`radar.importance.${c.importance}`)}</span>
        ) : <span className="ms-auto rounded-full bg-paper px-2.5 py-0.5 text-xs font-semibold text-slate">{t('schedule.notRated')}</span>}
      </div>
      <h3 className="mt-2 font-bold text-ink">{c.event_title}</h3>
      <p className="text-xs text-slate">{c.subject} · {c.from}</p>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate">
        <span className="flex items-center gap-1.5"><CalendarDays size={14} className="text-aui-orange" />{c.all_day ? t('schedule.allDay') : `${c.event_start}–${c.event_end}`}</span>
        {c.location && <span className="flex items-center gap-1.5"><MapPin size={14} className="text-aui-orange" />{c.location}</span>}
      </div>
      <p className="mt-2 text-sm text-ink">
        {t(`schedule.sevText.${c.severity}`, { item: itemLabel, min: gapMin })}
        {c.item.building && <span className="text-slate"> ({bLabel(c.item.building)}{c.item.room ? `, ${c.item.room}` : ''})</span>}
      </p>
      {c.importance && c.severity !== 'possible' && (
        <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-aui-orange">
          <Sparkles size={14} />{t('schedule.miss', { level: t(`schedule.levels.${c.importance}`) })}
          {c.matched?.length > 0 && <span className="font-normal text-slate">· {c.matched.map((k) => t(`radar.labels.${k}`)).join(', ')}</span>}
        </p>
      )}
    </motion.article>
  )
}

/* ---------------------------------------------------------------- weekly timetable */
function WeekGrid({ items, events, conflicts, monday, setMonday }) {
  const { t, i18n } = useTranslation()
  const days = LETTERS.map((l, i) => { const d = new Date(monday); d.setDate(d.getDate() + i); return { l, d, key: iso(d) } })
  const clashKeys = new Set(conflicts.filter((c) => c.severity === 'clash').map((c) => `${c.date}|${c.item.id}`))
  const todayKey = iso(new Date())
  const hours = Array.from({ length: DAY_END - DAY_START }, (_, i) => DAY_START + i)
  const top = (m) => ((m - DAY_START * 60) / 60) * HOUR_PX
  const shift = (n) => { const d = new Date(monday); d.setDate(d.getDate() + 7 * n); setMonday(d) }

  const evPieces = (key) => events.flatMap((ev) => {
    const s = new Date(ev.start), e = new Date(ev.end)
    const day = new Date(key + 'T00:00')
    if (day < new Date(iso(s) + 'T00:00') || day > new Date(iso(e) + 'T00:00')) return []
    if (ev.all_day) return [{ ...ev, allDayPiece: true }]
    const from = iso(s) === key ? s.getHours() * 60 + s.getMinutes() : 0
    const to = iso(e) === key ? e.getHours() * 60 + e.getMinutes() : 24 * 60
    return [{ ...ev, from, to }]
  })

  return (
    <div className="rounded-3xl border border-line bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold text-ink">{t('schedule.week', { date: monday.toLocaleDateString(locale(i18n.language), { day: 'numeric', month: 'long' }) })}</p>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => shift(-1)} className="rounded-full p-1.5 text-slate hover:bg-paper" aria-label={t('schedule.prev')}><ChevronLeft size={18} className="rtl:-scale-x-100" /></button>
          <button type="button" onClick={() => setMonday(mondayOf(new Date()))} className="rounded-full px-3 py-1 text-sm font-semibold text-aui-green hover:bg-aui-green-soft">{t('schedule.thisWeek')}</button>
          <button type="button" onClick={() => shift(1)} className="rounded-full p-1.5 text-slate hover:bg-paper" aria-label={t('schedule.next')}><ChevronRight size={18} className="rtl:-scale-x-100" /></button>
        </div>
      </div>
      <div className="mb-3 flex flex-wrap gap-4 text-xs text-slate">
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-aui-green" />{t('schedule.legendClass')}</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded border-2 border-dashed border-aui-orange bg-aui-orange/10" />{t('schedule.legendEvent')}</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-red-600" />{t('schedule.legendClash')}</span>
      </div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[620px]" style={{ gridTemplateColumns: '44px repeat(7, minmax(0, 1fr))' }}>
          <div />
          {days.map(({ l, d, key }) => (
            <div key={key} className={`border-b border-line pb-1.5 text-center text-xs font-semibold ${key === todayKey ? 'text-aui-green' : 'text-slate'}`}>
              <span className="font-mono">{l}</span> · {d.toLocaleDateString(locale(i18n.language), { day: 'numeric', month: 'short' })}
              <div className="mt-1 min-h-[20px] space-y-0.5 px-0.5">
                {evPieces(key).filter((p) => p.allDayPiece).map((p, i) => (
                  <div key={i} className="truncate rounded border border-dashed border-aui-orange bg-aui-orange/10 px-1 text-[10px] font-semibold text-aui-orange" title={p.title}>{p.title}</div>
                ))}
              </div>
            </div>
          ))}
          <div className="relative" style={{ height: hours.length * HOUR_PX }}>
            {hours.map((h) => <div key={h} className="absolute end-1 text-[10px] text-slate/60" style={{ top: (h - DAY_START) * HOUR_PX - 6 }}>{`${h}:00`}</div>)}
          </div>
          {days.map(({ l, key }) => (
            <div key={key} className={`relative border-s border-line ${key === todayKey ? 'bg-aui-green-soft/40' : ''}`} style={{ height: hours.length * HOUR_PX }}>
              {hours.map((h) => <div key={h} className="absolute inset-x-0 border-t border-line/60" style={{ top: (h - DAY_START) * HOUR_PX }} />)}
              {items.filter((it) => it.days.includes(l)).map((it) => {
                const clash = clashKeys.has(`${key}|${it.id}`)
                return (
                  <div key={it.id} title={`${it.title} ${it.start}–${it.end}`}
                    className={`absolute inset-x-1 overflow-hidden rounded-lg px-1.5 py-1 text-[11px] leading-tight text-white shadow-sm ${clash ? 'bg-red-600 ring-2 ring-red-300' : KIND_STYLE[it.kind].bg}`}
                    style={{ top: top(toMin(it.start)), height: Math.max(18, top(toMin(it.end)) - top(toMin(it.start))) }}>
                    <p className="truncate font-bold">{it.title}</p>
                    <p className="truncate opacity-85">{it.start}–{it.end}{it.room ? ` · ${it.room}` : ''}</p>
                  </div>
                )
              })}
              {evPieces(key).filter((p) => !p.allDayPiece).map((p, i) => (
                <div key={i} title={p.title}
                  className="absolute inset-x-2 overflow-hidden rounded-lg border-2 border-dashed border-aui-orange bg-aui-orange/15 px-1.5 py-1 text-[11px] font-semibold leading-tight text-aui-orange backdrop-blur-[1px]"
                  style={{ top: top(Math.max(p.from, DAY_START * 60)), height: Math.max(18, top(Math.min(p.to, DAY_END * 60)) - top(Math.max(p.from, DAY_START * 60))) }}>
                  <p className="truncate">{p.title}</p>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- page */
export default function Schedule() {
  const { t } = useTranslation()
  const bLabel = useBuildingLabel()
  const [data, setData] = useState(null)
  const [form, setForm] = useState(null) // null | 'new' | item
  const [monday, setMonday] = useState(null)

  useEffect(() => { api('/schedule').then(setData).catch(() => setData({ items: [], conflicts: [], events: [], consent: false })) }, [])

  // Start on the week of the next inbox event (so the demo shows the clashes right away).
  useEffect(() => {
    if (!data || monday) return
    const now = new Date()
    // the earliest moment of an event that is not over yet
    const upcoming = data.events
      .filter((e) => new Date(e.end) >= now)
      .map((e) => Math.max(now.getTime(), new Date(e.start).getTime()))
      .sort((a, b) => a - b)[0]
    setMonday(mondayOf(upcoming ? new Date(upcoming) : now))
  }, [data, monday])

  const remove = async (id) => setData(await api(`/schedule/${id}`, { method: 'DELETE' }))
  const counts = useMemo(() => {
    const c = { clash: 0, tight: 0, possible: 0 }
    data?.conflicts.forEach((x) => { c[x.severity]++ })
    return c
  }, [data])

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-ink sm:text-3xl"><CalendarClock size={26} className="text-aui-orange" />{t('nav.schedule')}</h1>
          <p className="mt-1 text-slate">{t('schedule.sub')}</p>
        </div>
        <button type="button" onClick={() => setForm('new')}
          className="flex items-center gap-2 rounded-xl bg-aui-green px-4 py-2.5 font-semibold text-white shadow-lg shadow-aui-green/20 transition hover:bg-aui-green-dark">
          <Plus size={18} />{t('schedule.add')}
        </button>
      </div>

      {!data ? <div className="mt-16 flex justify-center text-slate"><Loader2 className="animate-spin" /></div> : (
        <>
          {!data.consent && (
            <p className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl border border-aui-gold/50 bg-aui-gold/10 p-4 text-sm text-ink">
              <Info size={17} className="text-aui-orange" />{t('schedule.lockedHint')}
              <Link to="/radar" className="font-semibold text-aui-green underline">{t('schedule.openRadar')}</Link>
            </p>
          )}
          {data.consent && !data.rated && (
            <p className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-4 text-sm text-slate">
              <Radar size={17} className="text-aui-teal" />{t('schedule.rateHint')}
              <Link to="/radar" className="font-semibold text-aui-green underline">{t('schedule.openRadar')}</Link>
            </p>
          )}

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            {/* timetable + my schedule */}
            <div className="min-w-0 space-y-6">
              {monday && <WeekGrid items={data.items} events={data.events} conflicts={data.conflicts} monday={monday} setMonday={setMonday} />}
              <div className="rounded-3xl border border-line bg-surface p-4">
                <h2 className="mb-3 font-bold text-ink">{t('schedule.mySchedule')}</h2>
                {data.items.length === 0 ? <p className="text-sm text-slate">{t('schedule.emptySchedule')}</p> : (
                  <ul className="divide-y divide-line">
                    {data.items.map((it) => {
                      const k = KIND_STYLE[it.kind]
                      const Icon = k.icon
                      return (
                        <li key={it.id} className="flex items-center gap-3 py-2.5">
                          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${k.soft}`}><Icon size={17} /></span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-ink">{it.title}</p>
                            <p className="text-xs text-slate"><span className="font-mono font-bold text-aui-green">{it.days}</span> · {it.start}–{it.end}{it.building ? ` · ${bLabel(it.building)}` : ''}{it.room ? `, ${it.room}` : ''}</p>
                          </div>
                          <button type="button" onClick={() => setForm(it)} className="rounded-lg p-2 text-slate hover:bg-paper hover:text-aui-green" aria-label={t('schedule.edit')}><Pencil size={15} /></button>
                          <button type="button" onClick={() => remove(it.id)} className="rounded-lg p-2 text-slate hover:bg-red-50 hover:text-red-600" aria-label={t('schedule.delete')}><Trash2 size={15} /></button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </div>

            {/* conflicts */}
            <aside className="min-w-0">
              <h2 className="flex items-center gap-2 font-bold text-ink"><AlertTriangle size={18} className="text-red-600" />{t('schedule.conflictsTitle')}</h2>
              <div className="mt-2 flex gap-2 text-xs font-bold">
                {Object.entries(counts).map(([k, n]) => <span key={k} className={`rounded-full px-2.5 py-1 ${SEV[k].cls}`}>{n} · {t(`schedule.sev.${k}`)}</span>)}
              </div>
              <div className="mt-3 space-y-3">
                {data.items.length === 0 ? <p className="rounded-2xl border border-dashed border-line bg-surface p-5 text-sm text-slate">{t('schedule.emptySchedule')}</p>
                  : data.conflicts.length === 0 ? <p className="rounded-2xl border border-dashed border-aui-green/30 bg-aui-green-soft/50 p-5 text-sm text-aui-green">{t('schedule.noConflicts')}</p>
                    : data.conflicts.map((c, i) => <ConflictCard key={`${c.email_id}-${c.date}-${c.item.id}-${c.event_title}`} c={c} index={i} />)}
              </div>
            </aside>
          </div>
        </>
      )}

      <AnimatePresence>
        {form && <ItemForm initial={form === 'new' ? null : form} onClose={() => setForm(null)} onSaved={(d) => { setData(d); setForm(null) }} />}
      </AnimatePresence>
    </section>
  )
}
