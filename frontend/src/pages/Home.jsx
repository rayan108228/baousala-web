import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { motion } from 'motion/react'
import {
  ArrowUp, Clock, CalendarDays, MapPin, Sparkles, AlertTriangle, PhoneCall, Megaphone, Radar as RadarIcon, Lock,
  GraduationCap, Presentation, Users, Circle, ChevronRight,
} from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { api } from '../lib/api'
import { relativeDay } from '../lib/radar'
import CompassLogo from '../components/CompassLogo'
import { SECTIONS } from '../sections'

const LETTERS = ['U', 'M', 'T', 'W', 'R', 'F', 'S'] // JavaScript getDay(): Sunday = 0
const KIND_ICON = { class: GraduationCap, ta: Presentation, meeting: Users, other: Circle }
const ACCENTS = ['bg-aui-green', 'bg-aui-teal', 'bg-aui-orange', 'bg-aui-navy', 'bg-aui-magenta', 'bg-aui-amber', 'bg-aui-green']
const IMP = { high: 'bg-aui-orange text-white', medium: 'bg-aui-gold/40 text-aui-orange', low: 'bg-paper text-slate' }
const STATUS = { received: 'bg-slate/15 text-slate', in_progress: 'bg-aui-gold/40 text-aui-orange', resolved: 'bg-aui-green text-white', closed: 'bg-paper text-slate' }
const loc = (l) => (l === 'ar' ? 'ar-MA' : l === 'fr' ? 'fr-FR' : 'en-GB')
const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m }

