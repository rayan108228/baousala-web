import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import { MessageSquareHeart, Bug, Lightbulb, Heart, Send, Loader2, CheckCircle2, Inbox, Lock, Check, RotateCcw } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../auth/AuthContext'

const SECTIONS = ['landing', 'login', 'home', 'ask', 'radar', 'schedule', 'speakup', 'map', 'safety', 'profile', 'other']
const KINDS = { bug: { icon: Bug, cls: 'bg-red-600' }, idea: { icon: Lightbulb, cls: 'bg-aui-amber' }, praise: { icon: Heart, cls: 'bg-aui-magenta' } }

function SendForm() {
  const { t } = useTranslation()
  const [section, setSection] = useState('')
  const [kind, setKind] = useState('bug')
  const [message, setMessage] = useState('')
  const [state, setState] = useState(null)
  const [error, setError] = useState(null)

  const submit = async (e) => {
    e.preventDefault()
    setState('busy'); setError(null)
    try { await api('/feedback', { method: 'POST', body: { section, kind, message } }); setState('sent') }
    catch (err) { setState(null); setError(t(`feedbackPage.errors.${err.detail?.code === 'tooMany' ? 'tooMany' : 'generic'}`, { min: Math.max(1, Math.ceil((err.detail?.wait || 60) / 60)) })) }
  }

  if (state === 'sent') {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="rounded-3xl border border-aui-green/30 bg-aui-green-soft p-8 text-center">
        <CheckCircle2 size={44} className="mx-auto text-aui-green" />
        <p className="mt-3 text-lg font-semibold text-aui-green-dark">{t('feedbackPage.thanks')}</p>
        <button type="button" onClick={() => { setState(null); setMessage(''); setSection('') }} className="mt-5 rounded-xl bg-aui-green px-5 py-2.5 font-semibold text-white">{t('feedbackPage.another')}</button>
      </motion.div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="rounded-2xl border border-line bg-surface p-5">
        <p className="mb-3 font-bold text-ink">{t('feedbackPage.where')}</p>
        <div className="flex flex-wrap gap-2">
          {SECTIONS.map((s) => (
            <button key={s} type="button" onClick={() => setSection(s)} aria-pressed={section === s}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${section === s ? 'border-aui-green bg-aui-green text-white' : 'border-line text-slate hover:border-aui-green/40 hover:text-aui-green'}`}>
              {t(`feedbackPage.sections.${s}`)}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-2xl border border-line bg-surface p-5">
        <p className="mb-3 font-bold text-ink">{t('feedbackPage.kind')}</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {Object.entries(KINDS).map(([k, v]) => {
            const Icon = v.icon
            return (
              <button key={k} type="button" onClick={() => setKind(k)} aria-pressed={kind === k}
                className={`flex items-center gap-2 rounded-xl border-2 p-3 text-sm font-semibold transition ${kind === k ? 'border-aui-green bg-aui-green-soft text-ink' : 'border-line text-slate hover:border-aui-green/40'}`}>
                <span className={`grid h-8 w-8 place-items-center rounded-lg text-white ${v.cls}`}><Icon size={16} /></span>{t(`feedbackPage.kinds.${k}`)}
              </button>
            )
          })}
        </div>
      </div>
      <div className="rounded-2xl border border-line bg-surface p-5">
        <p className="mb-3 font-bold text-ink">{t('feedbackPage.message')}</p>
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={5} maxLength={2000} placeholder={t('feedbackPage.messagePh')}
          className="w-full resize-y rounded-xl border border-line px-3 py-2.5 outline-none transition focus:border-aui-green focus:ring-4 focus:ring-aui-green/10" />
      </div>
      {error && <p className="text-sm font-medium text-red-600" role="alert">{error}</p>}
      <button type="submit" disabled={!section || message.trim().length < 5 || state === 'busy'}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-aui-green py-3 font-semibold text-white shadow-lg shadow-aui-green/20 transition hover:bg-aui-green-dark disabled:opacity-50">
        {state === 'busy' ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} className="rtl:-scale-x-100" />}{state === 'busy' ? t('feedbackPage.sending') : t('feedbackPage.send')}
      </button>
    </form>
  )
}

function AdminInbox() {
  const { t, i18n } = useTranslation()
  const [items, setItems] = useState(null)
  const load = () => api('/feedback').then((d) => setItems(d.items)).catch(() => setItems([]))
  useEffect(() => { load() }, [])
  const toggle = async (it) => { await api(`/feedback/${it.id}`, { method: 'PATCH', body: { status: it.status === 'done' ? 'new' : 'done' } }); load() }
  if (!items) return <div className="flex justify-center py-10 text-slate"><Loader2 className="animate-spin" /></div>
  if (!items.length) return <p className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center text-slate">{t('feedbackPage.inboxEmpty')}</p>
  return (
    <div className="space-y-3">
      {items.map((it) => {
        const K = KINDS[it.kind]
        const Icon = K.icon
        const date = new Date(it.created_at.replace(' ', 'T') + 'Z').toLocaleString(i18n.language === 'ar' ? 'ar-MA' : i18n.language === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
        return (
          <motion.article key={it.id} layout className={`rounded-2xl border bg-surface p-4 ${it.status === 'done' ? 'border-line opacity-70' : 'border-aui-green/25'}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold text-white ${K.cls}`}><Icon size={12} />{t(`feedbackPage.kinds.${it.kind}`)}</span>
              <span className="rounded-full bg-paper px-2.5 py-0.5 text-xs font-bold text-slate">{t(`feedbackPage.sections.${it.section}`)}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${it.status === 'done' ? 'bg-aui-green text-white' : 'bg-aui-gold/40 text-aui-orange'}`}>{t(`feedbackPage.${it.status}`)}</span>
              <span className="ms-auto text-xs text-slate/70">{date}</span>
            </div>
            <p className="mt-2 whitespace-pre-line text-ink">{it.message}</p>
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="text-xs text-slate">{t('feedbackPage.from')}: {it.full_name ? `${it.full_name} · ${it.email}` : '—'}</p>
              <button type="button" onClick={() => toggle(it)} className="flex items-center gap-1 rounded-full border border-line px-3 py-1 text-xs font-semibold text-slate hover:text-aui-green">
                {it.status === 'done' ? <RotateCcw size={12} /> : <Check size={12} />}{it.status === 'done' ? t('feedbackPage.markNew') : t('feedbackPage.markDone')}
              </button>
            </div>
          </motion.article>
        )
      })}
    </div>
  )
}

