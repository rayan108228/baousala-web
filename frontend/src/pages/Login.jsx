import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import {
  GraduationCap, BriefcaseBusiness, Eye, EyeOff, ArrowLeft, AlertCircle, Check, Loader2, Mail, Lock, User, Building2, ShieldCheck, X, KeyRound,
} from 'lucide-react'
import CompassLogo from '../components/CompassLogo'
import LanguageSwitcher from '../components/LanguageSwitcher'
import ThemeToggle from '../components/ThemeToggle'
import { useAuth } from '../auth/AuthContext'
import { api } from '../lib/api'
import { passwordProblems } from '../lib/password'

/* ---------------------------------------------------------------- small pieces */
function MicrosoftLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 21 21" aria-hidden="true">
      <rect x="1" y="1" width="9" height="9" fill="#F25022" /><rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
      <rect x="1" y="11" width="9" height="9" fill="#00A4EF" /><rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </svg>
  )
}

function Field({ icon: Icon, label, hint, children, error }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink">{label}</span>
      <div className={`flex items-center gap-2 rounded-xl border bg-surface px-3 transition focus-within:ring-4 ${error ? 'border-red-400 focus-within:ring-red-100' : 'border-line focus-within:border-aui-green focus-within:ring-aui-green/10'}`}>
        {Icon && <Icon size={17} className="shrink-0 text-slate/60" />}
        {children}
      </div>
      {hint && !error && <span className="mt-1 block text-xs text-slate/70">{hint}</span>}
    </label>
  )
}

const inputCls = 'w-full bg-transparent py-2.5 text-[15px] outline-none placeholder:text-slate/40'

