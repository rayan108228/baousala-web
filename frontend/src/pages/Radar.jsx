import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import {
  Radar as RadarIcon, Lock, Check, Plane, BriefcaseBusiness, Rocket, Code2, Trophy, Cpu, Bot, BookOpenCheck, FlaskConical, Users,
  HeartHandshake, Dumbbell, Palette, Award, Coins, House, HeartPulse, Flag, Mic, Library, Sparkles, Bell, BellRing, Inbox,
  CalendarDays, MapPin, Clock, ChevronDown, Loader2, Pencil, AlertTriangle, Info,
} from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../auth/AuthContext'
import { refreshRadarSummary, relativeDay } from '../lib/radar'

const ICONS = {
  exchange: Plane, internships: BriefcaseBusiness, entrepreneurship: Rocket, hackathons: Code2, competitions: Trophy, ai_tech: Cpu,
  robotics: Bot, academic_support: BookOpenCheck, research: FlaskConical, clubs: Users, volunteering: HeartHandshake, sports: Dumbbell,
  arts_culture: Palette, workshops: Award, scholarships: Coins, housing_deadlines: House, wellness: HeartPulse, leadership: Flag,
  talks: Mic, library: Library, other: Sparkles,
}
const IMPORTANCE = {
  high: 'bg-aui-orange text-white',
  medium: 'bg-aui-gold/40 text-aui-orange',
  low: 'bg-paper text-slate',
}

function fmtDate(iso, lang, withTime = true) {
  const d = new Date(iso)
  const locale = lang === 'ar' ? 'ar-MA' : lang === 'fr' ? 'fr-FR' : 'en-GB'
  return d.toLocaleString(locale, { weekday: 'short', day: 'numeric', month: 'short', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) })
}

/* ---------------------------------------------------------------- locked */
function Locked() {
  const { t } = useTranslation()
  const { setUser } = useAuth()
  const [busy, setBusy] = useState(false)
  const allow = async () => {
    setBusy(true)
    try { const { user } = await api('/auth/consent', { method: 'POST', body: { outlook: true } }); setUser(user) } finally { setBusy(false) }
  }
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mx-auto mt-10 max-w-lg rounded-3xl border border-line bg-surface p-8 text-center shadow-sm">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-paper text-slate"><Lock size={30} /></span>
      <h2 className="mt-5 text-2xl font-bold text-ink">{t('radar.locked.title')}</h2>
      <p className="mt-2 text-slate">{t('radar.locked.body')}</p>
      <button type="button" onClick={allow} disabled={busy}
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-aui-green px-5 py-3 font-semibold text-white shadow-lg shadow-aui-green/20 transition hover:bg-aui-green-dark disabled:opacity-50">
        {busy && <Loader2 size={18} className="animate-spin" />}{t('radar.locked.button')}
      </button>
      <p className="mt-3 text-xs text-slate/70">{t('radar.locked.note')}</p>
    </motion.div>
  )
}

/* ---------------------------------------------------------------- interest picker */
function InterestPicker({ options, initial, initialOther, onSave, onCancel, busy }) {
  const { t } = useTranslation()
  const [picked, setPicked] = useState(new Set(initial))
  const [other, setOther] = useState(initialOther)
  const [otherOn, setOtherOn] = useState(!!initialOther)
  const toggle = (k) => setPicked((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n })

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-3xl border border-line bg-surface p-6 shadow-sm sm:p-8">
      <h2 className="text-2xl font-bold text-ink">{t('radar.pickTitle')}</h2>
      <p className="mt-1 text-slate">{t('radar.pickSub')}</p>
      <div className="mt-6 flex flex-wrap gap-2.5">
        {options.map((k) => {
          const Icon = ICONS[k] || Sparkles
          const on = picked.has(k)
          return (
            <motion.button key={k} type="button" onClick={() => toggle(k)} whileTap={{ scale: 0.96 }} aria-pressed={on}
              className={`flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-semibold transition ${on ? 'border-aui-green bg-aui-green text-white shadow-md shadow-aui-green/20' : 'border-line bg-surface text-slate hover:border-aui-green/40 hover:text-aui-green'}`}>
              {on ? <Check size={16} /> : <Icon size={16} />}{t(`radar.labels.${k}`)}
            </motion.button>
          )
        })}
        <motion.button type="button" onClick={() => setOtherOn((o) => !o)} whileTap={{ scale: 0.96 }} aria-pressed={otherOn}
          className={`flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-semibold transition ${otherOn ? 'border-aui-teal bg-aui-teal text-white' : 'border-dashed border-slate/40 bg-surface text-slate hover:text-aui-teal'}`}>
          <Sparkles size={16} />{t('radar.labels.other')}
        </motion.button>
      </div>
      <AnimatePresence>
        {otherOn && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <input value={other} onChange={(e) => setOther(e.target.value)} maxLength={120} placeholder={t('radar.otherPlaceholder')}
              className="mt-4 w-full rounded-xl border border-line px-4 py-3 outline-none transition focus:border-aui-teal focus:ring-4 focus:ring-aui-teal/10" />
          </motion.div>
        )}
      </AnimatePresence>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        {onCancel && <button type="button" onClick={onCancel} className="rounded-xl px-4 py-2.5 font-semibold text-slate hover:bg-paper">{t('radar.cancel')}</button>}
        <button type="button" disabled={busy || (picked.size === 0 && !(otherOn && other.trim()))}
          onClick={() => onSave([...picked], otherOn ? other.trim() : '')}
          className="flex items-center gap-2 rounded-xl bg-aui-green px-5 py-2.5 font-semibold text-white shadow-lg shadow-aui-green/20 transition hover:bg-aui-green-dark disabled:opacity-50">
          {busy && <Loader2 size={18} className="animate-spin" />}{busy ? t('radar.analyzing') : t('radar.save')}
        </button>
      </div>
    </motion.div>
  )
}