function Widget({ title, icon: Icon, to, linkLabel, children, delay = 0, className = '' }) {
  return (
    <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.4 }}
      className={`flex flex-col rounded-3xl border border-line bg-surface p-5 ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold text-ink">{Icon && <Icon size={18} className="text-aui-green" />}{title}</h2>
        {to && <Link to={to} className="flex items-center gap-0.5 text-xs font-semibold text-aui-green hover:underline">{linkLabel}<ChevronRight size={14} className="rtl:-scale-x-100" /></Link>}
      </div>
      <div className="flex-1">{children}</div>
    </motion.section>
  )
}

const Skeleton = ({ lines = 3 }) => (
  <div className="space-y-2.5">{Array.from({ length: lines }).map((_, i) => <div key={i} className="h-4 animate-pulse rounded-lg bg-paper" style={{ width: `${90 - i * 15}%` }} />)}</div>
)

export default function Home() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [radar, setRadar] = useState(undefined)       // undefined = loading, null = not available
  const [schedule, setSchedule] = useState(undefined)
  const [speak, setSpeak] = useState(undefined)
  const [question, setQuestion] = useState('')

  useEffect(() => {
    if (user?.consent_outlook) api('/radar').then(setRadar).catch(() => setRadar(null)); else setRadar(null)
    api('/schedule').then(setSchedule).catch(() => setSchedule(null))
    let codes = []
    try { codes = JSON.parse(localStorage.getItem('baousala.speakup.codes')) || [] } catch { /* none */ }
    Promise.all([api('/speakup/mine'), api('/speakup/lookup', { method: 'POST', body: { codes } })])
      .then(([a, b]) => setSpeak([...a.items, ...b.items].sort((x, y) => y.id - x.id)))
      .catch(() => setSpeak([]))
  }, [user?.consent_outlook])

  const now = new Date()
  const hour = now.getHours()
  const greeting = hour < 12 ? t('dashboard.morning') : hour < 18 ? t('dashboard.afternoon') : t('dashboard.evening')
  const firstName = user?.full_name?.split(' ')[0] || ''

  const important = useMemo(() => {
    if (!radar?.items) return []
    const key = (i) => new Date(i.deadline && new Date(i.deadline) > now ? i.deadline : (i.events.find((e) => new Date(e.end) >= now)?.start || '2100-01-01')).getTime()
    return radar.items.filter((i) => i.important).sort((a, b) => key(a) - key(b))
  }, [radar]) // eslint-disable-line react-hooks/exhaustive-deps
  const nextDeadline = important.filter((i) => i.deadline && new Date(i.deadline) > now).sort((a, b) => new Date(a.deadline) - new Date(b.deadline))[0]
  const dl = nextDeadline ? relativeDay(nextDeadline.deadline, t) : null

  // Today's classes, and the next day that has classes if today is free.
  const todayLetter = LETTERS[now.getDay()]
  const nowMin = hour * 60 + now.getMinutes()
  const today = (schedule?.items || []).filter((it) => it.days.includes(todayLetter)).sort((a, b) => a.start.localeCompare(b.start))
  const nextClass = today.find((it) => toMin(it.end) > nowMin)
  let nextDay = null
  if (schedule?.items?.length && !today.length) {
    for (let d = 1; d <= 7 && !nextDay; d++) {
      const date = new Date(now); date.setDate(now.getDate() + d)
      const list = schedule.items.filter((it) => it.days.includes(LETTERS[date.getDay()])).sort((a, b) => a.start.localeCompare(b.start))
      if (list.length) nextDay = { date, first: list[0] }
    }
  }
  const clashes = (schedule?.conflicts || []).filter((c) => c.severity === 'clash')
  const latest = speak?.[0]

  const ask = (e) => {
    e.preventDefault()
    if (!question.trim()) return
    sessionStorage.setItem('baousala.ask.prefill', question.trim())
    navigate('/ask')
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* ---------- hero: greeting + quick ask ---------- */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-aui-green to-aui-green-dark px-6 py-8 text-white sm:px-10 sm:py-10">
        <div className="pointer-events-none absolute -end-16 -top-16 h-72 w-72 rounded-full bg-aui-gold/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 start-1/3 h-64 w-64 rounded-full bg-aui-teal/25 blur-3xl" />
        <div className="pointer-events-none absolute -end-10 bottom-[-40px] w-56 opacity-15 sm:w-72"><CompassLogo size="100%" angle={hour * 15} /></div>
        <p className="relative text-sm font-semibold text-aui-gold">{now.toLocaleDateString(loc(i18n.language), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <h1 className="relative mt-1 text-3xl font-bold sm:text-4xl">{greeting}{firstName && `, ${firstName}`} 👋</h1>
        <p className="relative mt-1 text-white/80">{t('dashboard.sub')}</p>

        <form onSubmit={ask} className="relative mt-6 flex max-w-2xl items-center gap-2 rounded-2xl bg-white p-1.5 shadow-xl shadow-black/10">
          <Sparkles size={18} className="ms-2 shrink-0 text-aui-gold" />
          <input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={1000} placeholder={t('dashboard.askPh')}
            className="min-w-0 flex-1 bg-transparent py-2 text-[15px] text-[#1D1D1B] outline-none placeholder:text-[#425B76]/60" />
          <button type="submit" disabled={!question.trim()} aria-label={t('ask.send')} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#1A5632] text-white disabled:opacity-40"><ArrowUp size={18} /></button>
        </form>

        <div className="relative mt-5 flex flex-wrap gap-2 text-sm">
          <span className="rounded-full bg-white/15 px-3 py-1 ring-1 ring-white/20"><b>{user?.consent_outlook ? important.length : '—'}</b> {t('dashboard.chipOpps')}</span>
          <span className="rounded-full bg-white/15 px-3 py-1 ring-1 ring-white/20"><b>{today.length}</b> {t('dashboard.chipClasses')}</span>
          <span className={`rounded-full px-3 py-1 ring-1 ${clashes.length ? 'bg-red-500/30 ring-red-200/40' : 'bg-white/15 ring-white/20'}`}><b>{clashes.length}</b> {t('dashboard.chipClashes')}</span>
        </div>
      </motion.div>

      {/* ---------- widgets ---------- */}
      <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {/* next deadline */}
        <Widget title={t('dashboard.deadline')} icon={Clock} to="/radar" linkLabel={t('dashboard.open')} delay={0.05}>
          {radar === undefined ? <Skeleton /> : !user?.consent_outlook ? (
            <p className="flex items-start gap-2 text-sm text-slate"><Lock size={15} className="mt-0.5 shrink-0" />{t('dashboard.radarLocked')}</p>
          ) : nextDeadline ? (
            <div>
              <p className={`text-4xl font-bold ${dl.days <= 2 ? 'text-red-600' : 'text-aui-orange'}`}>{dl.label}</p>
              <p className="mt-2 font-semibold leading-snug text-ink">{nextDeadline.subject}</p>
              <p className="mt-1 text-xs text-slate">{new Date(nextDeadline.deadline).toLocaleString(loc(i18n.language), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {nextDeadline.from}</p>
            </div>
          ) : <p className="text-sm text-slate">{radar?.interests?.length ? t('dashboard.noDeadline') : t('dashboard.pickInterests')}</p>}
        </Widget>

        {/* today's schedule */}
        <Widget title={t('dashboard.today')} icon={CalendarDays} to="/schedule" linkLabel={t('dashboard.open')} delay={0.1}>
          {schedule === undefined ? <Skeleton /> : !schedule?.items?.length ? (
            <p className="text-sm text-slate">{t('dashboard.noSchedule')}</p>
          ) : today.length ? (
            <ul className="space-y-2">
              {today.map((it) => {
                const Icon = KIND_ICON[it.kind] || Circle
                const past = toMin(it.end) <= nowMin
                const isNext = nextClass?.id === it.id
                return (
                  <li key={it.id} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${isNext ? 'bg-aui-green-soft ring-1 ring-aui-green/30' : 'bg-paper/70'} ${past ? 'opacity-50' : ''}`}>
                    <Icon size={16} className="shrink-0 text-aui-green" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{it.title}</p>
                      <p className="text-xs text-slate" dir="ltr">{it.start}–{it.end}{it.building ? ` · ${it.building}${it.room ? '/' + it.room : ''}` : ''}</p>
                    </div>
                    {isNext && <span className="rounded-full bg-aui-green px-2 py-0.5 text-[10px] font-bold text-white">{t('dashboard.next')}</span>}
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="text-sm text-slate">
              <p>{t('dashboard.freeToday')}</p>
              {nextDay && <p className="mt-2 rounded-xl bg-paper/70 px-3 py-2"><b className="text-ink">{nextDay.date.toLocaleDateString(loc(i18n.language), { weekday: 'long' })}</b> · {nextDay.first.start} · {nextDay.first.title}</p>}
            </div>
          )}
          {clashes.length > 0 && (
            <Link to="/schedule" className="mt-3 flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
              <AlertTriangle size={15} />{t('dashboard.clashWarn', { n: clashes.length, event: clashes[0].event_title })}
            </Link>
          )}
        </Widget>

        {/* emergency */}
        <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.4 }}
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-red-600 to-red-800 p-5 text-white">
          <div className="pointer-events-none absolute -end-8 -top-8 h-32 w-32 rounded-full bg-white/10 blur-xl" />
          <h2 className="relative font-bold">{t('dashboard.emergency')}</h2>
          <p className="relative mt-1 text-sm text-white/85">{t('dashboard.emergencySub')}</p>
          <a href="tel:0535862222" className="relative mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-lg font-bold text-red-600 shadow-lg" dir="ltr">
            <PhoneCall size={19} />05 35 86 22 22
          </a>
          <p className="relative mt-2 text-xs text-white/80">Ext 2222 · <Link to="/safety" className="underline">{t('dashboard.safetyLink')}</Link></p>
        </motion.section>

        {/* opportunities */}
        <Widget title={t('dashboard.opps')} icon={RadarIcon} to="/radar" linkLabel={t('dashboard.seeAll')} delay={0.2} className="lg:col-span-2">
          {radar === undefined ? <Skeleton lines={4} /> : !user?.consent_outlook ? (
            <p className="flex items-start gap-2 text-sm text-slate"><Lock size={15} className="mt-0.5 shrink-0" />{t('dashboard.radarLocked')}</p>
          ) : important.length ? (
            <ul className="grid gap-2 sm:grid-cols-2">
              {important.slice(0, 4).map((i) => {
                const d = relativeDay(i.deadline, t)
                const ev = i.events.find((e) => new Date(e.end) >= now) || i.events[0]
                return (
                  <li key={i.id}>
                    <Link to="/radar" className="block h-full rounded-2xl border border-line p-3 transition hover:border-aui-green/40 hover:shadow-md">
                      <div className="flex items-center gap-2">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${IMP[i.importance]}`}>{t(`radar.importance.${i.importance}`)}</span>
                        {d && !d.past && <span className="text-[11px] font-semibold text-aui-orange">{d.label}</span>}
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-sm font-semibold leading-snug text-ink">{i.subject}</p>
                      {ev && <p className="mt-1 flex items-center gap-1 truncate text-xs text-slate"><MapPin size={11} />{ev.location}</p>}
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : <p className="text-sm text-slate">{radar?.interests?.length ? t('dashboard.noOpps') : t('dashboard.pickInterests')}</p>}
        </Widget>

        {/* speak up */}
        <Widget title={t('dashboard.speak')} icon={Megaphone} to="/speak-up" linkLabel={t('dashboard.open')} delay={0.25}>
          {speak === undefined ? <Skeleton /> : latest ? (
            <div>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS[latest.status]}`}>{t(`speakup.status.${latest.status}`)}</span>
              <p className="mt-2 line-clamp-2 text-sm text-ink">{latest.text}</p>
              <p className={`mt-2 rounded-xl px-3 py-2 text-xs ${latest.response ? 'bg-aui-green-soft text-aui-green-dark dark:text-[#8FDCAE]' : 'bg-paper text-slate'}`}>
                <b>{t('speakup.response')}:</b> {latest.response || t('speakup.noResponse')}
              </p>
            </div>
          ) : (
            <div className="text-sm text-slate">
              <p>{t('dashboard.speakEmpty')}</p>
              <Link to="/speak-up" className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-aui-green px-3 py-2 font-semibold text-white">{t('speakup.tabs.report')}</Link>
            </div>
          )}
        </Widget>
      </div>

      {/* ---------- shortcuts ---------- */}
      <h2 className="mt-8 text-sm font-bold uppercase tracking-[0.15em] text-slate/70">{t('dashboard.shortcuts')}</h2>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {SECTIONS.filter((s) => s.key !== 'home').map((s, i) => {
          const Icon = s.icon
          return (
            <motion.div key={s.key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + 0.03 * i }}>
              <Link to={s.path} className="group flex h-full flex-col items-center gap-2 rounded-2xl border border-line bg-surface p-4 text-center transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-aui-green/5">
                <span className={`grid h-11 w-11 place-items-center rounded-xl text-white transition group-hover:scale-110 ${ACCENTS[i]}`}><Icon size={21} /></span>
                <span className="text-sm font-semibold text-ink">{t(`nav.${s.key}`)}</span>
              </Link>
            </motion.div>
          )
        })}
      </div>
    </section>
  )
}