function PasswordInput({ value, onChange, autoComplete, invalid }) {
  const { t } = useTranslation()
  const [show, setShow] = useState(false)
  return (
    <>
      <input
        type={show ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={autoComplete}
        className={inputCls} aria-invalid={invalid || undefined} maxLength={120} required
      />
      <button type="button" onClick={() => setShow((s) => !s)} className="shrink-0 rounded-md p-1 text-slate/60 hover:text-aui-green" aria-label={show ? t('login.hide') : t('login.show')}>
        {show ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </>
  )
}

/** The rules that are NOT met, in red. Nothing is shown while the rules are all met. */
function RuleErrors({ problems }) {
  const { t } = useTranslation()
  return (
    <AnimatePresence initial={false}>
      {problems.map((p) => (
        <motion.p
          key={p}
          initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
          className="flex items-center gap-1.5 overflow-hidden pt-1 text-[13px] font-medium text-red-600"
          role="alert"
        >
          <AlertCircle size={14} className="shrink-0" />{t(`login.rules.${p}`)}
        </motion.p>
      ))}
    </AnimatePresence>
  )
}

function Segmented({ value, onChange, options, layoutId }) {
  return (
    <div className="relative grid rounded-2xl bg-paper p-1" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map((o) => {
        const on = o.value === value
        const Icon = o.icon
        return (
          <button key={o.value} type="button" onClick={() => onChange(o.value)} aria-pressed={on}
            className={`relative z-10 flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${on ? 'text-white' : 'text-slate hover:text-aui-green'}`}>
            {on && <motion.span layoutId={layoutId} className="absolute inset-0 -z-10 rounded-xl bg-aui-green shadow-md shadow-aui-green/20" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
            {Icon && <Icon size={17} />}{o.label}
          </button>
        )
      })}
    </div>
  )
}

/* ---------------------------------------------------------------- page */
export default function Login() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const { user, setUser, loading } = useAuth()

  const [role, setRole] = useState(params.get('role') === 'staff' ? 'staff' : 'student')
  const [mode, setMode] = useState('signin')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [office, setOffice] = useState('')
  const [staffCode, setStaffCode] = useState('')
  const [remember, setRemember] = useState(true)
  const [website, setWebsite] = useState('') // honeypot, hidden from humans
  const [offices, setOffices] = useState([])
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msOpen, setMsOpen] = useState(false)
  const [agree, setAgree] = useState(false)

  useEffect(() => {
    api('/meta/offices').then((d) => setOffices(d.offices)).catch(() => {})
  }, [])
  useEffect(() => setError(null), [mode, role])

  const problems = useMemo(() => (password ? passwordProblems(password, email, fullName) : []), [password, email, fullName])
  const mismatch = mode === 'signup' && confirm.length > 0 && confirm !== password
  // Accounts are for the AUI community only (@aui.ma)
  const badEmail = mode === 'signup' && email.includes('@') && !/^[^@\s]+@aui\.ma$/i.test(email.trim())

  const errorText = (detail) => {
    const code = detail?.code || 'generic'
    const known = ['staffCode', 'badCredentials', 'tooMany', 'wrongRole', 'emailTaken', 'useMicrosoft', 'usePassword', 'auiEmail', 'office', 'invalid', 'password', 'network']
    return t(`login.errors.${known.includes(code) ? code : 'generic'}`, {
      min: Math.max(1, Math.ceil((detail?.wait || 60) / 60)),
      role: detail?.role ? t(`login.as.${detail.role}`) : '',
      fields: (detail?.fields || []).join(', '),
    })
  }

  const submit = async (e) => {
    e.preventDefault()
    setError(null)
    if (mode === 'signup' && (badEmail || problems.length || confirm !== password)) return
    setBusy(true)
    try {
      const body = mode === 'signup'
        ? { full_name: fullName, email, password, role, office: role === 'staff' ? office : null, staff_code: role === 'staff' ? staffCode : '', remember, website }
        : { email, password, role, remember, website }
      const { user } = await api(mode === 'signup' ? '/auth/register' : '/auth/login', { method: 'POST', body })
      setUser(user)
    } catch (err) {
      setError(errorText(err.detail))
    } finally {
      setBusy(false)
    }
  }

  const saveConsent = async () => {
    setBusy(true)
    try {
      const { user } = await api('/auth/consent', { method: 'POST', body: { outlook: agree } })
      setUser(user)
      navigate(location.state?.from || '/home', { replace: true })
    } catch (err) {
      setError(errorText(err.detail))
    } finally {
      setBusy(false)
    }
  }

  if (!loading && user && user.consent_outlook !== null) return <Navigate to="/home" replace />
  const step = user && user.consent_outlook === null ? 'consent' : 'form'
  const sidePoints = t('login.side.points', { returnObjects: true })

  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      {/* ---------- left: brand panel ---------- */}
      <aside className="relative hidden overflow-hidden bg-aui-green-dark p-10 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute inset-0 [background-image:radial-gradient(#F7C66818_1px,transparent_1px)] [background-size:22px_22px]" />
        <div className="pointer-events-none absolute -end-24 -top-24 h-96 w-96 rounded-full bg-aui-gold/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -start-20 h-96 w-96 rounded-full bg-aui-teal/25 blur-3xl" />
        <Link to="/" className="relative flex items-center gap-3">
          <CompassLogo angle={role === 'staff' ? 90 : 270} size={40} />
          <span className="text-xl font-bold" style={{ fontFamily: 'var(--font-sans)' }}>Baousala</span>
          <span className="text-aui-gold" style={{ fontFamily: 'var(--font-arabic)' }}>بوصلة</span>
        </Link>
        <div className="relative my-auto">
          <div className="mx-auto mb-10 w-56 drop-shadow-2xl">
            <CompassLogo angle={step === 'consent' ? 0 : mode === 'signup' ? 135 : role === 'staff' ? 90 : 270} size="100%" />
          </div>
          <h2 className="max-w-md text-3xl font-bold leading-tight">{t('login.side.title')}</h2>
          <ul className="mt-6 space-y-3">
            {sidePoints.map((p) => (
              <li key={p} className="flex gap-3 text-white/85"><Check size={18} className="mt-0.5 shrink-0 text-aui-gold" />{p}</li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/50">{t('login.side.note')}</p>
      </aside>

      {/* ---------- right: form ---------- */}
      <main className="relative flex flex-col px-4 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-sm font-semibold text-slate hover:text-aui-green">
            <ArrowLeft size={16} className="rtl:-scale-x-100" />{t('login.back')}
          </Link>
          <div className="flex items-center gap-2"><ThemeToggle /><LanguageSwitcher /></div>
        </div>

        <div className="mx-auto my-auto w-full max-w-[440px] py-8">
          <AnimatePresence mode="wait">
            {step === 'form' ? (
              <motion.div key="form" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.25 }}>
                <div className="mb-6 lg:hidden"><CompassLogo angle={role === 'staff' ? 90 : 270} size={48} /></div>
                <h1 className="text-3xl font-bold tracking-tight text-ink">{mode === 'signin' ? t('login.welcomeBack') : t('login.createTitle')}</h1>

                {/* Student / Staff, side by side */}
                <p className="mb-2 mt-6 text-sm font-semibold text-slate">{t('login.roleQ')}</p>
                <Segmented value={role} onChange={setRole} layoutId="role-pill"
                  options={[{ value: 'student', label: t('login.as.student'), icon: GraduationCap }, { value: 'staff', label: t('login.as.staff'), icon: BriefcaseBusiness }]} />

                {/* Sign in / Create account */}
                <div className="mt-6 flex gap-6 border-b border-line">
                  {['signin', 'signup'].map((m) => (
                    <button key={m} type="button" onClick={() => setMode(m)}
                      className={`relative pb-2.5 text-[15px] font-semibold transition-colors ${mode === m ? 'text-aui-green' : 'text-slate hover:text-ink'}`}>
                      {t(`login.tabs.${m}`)}
                      {mode === m && <motion.span layoutId="mode-line" className="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-aui-gold" />}
                    </button>
                  ))}
                </div>

                {/* Microsoft */}
                <button type="button" onClick={() => setMsOpen(true)}
                  className="mt-6 flex w-full items-center justify-center gap-3 rounded-xl border border-line bg-surface py-3 font-semibold text-ink transition hover:border-slate/40 hover:shadow-sm">
                  <MicrosoftLogo />{t('login.microsoft')}
                  <span className="rounded-full bg-aui-gold/30 px-2 py-0.5 text-[11px] font-bold text-aui-orange">{t('login.demo')}</span>
                </button>

                <div className="my-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-slate/60">
                  <span className="h-px flex-1 bg-line" />{t('login.orEmail')}<span className="h-px flex-1 bg-line" />
                </div>

                <form onSubmit={submit} className="space-y-4" noValidate>
                  {/* honeypot: invisible to people, bots fill it */}
                  <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

                  {mode === 'signup' && (
                    <Field icon={User} label={t('login.fullName')}>
                      <input value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" className={inputCls} maxLength={80} required />
                    </Field>
                  )}

                  <div>
                    <Field icon={Mail} label={t('login.email')} hint={mode === 'signup' ? t('login.emailHint') : null} error={badEmail}>
                      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className={inputCls} maxLength={120} required dir="ltr" placeholder="name@aui.ma" />
                    </Field>
                    {badEmail && (
                      <p className="flex items-center gap-1.5 pt-1 text-[13px] font-medium text-red-600" role="alert">
                        <AlertCircle size={14} className="shrink-0" />{t('login.errors.auiEmail')}
                      </p>
                    )}
                  </div>

                  {mode === 'signup' && role === 'staff' && (
                    <Field icon={Building2} label={t('login.office')}>
                      <select value={office} onChange={(e) => setOffice(e.target.value)} className={`${inputCls} cursor-pointer`} required>
                        <option value="">{t('login.chooseOffice')}</option>
                        <option value="admin">{t('login.admin')}</option>
                        {offices.map((o) => <option key={o.key} value={o.key}>{o.name}</option>)}
                      </select>
                    </Field>
                  )}

                  {mode === 'signup' && role === 'staff' && (
                    <Field icon={KeyRound} label={t('login.staffCode')} hint={t('login.staffCodeHint')}>
                      <input type="password" value={staffCode} onChange={(e) => setStaffCode(e.target.value)} className={inputCls} maxLength={64} autoComplete="off" dir="ltr" required />
                    </Field>
                  )}

                  <div>
                    <Field icon={Lock} label={t('login.password')} error={mode === 'signup' && problems.length > 0}>
                      <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} invalid={mode === 'signup' && problems.length > 0} />
                    </Field>
                    {mode === 'signup' && <RuleErrors problems={problems} />}
                  </div>

                  {mode === 'signup' && (
                    <div>
                      <Field icon={Lock} label={t('login.confirm')} error={mismatch}>
                        <PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" invalid={mismatch} />
                      </Field>
                      <RuleErrors problems={mismatch ? ['mismatch'] : []} />
                    </div>
                  )}

                  <label className="flex cursor-pointer select-none items-center gap-2.5 text-sm text-ink">
                    <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 accent-aui-green" />
                    {t('login.remember')}
                  </label>

                  <AnimatePresence>
                    {error && (
                      <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} role="alert"
                        className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700">
                        <AlertCircle size={17} className="mt-px shrink-0" />{error}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <button type="submit"
                    disabled={busy || !email || !password || (mode === 'signup' && (!fullName || badEmail || problems.length > 0 || confirm !== password || (role === 'staff' && (!office || !staffCode.trim()))))}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-aui-green py-3 font-semibold text-white shadow-lg shadow-aui-green/20 transition hover:bg-aui-green-dark disabled:cursor-not-allowed disabled:opacity-50">
                    {busy && <Loader2 size={18} className="animate-spin" />}
                    {mode === 'signin' ? t('login.submitIn') : t('login.submitUp')}
                  </button>

                  <p className="text-center text-sm text-slate">
                    {mode === 'signin' ? t('login.noAccount') : t('login.haveAccount')}{' '}
                    <button type="button" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')} className="font-semibold text-aui-green hover:underline">
                      {mode === 'signin' ? t('login.tabs.signup') : t('login.tabs.signin')}
                    </button>
                  </p>
                </form>
              </motion.div>
            ) : (
              <ConsentStep key="consent" agree={agree} setAgree={setAgree} onContinue={saveConsent} busy={busy} error={error} />
            )}
          </AnimatePresence>
        </div>
      </main>

      <AnimatePresence>
        {msOpen && (
          <MicrosoftDemo role={role} offices={offices} remember={remember} onClose={() => setMsOpen(false)}
            onDone={(u) => { setMsOpen(false); setUser(u) }} errorText={errorText} />
        )}
      </AnimatePresence>
    </div>
  )
}