/* ---------------------------------------------------------------- one email card */
function EmailCard({ item, index }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const [open, setOpen] = useState(false)
  const dl = relativeDay(item.deadline, t)
  const nextEvent = item.events.find((e) => new Date(e.end) >= new Date()) || item.events[0]

  return (
    <motion.article layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 * index }}
      className={`relative overflow-hidden rounded-2xl border bg-surface p-5 transition hover:shadow-lg hover:shadow-aui-green/5 ${item.important ? 'border-aui-green/25' : 'border-line'}`}>
      {item.important && <span className="absolute inset-y-0 start-0 w-1 bg-gradient-to-b from-aui-gold to-aui-orange" />}
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${IMPORTANCE[item.importance]}`}>{t(`radar.importance.${item.importance}`)}</span>
        {item.important && !item.seen && <span className="rounded-full bg-aui-green px-2 py-0.5 text-[11px] font-bold text-white">{t('radar.new')}</span>}
        {item.matched.map((k) => {
          const Icon = ICONS[k] || Sparkles
          return <span key={k} className="flex items-center gap-1 rounded-full bg-aui-green-soft px-2 py-0.5 text-[11px] font-semibold text-aui-green"><Icon size={12} />{t(`radar.labels.${k}`)}</span>
        })}
        {dl && (
          <span className={`ms-auto flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${dl.past ? 'bg-paper text-slate' : dl.days <= 2 ? 'bg-red-50 text-red-600' : 'bg-aui-gold/25 text-aui-orange'}`}>
            <Clock size={12} />{t('radar.deadline')}: {dl.label}
          </span>
        )}
      </div>

      <h3 className="mt-3 text-lg font-bold leading-snug text-ink">{item.subject}</h3>
      <p className="mt-0.5 text-xs text-slate">{t('radar.from')} <span className="font-semibold">{item.from}</span> · <span dir="ltr">{item.from_email}</span></p>
      {item.summary && <p className="mt-2 text-[15px] leading-relaxed text-slate">{item.summary[lang] || item.summary.en}</p>}

      {item.important && item.why && (
        <p className="mt-3 flex gap-2 rounded-xl bg-aui-green-soft/70 px-3 py-2 text-sm text-aui-green-dark">
          <Sparkles size={16} className="mt-0.5 shrink-0 text-aui-green" /><span><b>{t('radar.why')}:</b> {item.why[lang] || item.why.en}</span>
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate">
        {nextEvent && (
          <span className="flex items-center gap-1.5"><CalendarDays size={15} className="text-aui-teal" />
            {nextEvent.all_day ? `${fmtDate(nextEvent.start, lang, false)} · ${t('radar.allDay')}` : fmtDate(nextEvent.start, lang)}
            {item.events.length > 1 && <span className="text-xs text-slate/70">(+{item.events.length - 1})</span>}
          </span>
        )}
        {nextEvent?.location && <span className="flex items-center gap-1.5"><MapPin size={15} className="text-aui-teal" />{nextEvent.location}</span>}
        {item.deadline && <span className="flex items-center gap-1.5"><Clock size={15} className="text-aui-orange" />{fmtDate(item.deadline, lang)}</span>}
      </div>

      <button type="button" onClick={() => setOpen((o) => !o)} className="mt-3 flex items-center gap-1 text-sm font-semibold text-aui-green hover:underline">
        {open ? t('radar.readLess') : t('radar.readMore')}<ChevronDown size={15} className={`transition ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div dir="ltr" className="mt-3 whitespace-pre-line rounded-xl border border-line bg-paper/60 p-4 text-start text-sm leading-relaxed text-ink">{item.body}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  )
}

