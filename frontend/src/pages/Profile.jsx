import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import {
  UserRound, ShieldCheck, Lock, Settings2, Link2, Check, Loader2, AlertCircle, Monitor, Smartphone, LogOut, Download, Trash2,
  Mail, Building2, CalendarDays, Bell, BellRing, Globe, Eye, EyeOff, HeartPulse, Radar, Sun, Moon, Laptop,
} from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../auth/AuthContext'
import { passwordProblems } from '../lib/password'
import { LANGUAGES } from '../i18n'
import { useTheme } from '../lib/theme'

const NAV = [
  { k: 'personal', icon: UserRound }, { k: 'security', icon: ShieldCheck }, { k: 'privacy', icon: Lock },
  { k: 'prefs', icon: Settings2 }, { k: 'connected', icon: Link2 },
]
const input = 'w-full rounded-xl border border-line bg-surface px-3 py-2.5 outline-none transition focus:border-aui-green focus:ring-4 focus:ring-aui-green/10'
const locale = (l) => (l === 'ar' ? 'ar-MA' : l === 'fr' ? 'fr-FR' : 'en-GB')

function Card({ title, children, danger }) {
  return (
    <div className={`rounded-3xl border bg-surface p-5 sm:p-6 ${danger ? 'border-red-200' : 'border-line'}`}>
      {title && <h3 className={`mb-4 text-lg font-bold ${danger ? 'text-red-700' : 'text-ink'}`}>{title}</h3>}
      {children}
    </div>
  )
}

function Row({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3 border-b border-line py-3 last:border-0">
      <Icon size={18} className="shrink-0 text-slate/60" />
      <span className="w-36 shrink-0 text-sm text-slate">{label}</span>
      <span className="min-w-0 truncate font-medium text-ink">{value}</span>
    </div>
  )
}