/* ---------------------------------------------------------------- Outlook agreement */
function ConsentStep({ agree, setAgree, onContinue, busy, error }) {
  const { t } = useTranslation()
  const points = t('login.consent.points', { returnObjects: true })
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.25 }}>
      <span className="text-sm font-semibold uppercase tracking-[0.18em] text-aui-orange">{t('login.consent.step')}</span>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink">{t('login.consent.title')}</h1>
      <p className="mt-3 leading-relaxed text-slate">{t('login.consent.body')}</p>
      <ul className="mt-5 space-y-2.5 rounded-2xl border border-line bg-surface p-5">
        {points.map((p) => (
          <li key={p} className="flex gap-3 text-sm text-ink"><ShieldCheck size={18} className="shrink-0 text-aui-teal" />{p}</li>
        ))}
      </ul>
      <label className={`mt-5 flex cursor-pointer gap-3 rounded-2xl border-2 p-4 transition ${agree ? 'border-aui-green bg-aui-green-soft' : 'border-line bg-surface hover:border-aui-green/40'}`}>
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-aui-green" />
        <span className="font-semibold text-ink">{t('login.consent.check')}</span>
      </label>
      <p className="mt-3 text-sm text-slate">{t('login.consent.skip')}</p>
      {error && <p className="mt-3 text-sm font-medium text-red-600" role="alert">{error}</p>}
      <button type="button" onClick={onContinue} disabled={busy}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-aui-green py-3 font-semibold text-white shadow-lg shadow-aui-green/20 transition hover:bg-aui-green-dark disabled:opacity-50">
        {busy && <Loader2 size={18} className="animate-spin" />}{t('login.consent.cont')}
      </button>
    </motion.div>
  )
}