/* ---------------------------------------------------------------- page */
export default function Radar() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [options, setOptions] = useState([])
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [perm, setPerm] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported')
  const consent = user?.consent_outlook

  useEffect(() => {
    if (!consent) return
    api('/radar/options').then((d) => setOptions(d.interests)).catch(() => {})
    api('/radar').then(setData).catch((e) => setError(e.detail?.code || 'generic'))
  }, [consent])

  const important = useMemo(() => {
    if (!data) return []
    const key = (i) => new Date(i.deadline && new Date(i.deadline) > new Date() ? i.deadline : (i.events.find((e) => new Date(e.end) >= new Date())?.start || '2100-01-01')).getTime()
    const rank = { high: 0, medium: 1, low: 2 }
    return data.items.filter((i) => i.important).sort((a, b) => key(a) - key(b) || rank[a.importance] - rank[b.importance])
  }, [data])
  const others = data ? data.items.filter((i) => !i.important) : []

  // Mark the important emails as seen once they are shown (clears the bell).
  useEffect(() => {
    const ids = important.filter((i) => !i.seen).map((i) => i.id)
    if (!ids.length) return
    const timer = setTimeout(() => api('/radar/seen', { method: 'POST', body: { ids } }).then(() => refreshRadarSummary()).catch(() => {}), 2500)
    return () => clearTimeout(timer)
  }, [important])

  const save = async (interests, other) => {
    setBusy(true)
    try {
      const d = await api('/radar/interests', { method: 'PUT', body: { interests, other } })
      setData(d); setEditing(false)
      refreshRadarSummary((n) => t('radar.notif.title', { count: n, n }))
    } catch (e) { setError(e.detail?.code || 'generic') } finally { setBusy(false) }
  }

  const askNotify = async () => {
    if (perm === 'unsupported') return
    setPerm(await Notification.requestPermission())
  }

  const nextDeadline = important.map((i) => i.deadline).filter((d) => d && new Date(d) > new Date()).sort()[0]
  const nd = relativeDay(nextDeadline, t)
  const needsPick = data && data.interests.length === 0 && !data.other

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-ink sm:text-3xl"><RadarIcon size={26} className="text-aui-teal" />{t('nav.radar')}</h1>
          <p className="mt-1 text-slate">{t('radar.sub')}</p>
        </div>
        {consent && data && !needsPick && !editing && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={askNotify} disabled={perm === 'granted' || perm === 'denied'}
              className={`flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-semibold transition ${perm === 'granted' ? 'border-aui-green/30 bg-aui-green-soft text-aui-green' : 'border-line bg-surface text-slate hover:text-aui-green'}`}
              title={perm === 'denied' ? t('radar.notifyBlocked') : undefined}>
              {perm === 'granted' ? <BellRing size={16} /> : <Bell size={16} />}
              {perm === 'granted' ? t('radar.notifyOnDone') : perm === 'denied' ? t('radar.notifyBlocked') : t('radar.notifyOn')}
            </button>
            <button type="button" onClick={() => setEditing(true)} className="flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-2 text-sm font-semibold text-slate transition hover:text-aui-green">
              <Pencil size={15} />{t('radar.editInterests')}
            </button>
          </div>
        )}
      </div>

      {!consent ? <Locked /> : error ? (
        <p className="mt-8 flex items-center gap-2 rounded-xl bg-red-50 p-4 text-red-700"><AlertTriangle size={18} />{t('ask.errors.generic')}</p>
      ) : !data ? (
        <div className="mt-16 flex justify-center text-slate"><Loader2 className="animate-spin" /></div>
      ) : needsPick || editing ? (
        <div className="mt-8">
          <InterestPicker options={options} initial={data.interests} initialOther={data.other} busy={busy} onSave={save} onCancel={editing ? () => setEditing(false) : null} />
        </div>
      ) : (
        <>
          {/* inbox + stats */}
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4 sm:col-span-1" title={t('radar.inboxTip')}>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-aui-teal/10 text-aui-teal"><Inbox size={20} /></span>
              <div><p className="text-sm font-bold text-ink">{t('radar.inbox')}</p><p className="text-xs text-slate">{t('radar.inboxTip')}</p></div>
            </div>
            <div className="rounded-2xl bg-aui-green p-4 text-white">
              <p className="text-3xl font-bold">{important.length}<span className="text-lg text-white/60"> / {data.items.length}</span></p>
              <p className="text-sm text-white/80">{t('radar.stats.important')}</p>
            </div>
            <div className="rounded-2xl border border-line bg-surface p-4">
              <p className="text-3xl font-bold text-aui-orange">{nd ? nd.label : '—'}</p>
              <p className="text-sm text-slate">{nd ? t('radar.stats.deadline') : t('radar.stats.none')}</p>
            </div>
          </div>

          {data.engine === 'keywords' && <p className="mt-3 flex items-center gap-2 text-sm text-slate"><Info size={15} />{t('radar.keywordsNote')}</p>}

          <h2 className="mt-8 flex items-center gap-2 text-lg font-bold text-ink"><Sparkles size={18} className="text-aui-gold" />{t('radar.importantTitle')}</h2>
          <div className="mt-3 space-y-3">
            {important.length ? important.map((i, n) => <EmailCard key={i.id} item={i} index={n} />)
              : <p className="rounded-2xl border border-dashed border-line bg-surface p-6 text-center text-slate">{t('radar.noImportant')}</p>}
          </div>

          {others.length > 0 && (
            <>
              <h2 className="mt-10 text-lg font-bold text-ink">{t('radar.otherTitle')}</h2>
              <div className="mt-3 space-y-3 opacity-90">{others.map((i, n) => <EmailCard key={i.id} item={i} index={n} />)}</div>
            </>
          )}
        </>
      )}
    </section>
  )
}