export default function Feedback() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const isAdmin = user?.role === 'staff' && user?.office === 'admin'
  const [tab, setTab] = useState('send')
  return (
    <section className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="flex items-center gap-2 text-2xl font-bold text-ink sm:text-3xl"><MessageSquareHeart size={26} className="text-aui-green" />{t('nav.feedback')}</h1>
      <p className="mt-1 text-slate">{t('feedbackPage.sub')}</p>
      {isAdmin && (
        <div className="mt-6 flex gap-1 rounded-2xl border border-line bg-surface p-1">
          {[['send', Send], ['inbox', Inbox]].map(([k, Icon]) => (
            <button key={k} type="button" onClick={() => setTab(k)} className={`relative flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold ${tab === k ? 'text-white' : 'text-slate hover:text-aui-green'}`}>
              {tab === k && <motion.span layoutId="fb-tab" className={`absolute inset-0 rounded-xl ${k === 'inbox' ? 'bg-aui-teal' : 'bg-aui-green'}`} />}
              <span className="relative z-10 flex items-center gap-2"><Icon size={16} />{t(`feedbackPage.tabs.${k}`)}{k === 'inbox' && <Lock size={12} aria-label={t('feedbackPage.adminOnly')} />}</span>
            </button>
          ))}
        </div>
      )}
      <div className="mt-6">
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {tab === 'inbox' && isAdmin ? <AdminInbox /> : <SendForm />}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  )
}