/* ---------------------------------------------------------------- Microsoft demo dialog */
function MicrosoftDemo({ role, offices, remember, onClose, onDone, errorText }) {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [office, setOffice] = useState('')
  const [staffCode, setStaffCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const go = async (e) => {
    e.preventDefault()
    setBusy(true); setError(null)
    try {
      const { user } = await api('/auth/microsoft-demo', { method: 'POST', body: { email, full_name: fullName, role, office: role === 'staff' ? office : null, staff_code: role === 'staff' ? staffCode : '', remember } })
      onDone(user)
    } catch (err) {
      setError(errorText(err.detail))
    } finally {
      setBusy(false)
    }
  }

  return (
    <motion.div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={onClose}>
      <motion.form onSubmit={go} onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-modal="true"
        initial={{ opacity: 0, y: 20, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.97 }}
        className="w-full max-w-md rounded-3xl bg-surface p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3"><MicrosoftLogo /><h2 className="text-lg font-bold text-ink">{t('login.ms.title')}</h2></div>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-slate hover:bg-paper" aria-label={t('login.ms.cancel')}><X size={18} /></button>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate">{t('login.ms.body')}</p>
        <div className="mt-5 space-y-3">
          <Field icon={User} label={t('login.fullName')}>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputCls} maxLength={80} required autoComplete="name" />
          </Field>
          <Field icon={Mail} label={t('login.ms.auiEmail')}>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} placeholder="name@aui.ma" maxLength={120} required dir="ltr" autoComplete="email" />
          </Field>
          {role === 'staff' && (
            <Field icon={Building2} label={t('login.office')}>
              <select value={office} onChange={(e) => setOffice(e.target.value)} className={`${inputCls} cursor-pointer`} required>
                <option value="">{t('login.chooseOffice')}</option>
                <option value="admin">{t('login.admin')}</option>
                {offices.map((o) => <option key={o.key} value={o.key}>{o.name}</option>)}
              </select>
            </Field>
          )}
          {role === 'staff' && (
            <Field icon={KeyRound} label={t('login.staffCode')} hint={t('login.staffCodeMsHint')}>
              <input type="password" value={staffCode} onChange={(e) => setStaffCode(e.target.value)} className={inputCls} maxLength={64} autoComplete="off" dir="ltr" />
            </Field>
          )}
        </div>
        {error && <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-red-600" role="alert"><AlertCircle size={15} />{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 font-semibold text-slate hover:bg-paper">{t('login.ms.cancel')}</button>
          <button type="submit" disabled={busy || !email || fullName.trim().length < 2 || (role === 'staff' && !office)}
            className="flex items-center gap-2 rounded-xl bg-aui-green px-5 py-2.5 font-semibold text-white disabled:opacity-50">
            {busy && <Loader2 size={16} className="animate-spin" />}{t('login.ms.cont')}
          </button>
        </div>
      </motion.form>
    </motion.div>
  )
}