function PwInput({ value, onChange, autoComplete }) {
  const [show, setShow] = useState(false)
  return (
    <div className="flex items-center rounded-xl border border-line bg-surface px-3 focus-within:border-aui-green focus-within:ring-4 focus-within:ring-aui-green/10">
      <input type={show ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={autoComplete} maxLength={120} className="w-full bg-transparent py-2.5 outline-none" />
      <button type="button" onClick={() => setShow((s) => !s)} className="p-1 text-slate/60 hover:text-aui-green">{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
    </div>
  )
}

/* ---------------------------------------------------------------- sections */
function Personal({ user, setUser }) {
  const { t, i18n } = useTranslation()
  const [name, setName] = useState(user.full_name)
  const [state, setState] = useState(null)
  const officeName = user.office === 'admin' ? t('login.admin') : user.office
  const save = async () => {
    setState('busy')
    try { const d = await api('/profile', { method: 'PATCH', body: { full_name: name, language: i18n.language } }); setUser(d.user); setState('saved') } catch { setState('error') }
  }
  const initials = user.full_name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('')
  return (
    <div className="space-y-5">
      <Card>
        <div className="flex items-center gap-4">
          <span className="grid h-20 w-20 place-items-center rounded-full bg-aui-green text-2xl font-bold text-white ring-4 ring-aui-gold/50">{initials}</span>
          <div className="min-w-0">
            <p className="truncate text-xl font-bold text-ink">{user.full_name}</p>
            <p className="truncate text-slate" dir="ltr">{user.email}</p>
          </div>
        </div>
      </Card>
      <Card title={t('profile.personal.title')}>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold text-ink">{t('profile.personal.name')}</span>
          <div className="flex gap-2">
            <input value={name} onChange={(e) => { setName(e.target.value); setState(null) }} maxLength={80} className={input} />
            <button type="button" onClick={save} disabled={state === 'busy' || name.trim().length < 2 || name === user.full_name}
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-aui-green px-4 font-semibold text-white disabled:opacity-50">
              {state === 'busy' ? <Loader2 size={16} className="animate-spin" /> : state === 'saved' ? <Check size={16} /> : null}{state === 'saved' ? t('profile.personal.saved') : t('profile.personal.save')}
            </button>
          </div>
        </label>
        <div className="mt-4">
          <Row icon={Mail} label={t('profile.personal.email')} value={<span dir="ltr">{user.email}</span>} />
          <Row icon={UserRound} label={t('profile.personal.role')} value={t(`nav.roles.${user.role}`)} />
          {user.role === 'staff' && <Row icon={Building2} label={t('profile.personal.office')} value={officeName} />}
          <Row icon={CalendarDays} label={t('profile.personal.memberSince')} value={user.created_at ? new Date(user.created_at.replace(' ', 'T') + 'Z').toLocaleDateString(locale(i18n.language), { day: 'numeric', month: 'long', year: 'numeric' }) : '—'} />
        </div>
        <p className="mt-2 text-xs text-slate/70">{t('profile.personal.emailNote')}</p>
      </Card>
    </div>
  )
}

function Security({ user }) {
  const { t, i18n } = useTranslation()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [state, setState] = useState(null)
  const [error, setError] = useState(null)
  const [sessions, setSessions] = useState(null)
  const [signedOut, setSignedOut] = useState(null)
  const problems = useMemo(() => {
    const p = next ? passwordProblems(next, user.email, user.full_name) : []
    if (next && next === current) p.push('same')
    return p
  }, [next, current, user])
  const loadSessions = () => api('/profile/sessions').then((d) => setSessions(d.sessions)).catch(() => setSessions([]))
  useEffect(() => { loadSessions() }, [])

  const change = async (e) => {
    e.preventDefault()
    setState('busy'); setError(null)
    try {
      await api('/profile/password', { method: 'POST', body: { current, new: next } })
      setState('done'); setCurrent(''); setNext(''); setConfirm(''); loadSessions()
    } catch (err) {
      setState(null)
      setError(err.detail?.code === 'badCurrent' ? t('profile.security.badCurrent') : err.detail?.code === 'tooMany' ? t('login.errors.tooMany', { min: Math.ceil((err.detail.wait || 60) / 60) }) : t('login.errors.password'))
    }
  }
  const others = async () => { const d = await api('/profile/sessions/logout-others', { method: 'POST' }); setSignedOut(d.signed_out); loadSessions() }

  return (
    <div className="space-y-5">
      <Card title={t('profile.security.password')}>
        {user.provider !== 'password' ? <p className="text-slate">{t('profile.security.msNote')}</p> : (
          <form onSubmit={change} className="space-y-3">
            <label className="block"><span className="mb-1.5 block text-sm font-semibold text-ink">{t('profile.security.current')}</span><PwInput value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-semibold text-ink">{t('profile.security.new')}</span><PwInput value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" /></label>
            {problems.map((p) => <p key={p} className="flex items-center gap-1.5 text-[13px] font-medium text-red-600"><AlertCircle size={14} />{p === 'same' ? t('profile.security.same') : t(`login.rules.${p}`)}</p>)}
            <label className="block"><span className="mb-1.5 block text-sm font-semibold text-ink">{t('profile.security.confirm')}</span><PwInput value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" /></label>
            {confirm && confirm !== next && <p className="flex items-center gap-1.5 text-[13px] font-medium text-red-600"><AlertCircle size={14} />{t('login.rules.mismatch')}</p>}
            {error && <p className="text-sm font-medium text-red-600" role="alert">{error}</p>}
            {state === 'done' && <p className="flex items-center gap-1.5 text-sm font-semibold text-aui-green"><Check size={16} />{t('profile.security.changed')}</p>}
            <button type="submit" disabled={state === 'busy' || !current || !next || problems.length > 0 || confirm !== next}
              className="flex items-center gap-2 rounded-xl bg-aui-green px-5 py-2.5 font-semibold text-white disabled:opacity-50">
              {state === 'busy' && <Loader2 size={16} className="animate-spin" />}{t('profile.security.change')}
            </button>
          </form>
        )}
      </Card>
      <Card title={t('profile.security.devices')}>
        <p className="-mt-2 mb-3 text-sm text-slate">{t('profile.security.devicesSub')}</p>
        {!sessions ? <Loader2 className="animate-spin text-slate" /> : (
          <ul className="divide-y divide-line">
            {sessions.map((s, i) => {
              const Icon = /iphone|android|ipad/i.test(s.device) ? Smartphone : Monitor
              return (
                <li key={i} className="flex items-center gap-3 py-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-paper text-slate"><Icon size={18} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">{s.device}{s.current && <span className="ms-2 rounded-full bg-aui-green-soft px-2 py-0.5 text-[11px] font-bold text-aui-green">{t('profile.security.thisDevice')}</span>}</p>
                    <p className="text-xs text-slate">{t('profile.security.since', { date: new Date(s.created_at.replace(' ', 'T') + 'Z').toLocaleString(locale(i18n.language), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) })}</p>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        {sessions && sessions.length > 1 && (
          <button type="button" onClick={others} className="mt-3 flex items-center gap-2 rounded-xl border border-line px-4 py-2 text-sm font-semibold text-slate hover:text-red-600"><LogOut size={15} className="rtl:-scale-x-100" />{t('profile.security.signOutOthers')}</button>
        )}
        {sessions && sessions.length <= 1 && <p className="mt-2 text-sm text-slate/70">{t('profile.security.none')}</p>}
        {signedOut !== null && <p className="mt-2 text-sm font-semibold text-aui-green">{t('profile.security.signedOut', { n: signedOut })}</p>}
      </Card>
    </div>
  )
}

function Privacy({ user, setUser }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [delOpen, setDelOpen] = useState(false)
  const [confirm, setConfirm] = useState('')
  const [pw, setPw] = useState('')
  const [error, setError] = useState(null)

  const setOutlook = async (on) => {
    setBusy(true)
    try { const d = await api('/auth/consent', { method: 'POST', body: { outlook: on } }); setUser(d.user) } finally { setBusy(false) }
  }
  const download = async () => {
    const res = await fetch('/api/profile/export', { credentials: 'include' })
    const blob = await res.blob()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = 'baousala-my-data.json'; a.click()
    URL.revokeObjectURL(a.href)
  }
  const del = async () => {
    setError(null)
    if (confirm.trim() !== 'DELETE') { setError(t('profile.privacy.confirmError')); return }
    setBusy(true)
    try {
      await api('/profile', { method: 'DELETE', body: { password: pw, confirm } })
      localStorage.removeItem('baousala.speakup.codes')
      navigate('/', { replace: true }); setUser(null)
    } catch (err) { setError(err.detail?.code === 'badCurrent' ? t('profile.security.badCurrent') : t('feedbackPage.errors.generic')) } finally { setBusy(false) }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-3xl bg-aui-green-dark p-5 text-white">
        <p className="text-lg font-bold">{t('profile.privacy.promise')}</p>
        <p className="mt-1 flex items-center gap-2 text-sm text-white/80"><HeartPulse size={15} />{t('profile.privacy.noHealth')}</p>
      </div>
      <Card title={t('profile.privacy.outlook')}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-slate">{user.consent_outlook ? t('profile.privacy.outlookOn') : t('profile.privacy.outlookOff')}</p>
          <button type="button" role="switch" aria-checked={!!user.consent_outlook} onClick={() => setOutlook(!user.consent_outlook)} disabled={busy}
            className={`relative h-7 w-12 shrink-0 rounded-full transition ${user.consent_outlook ? 'bg-aui-green' : 'bg-slate/30'}`}>
            <motion.span layout className={`absolute top-1 h-5 w-5 rounded-full bg-surface shadow ${user.consent_outlook ? 'end-1' : 'start-1'}`} />
          </button>
        </div>
      </Card>
      <Card title={t('profile.privacy.download')}>
        <p className="mb-3 text-slate">{t('profile.privacy.downloadSub')}</p>
        <button type="button" onClick={download} className="flex items-center gap-2 rounded-xl border border-aui-green/30 px-4 py-2.5 font-semibold text-aui-green hover:bg-aui-green-soft"><Download size={16} />{t('profile.privacy.downloadBtn')}</button>
      </Card>
      <Card title={t('profile.privacy.delete')} danger>
        <p className="mb-3 text-slate">{t('profile.privacy.deleteSub')}</p>
        <AnimatePresence initial={false}>
          {!delOpen ? (
            <button type="button" onClick={() => setDelOpen(true)} className="flex items-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 font-semibold text-red-600 hover:bg-red-50"><Trash2 size={16} />{t('profile.privacy.deleteBtn')}</button>
          ) : (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="space-y-3 overflow-hidden">
              <label className="block"><span className="mb-1.5 block text-sm font-semibold text-ink">{t('profile.privacy.deleteConfirm')}</span><input value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input} dir="ltr" /></label>
              {user.provider === 'password' && <label className="block"><span className="mb-1.5 block text-sm font-semibold text-ink">{t('profile.privacy.deletePw')}</span><PwInput value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" /></label>}
              {error && <p className="text-sm font-medium text-red-600" role="alert">{error}</p>}
              <div className="flex gap-2">
                <button type="button" onClick={() => { setDelOpen(false); setConfirm(''); setPw(''); setError(null) }} className="rounded-xl px-4 py-2.5 font-semibold text-slate hover:bg-paper">{t('profile.privacy.cancel')}</button>
                <button type="button" onClick={del} disabled={busy || !confirm || (user.provider === 'password' && !pw)} className="flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 font-semibold text-white disabled:opacity-50">
                  {busy && <Loader2 size={16} className="animate-spin" />}{t('profile.privacy.deleteFinal')}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
    </div>
  )
}

function Prefs({ user, setUser }) {
  const { t, i18n } = useTranslation()
  const [perm, setPerm] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported')
  const [interests, setInterests] = useState(null)
  useEffect(() => { if (user.consent_outlook) api('/radar').then((d) => setInterests(d)).catch(() => {}) }, [user.consent_outlook])
  const setLang = async (code) => {
    i18n.changeLanguage(code)
    try { const d = await api('/profile', { method: 'PATCH', body: { full_name: user.full_name, language: code } }); setUser(d.user) } catch { /* the website language still changes */ }
  }
  return (
    <div className="space-y-5">
      <Card title={t('profile.prefs.language')}>
        <p className="-mt-2 mb-3 text-sm text-slate">{t('profile.prefs.languageSub')}</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {LANGUAGES.map((l) => (
            <button key={l.code} type="button" onClick={() => setLang(l.code)} aria-pressed={i18n.language === l.code}
              className={`flex items-center justify-between rounded-xl border-2 px-4 py-3 font-semibold transition ${i18n.language === l.code ? 'border-aui-green bg-aui-green-soft text-aui-green' : 'border-line text-ink hover:border-aui-green/40'}`}
              style={{ fontFamily: l.code === 'ar' ? 'var(--font-arabic)' : 'var(--font-sans)' }}>
              <span className="flex items-center gap-2"><Globe size={16} />{l.label}</span>{i18n.language === l.code && <Check size={16} />}
            </button>
          ))}
        </div>
      </Card>
      <ThemeCard />
      <Card title={t('profile.prefs.notifications')}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-slate">{perm === 'granted' ? <BellRing size={16} className="text-aui-green" /> : <Bell size={16} />}
            {perm === 'granted' ? t('profile.prefs.notifOn') : perm === 'denied' ? t('profile.prefs.notifBlocked') : t('profile.prefs.notifOff')}</p>
          {perm === 'default' && <button type="button" onClick={async () => setPerm(await Notification.requestPermission())} className="rounded-xl bg-aui-green px-4 py-2 text-sm font-semibold text-white">{t('profile.prefs.enable')}</button>}
        </div>
      </Card>
      {user.consent_outlook && (
        <Card title={t('profile.prefs.interests')}>
          <div className="flex flex-wrap gap-1.5">
            {(interests?.interests || []).map((k) => <span key={k} className="rounded-full bg-aui-green-soft px-3 py-1 text-sm font-semibold text-aui-green">{t(`radar.labels.${k}`)}</span>)}
            {interests?.other && <span className="rounded-full bg-aui-teal/10 px-3 py-1 text-sm font-semibold text-aui-teal">{interests.other}</span>}
          </div>
          <Link to="/radar" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-aui-green hover:underline"><Radar size={15} />{t('profile.prefs.editInterests')}</Link>
        </Card>
      )}
    </div>
  )
}

function ThemeCard() {
  const { t } = useTranslation()
  const { choice, setChoice } = useTheme()
  const opts = [['light', Sun], ['dark', Moon], ['system', Laptop]]
  return (
    <Card title={t('theme.title')}>
      <div className="grid gap-2 sm:grid-cols-3">
        {opts.map(([k, Icon]) => (
          <button key={k} type="button" onClick={() => setChoice(k)} aria-pressed={choice === k}
            className={`flex items-center justify-between rounded-xl border-2 px-4 py-3 font-semibold transition ${choice === k ? 'border-aui-green bg-aui-green-soft text-aui-green' : 'border-line text-ink hover:border-aui-green/40'}`}>
            <span className="flex items-center gap-2"><Icon size={16} />{t(`theme.${k}`)}</span>{choice === k && <Check size={16} />}
          </button>
        ))}
      </div>
    </Card>
  )
}

function Connected({ user }) {
  const { t } = useTranslation()
  return (
    <Card title={t('profile.connected.title')}>
      <Row icon={Lock} label={t('profile.connected.provider')} value={user.provider === 'password' ? t('profile.connected.passwordProvider') : t('profile.connected.microsoftProvider')} />
      <div className="mt-4 flex items-start gap-3 rounded-2xl border border-line p-4">
        <svg width="22" height="22" viewBox="0 0 21 21" aria-hidden="true" className="mt-0.5 shrink-0"><rect x="1" y="1" width="9" height="9" fill="#F25022" /><rect x="11" y="1" width="9" height="9" fill="#7FBA00" /><rect x="1" y="11" width="9" height="9" fill="#00A4EF" /><rect x="11" y="11" width="9" height="9" fill="#FFB900" /></svg>
        <div>
          <p className="font-semibold text-ink">{t('profile.connected.microsoft')}</p>
          <p className="text-sm text-slate">{user.provider === 'microsoft_demo' || user.consent_outlook ? t('profile.connected.msDemo') : t('profile.connected.msPassword')}</p>
        </div>
      </div>
    </Card>
  )
}

/* ---------------------------------------------------------------- page */
export default function Profile() {
  const { t } = useTranslation()
  const { user, setUser } = useAuth()
  const [tab, setTab] = useState('personal')
  const [full, setFull] = useState(user)
  useEffect(() => { api('/auth/me').then((d) => setFull(d.user)).catch(() => {}) }, [])
  const setBoth = (u) => { setUser(u); if (u) setFull((f) => ({ ...f, ...u })) }
  if (!full) return null
  const Section = { personal: Personal, security: Security, privacy: Privacy, prefs: Prefs, connected: Connected }[tab]

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold text-ink sm:text-3xl">{t('profile.title')}</h1>
      <p className="mt-1 text-slate">{t('profile.sub')}</p>
      <div className="mt-6 grid gap-6 md:grid-cols-[230px_minmax(0,1fr)]">
        <nav className="no-scrollbar flex gap-1 overflow-x-auto md:flex-col">
          {NAV.map(({ k, icon: Icon }) => (
            <button key={k} type="button" onClick={() => setTab(k)} aria-pressed={tab === k}
              className={`relative flex shrink-0 items-center gap-3 rounded-full px-4 py-2.5 text-start text-sm font-semibold transition-colors ${tab === k ? 'text-aui-green' : 'text-slate hover:bg-surface hover:text-ink'}`}>
              {tab === k && <motion.span layoutId="profile-nav" className="absolute inset-0 rounded-full bg-aui-green-soft" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
              <span className="relative z-10 flex items-center gap-3"><Icon size={18} />{t(`profile.nav.${k}`)}</span>
            </button>
          ))}
        </nav>
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }} className="min-w-0">
            <Section user={full} setUser={setBoth} />
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  )
}
