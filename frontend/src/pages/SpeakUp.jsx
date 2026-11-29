import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import {
  Megaphone, Lightbulb, Inbox, ListChecks, Building2, UtensilsCrossed, Library, School, BedDouble, Dumbbell, Trees, HelpCircle,
  EyeOff, UserRound, Loader2, CheckCircle2, Ban, Copy, Check, ThumbsUp, Send, PartyPopper, Bus, Wrench, Scale, Sparkles, Lock,
} from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../auth/AuthContext'

const CODES_KEY = 'baousala.speakup.codes' // anonymous tracking codes stay in this browser only
const CAT_ICON = { dining: UtensilsCrossed, library: Library, office: Building2, classroom: School, residence: BedDouble, sports: Dumbbell, public: Trees, other: HelpCircle }
const KIND_ICON = { event: PartyPopper, trip: Bus, correction: Wrench, improvement: Sparkles, policy: Scale, other: HelpCircle }
const STATUS_CLS = { received: 'bg-slate/15 text-slate', in_progress: 'bg-aui-gold/40 text-aui-orange', resolved: 'bg-aui-green text-white', closed: 'bg-paper text-slate' }
const input = 'w-full rounded-xl border border-line bg-surface px-3 py-2.5 outline-none transition focus:border-aui-green focus:ring-4 focus:ring-aui-green/10'

const readCodes = () => { try { return JSON.parse(localStorage.getItem(CODES_KEY)) || [] } catch { return [] } }

function Question({ n, label, children }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <p className="mb-3 flex items-center gap-2 font-bold text-ink">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-aui-green text-xs text-white">{n}</span>{label}
      </p>
      {children}
    </div>
  )
}

function AnonChoice({ anonymous, setAnonymous }) {
  const { t } = useTranslation()
  const opts = [
    { v: true, icon: EyeOff, title: t('speakup.anon.title'), desc: t('speakup.anon.desc') },
    { v: false, icon: UserRound, title: t('speakup.named.title'), desc: t('speakup.named.desc') },
  ]
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {opts.map((o) => {
        const Icon = o.icon
        const on = anonymous === o.v
        return (
          <button key={String(o.v)} type="button" onClick={() => setAnonymous(o.v)} aria-pressed={on}
            className={`flex gap-3 rounded-2xl border-2 p-4 text-start transition ${on ? 'border-aui-green bg-aui-green-soft' : 'border-line hover:border-aui-green/40'}`}>
            <Icon size={22} className={on ? 'text-aui-green' : 'text-slate'} />
            <span><span className="block font-bold text-ink">{o.title}</span><span className="mt-0.5 block text-sm text-slate">{o.desc}</span></span>
          </button>
        )
      })}
    </div>
  )
}

function TextBox({ value, setValue, placeholder }) {
  const { t } = useTranslation()
  return (
    <>
      <textarea value={value} onChange={(e) => setValue(e.target.value)} rows={5} maxLength={2000} placeholder={placeholder} className={`${input} resize-y`} />
      <p className={`mt-1 text-end text-xs ${value.trim().length < 10 ? 'text-slate/60' : 'text-slate'}`}>
        {value.trim().length < 10 ? t('speakup.min') : t('speakup.chars', { n: value.length })}
      </p>
    </>
  )
}

/* ---------------------------------------------------------------- after sending */
function Result({ result, officeName, onAgain, onSeeMine, onRewrite }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  if (result.blocked) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="rounded-3xl border-2 border-red-200 bg-red-50 p-8 text-center">
        <Ban size={44} className="mx-auto text-red-600" />
        <h2 className="mt-3 text-2xl font-bold text-red-700">{t('speakup.blocked.title')}</h2>
        <p className="mx-auto mt-2 max-w-md text-red-800/80">{t('speakup.blocked.body')}</p>
        <button type="button" onClick={onRewrite} className="mt-5 rounded-xl bg-red-600 px-5 py-2.5 font-semibold text-white">{t('speakup.blocked.retry')}</button>
      </motion.div>
    )
  }
  return (
    <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="rounded-3xl border border-aui-green/30 bg-aui-green-soft p-8 text-center">
      <CheckCircle2 size={44} className="mx-auto text-aui-green" />
      <h2 className="mt-3 text-2xl font-bold text-aui-green-dark">{t('speakup.sent.title')}</h2>
      <p className="mt-2 text-ink">{t('speakup.sent.body', { office: officeName(result.office) })}</p>
      {result.tracking_code && (
        <div className="mx-auto mt-5 max-w-sm rounded-2xl bg-surface p-4">
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-slate">{t('speakup.sent.code')}</p>
          <div className="mt-1 flex items-center justify-center gap-2">
            <span className="font-mono text-2xl font-bold tracking-wider text-aui-green" dir="ltr">{result.tracking_code}</span>
            <button type="button" onClick={() => { navigator.clipboard.writeText(result.tracking_code); setCopied(true) }} className="rounded-lg p-1.5 text-slate hover:bg-paper" aria-label="Copy">
              {copied ? <Check size={16} /> : <Copy size={16} />}
            </button>
          </div>
          <p className="mt-1 text-xs text-slate">{t('speakup.sent.codeHelp')}</p>
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={onAgain} className="rounded-xl bg-aui-green px-5 py-2.5 font-semibold text-white">{t('speakup.sent.again')}</button>
        <button type="button" onClick={onSeeMine} className="rounded-xl border border-aui-green/30 bg-surface px-5 py-2.5 font-semibold text-aui-green">{t('speakup.sent.see')}</button>
      </div>
    </motion.div>
  )
}

function useSubmit(path, officeName, goMine) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const send = async (body) => {
    setBusy(true); setError(null)
    try {
      const r = await api(path, { method: 'POST', body })
      if (r.tracking_code) localStorage.setItem(CODES_KEY, JSON.stringify([...readCodes(), r.tracking_code]))
      setResult(r)
    } catch (e) {
      if (e.detail?.code === 'blocked') setResult({ blocked: true })
      else setError(t(`speakup.errors.${['tooMany', 'invalid'].includes(e.detail?.code) ? e.detail.code : 'generic'}`, { min: Math.max(1, Math.ceil((e.detail?.wait || 60) / 60)) }))
    } finally { setBusy(false) }
  }
  return { busy, result, setResult, error, send, officeName, goMine }
}

/* ---------------------------------------------------------------- report a problem */
function ReportForm({ meta, officeName, goMine }) {
  const { t } = useTranslation()
  const [category, setCategory] = useState(null)
  const [place, setPlace] = useState('')
  const [detail, setDetail] = useState('')
  const [text, setText] = useState('')
  const [anonymous, setAnonymous] = useState(true)
  const s = useSubmit('/speakup/report', officeName, goMine)
  const reset = () => { setCategory(null); setPlace(''); setDetail(''); setText(''); s.setResult(null) }

  if (s.result) return <Result result={s.result} officeName={officeName} onAgain={reset} onSeeMine={goMine} onRewrite={() => s.setResult(null)} />
  const places = category ? meta.places[category] : []
  const ready = category && (category === 'other' ? place.trim() : place) && text.trim().length >= 10

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); s.send({ category, place: place.trim(), detail: detail.trim(), text, anonymous }) }}>
      <Question n={1} label={t('speakup.q.where')}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {Object.keys(meta.places).map((c) => {
            const Icon = CAT_ICON[c]
            return (
              <button key={c} type="button" onClick={() => { setCategory(c); setPlace('') }} aria-pressed={category === c}
                className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center text-sm font-semibold transition ${category === c ? 'border-aui-green bg-aui-green text-white shadow-md shadow-aui-green/20' : 'border-line text-slate hover:border-aui-green/40 hover:text-aui-green'}`}>
                <Icon size={22} />{t(`speakup.cats.${c}`)}
              </button>
            )
          })}
        </div>
        <AnimatePresence>
          {category && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label>
                  <span className="mb-1.5 block text-sm font-semibold text-ink">{category === 'other' ? t('speakup.q.otherPlace') : t('speakup.q.which')}</span>
                  {category === 'other' ? (
                    <input value={place} onChange={(e) => setPlace(e.target.value)} maxLength={80} className={input} />
                  ) : (
                    <select value={place} onChange={(e) => setPlace(e.target.value)} className={`${input} cursor-pointer`}>
                      <option value="">{t('speakup.q.choose')}</option>
                      {places.map((p) => <option key={p} value={p}>{category === 'office' ? officeName(p) : p}</option>)}
                    </select>
                  )}
                </label>
                <label>
                  <span className="mb-1.5 block text-sm font-semibold text-ink">{t('speakup.q.spot')}</span>
                  <input value={detail} onChange={(e) => setDetail(e.target.value)} maxLength={80} placeholder={t('speakup.q.spotPh')} className={input} />
                </label>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Question>

      <Question n={2} label={t('speakup.q.what')}><TextBox value={text} setValue={setText} placeholder={t('speakup.q.whatPh')} /></Question>
      <Question n={3} label={t('speakup.q.sendAs')}><AnonChoice anonymous={anonymous} setAnonymous={setAnonymous} /></Question>

      {s.error && <p className="text-sm font-medium text-red-600" role="alert">{s.error}</p>}
      <button type="submit" disabled={!ready || s.busy}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-aui-green py-3 font-semibold text-white shadow-lg shadow-aui-green/20 transition hover:bg-aui-green-dark disabled:opacity-50">
        {s.busy ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} className="rtl:-scale-x-100" />}{s.busy ? t('speakup.sending') : t('speakup.submit')}
      </button>
    </form>
  )
}

/* ---------------------------------------------------------------- suggest an idea */
function IdeaForm({ meta, officeName, goMine }) {
  const { t } = useTranslation()
  const [kind, setKind] = useState(null)
  const [kindOther, setKindOther] = useState('')
  const [office, setOffice] = useState('')
  const [text, setText] = useState('')
  const [anonymous, setAnonymous] = useState(false)
  const s = useSubmit('/speakup/idea', officeName, goMine)
  const reset = () => { setKind(null); setKindOther(''); setOffice(''); setText(''); s.setResult(null) }

  if (s.result) return <Result result={s.result} officeName={officeName} onAgain={reset} onSeeMine={goMine} onRewrite={() => s.setResult(null)} />
  const ready = kind && (kind !== 'other' || kindOther.trim()) && text.trim().length >= 10

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); s.send({ kind, kind_other: kindOther.trim(), office: office || null, text, anonymous }) }}>
      <Question n={1} label={t('speakup.q.kind')}>
        <div className="flex flex-wrap gap-2">
          {meta.idea_kinds.map((k) => {
            const Icon = KIND_ICON[k]
            return (
              <button key={k} type="button" onClick={() => setKind(k)} aria-pressed={kind === k}
                className={`flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-semibold transition ${kind === k ? 'border-aui-green bg-aui-green text-white' : 'border-line text-slate hover:border-aui-green/40 hover:text-aui-green'}`}>
                <Icon size={16} />{t(`speakup.kinds.${k}`)}
              </button>
            )
          })}
        </div>
        {kind === 'other' && (
          <input value={kindOther} onChange={(e) => setKindOther(e.target.value)} maxLength={60} placeholder={t('speakup.q.kindOther')} className={`${input} mt-3`} />
        )}
      </Question>
      <Question n={2} label={t('speakup.q.forWhom')}>
        <select value={office} onChange={(e) => setOffice(e.target.value)} className={`${input} cursor-pointer`}>
          <option value="">{t('speakup.q.notSure')}</option>
          {meta.offices.map((o) => <option key={o.key} value={o.key}>{o.name}</option>)}
        </select>
      </Question>
      <Question n={3} label={t('speakup.q.idea')}><TextBox value={text} setValue={setText} placeholder={t('speakup.q.ideaPh')} /></Question>
      <Question n={4} label={t('speakup.q.sendAs')}><AnonChoice anonymous={anonymous} setAnonymous={setAnonymous} /></Question>

      {s.error && <p className="text-sm font-medium text-red-600" role="alert">{s.error}</p>}
      <button type="submit" disabled={!ready || s.busy}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-aui-green py-3 font-semibold text-white shadow-lg shadow-aui-green/20 transition hover:bg-aui-green-dark disabled:opacity-50">
        {s.busy ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} className="rtl:-scale-x-100" />}{s.busy ? t('speakup.sending') : t('speakup.submit')}
      </button>
    </form>
  )
}

/* ---------------------------------------------------------------- shared card */
function ItemCard({ item, officeName, children, showSender }) {
  const { t, i18n } = useTranslation()
  const Icon = item.type === 'report' ? CAT_ICON[item.category] || Megaphone : KIND_ICON[item.category] || Lightbulb
  const where = item.type === 'report'
    ? [t(`speakup.cats.${item.category}`), item.category === 'office' ? officeName(item.place) : item.place, item.detail].filter(Boolean).join(' · ')
    : [t(`speakup.kinds.${item.category}`), item.place].filter(Boolean).join(' · ')
  const date = new Date(item.created_at.replace(' ', 'T') + 'Z').toLocaleDateString(i18n.language === 'ar' ? 'ar-MA' : i18n.language === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  return (
    <motion.article layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${item.type === 'report' ? 'bg-aui-orange/15 text-aui-orange' : 'bg-aui-teal/15 text-aui-teal'}`}>
          <Icon size={13} />{item.type === 'report' ? t('speakup.report') : t('speakup.idea')}
        </span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_CLS[item.status]}`}>{t(`speakup.status.${item.status}`)}</span>
        <span className="flex items-center gap-1 text-xs text-slate">{item.anonymous ? <><EyeOff size={12} />{t('speakup.anonTag')}</> : <><UserRound size={12} />{showSender && item.sender ? `${item.sender.name} · ${item.sender.email}` : t('speakup.namedTag')}</>}</span>
        <span className="ms-auto text-xs text-slate/70">{date}</span>
      </div>
      <p className="mt-2 text-sm font-semibold text-slate">{where}</p>
      <p className="mt-1 whitespace-pre-line text-[15px] text-ink">{item.text}</p>
      <p className="mt-2 text-xs text-slate">{t('speakup.sentTo')}: <b>{officeName(item.office)}</b></p>
      {children}
    </motion.article>
  )
}

/* ---------------------------------------------------------------- my submissions */
function Mine({ officeName }) {
  const { t } = useTranslation()
  const [items, setItems] = useState(null)
  useEffect(() => {
    Promise.all([api('/speakup/mine'), api('/speakup/lookup', { method: 'POST', body: { codes: readCodes() } })])
      .then(([a, b]) => setItems([...a.items, ...b.items].sort((x, y) => y.id - x.id)))
      .catch(() => setItems([]))
  }, [])
  if (!items) return <div className="flex justify-center py-10 text-slate"><Loader2 className="animate-spin" /></div>
  if (!items.length) return <p className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center text-slate">{t('speakup.noMine')}</p>
  return (
    <div className="space-y-3">
      {items.map((it) => (
        <ItemCard key={it.id} item={it} officeName={officeName}>
          <div className={`mt-3 rounded-xl p-3 text-sm ${it.response ? 'bg-aui-green-soft text-aui-green-dark' : 'bg-paper text-slate'}`}>
            <b>{t('speakup.response')}:</b> {it.response || t('speakup.noResponse')}
          </div>
        </ItemCard>
      ))}
    </div>
  )
}

/* ---------------------------------------------------------------- staff: track & upvote */
function Track({ meta, officeName }) {
  const { t } = useTranslation()
  const [data, setData] = useState(null)
  const [f, setF] = useState({ type: '', status: '', office: '', sort: 'newest' })
  const load = () => api('/speakup/all').then(setData).catch(() => setData({ items: [], stats: { total: 0, by_status: {}, by_office: {} } }))
  useEffect(() => { load() }, [])

  const items = useMemo(() => {
    if (!data) return []
    let list = data.items.filter((i) => (!f.type || i.type === f.type) && (!f.status || i.status === f.status) && (!f.office || (i.office || 'unassigned') === f.office))
    if (f.sort === 'votes') list = [...list].sort((a, b) => b.votes - a.votes || b.id - a.id)
    return list
  }, [data, f])

  const vote = async (id) => {
    const r = await api(`/speakup/${id}/vote`, { method: 'POST' })
    setData((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, votes: r.votes, voted: r.voted } : i)) }))
  }
  const route = async (id, office) => {
    await api(`/speakup/${id}/route`, { method: 'PATCH', body: { office: office || null } })
    load()
  }

  if (!data) return <div className="flex justify-center py-10 text-slate"><Loader2 className="animate-spin" /></div>
  const topOffices = Object.entries(data.stats.by_office).sort((a, b) => b[1] - a[1]).slice(0, 4)
  const sel = 'rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm outline-none focus:border-aui-green'

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-5">
        <div className="rounded-2xl bg-aui-green p-4 text-white"><p className="text-3xl font-bold">{data.stats.total}</p><p className="text-sm text-white/80">{t('speakup.track.total')}</p></div>
        {meta.statuses.map((s) => (
          <div key={s} className="rounded-2xl border border-line bg-surface p-4"><p className="text-2xl font-bold text-ink">{data.stats.by_status[s] || 0}</p><p className="text-sm text-slate">{t(`speakup.status.${s}`)}</p></div>
        ))}
      </div>
      {topOffices.length > 0 && (
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="mb-2 text-sm font-bold text-ink">{t('speakup.track.topOffices')}</p>
          <div className="space-y-1.5">
            {topOffices.map(([o, n]) => (
              <div key={o} className="flex items-center gap-3 text-sm">
                <span className="w-56 truncate text-slate">{officeName(o === 'unassigned' ? null : o)}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-paper"><span className="block h-full rounded-full bg-aui-teal" style={{ width: `${(n / data.stats.total) * 100}%` }} /></span>
                <span className="w-6 text-end font-bold text-ink">{n}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-3">
        <span className="text-sm font-bold text-ink">{t('speakup.track.filters')}:</span>
        <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} className={sel} aria-label={t('speakup.track.type')}>
          <option value="">{t('speakup.track.type')}: {t('speakup.track.all')}</option>
          <option value="report">{t('speakup.report')}</option><option value="idea">{t('speakup.idea')}</option>
        </select>
        <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} className={sel} aria-label={t('speakup.track.statusF')}>
          <option value="">{t('speakup.track.statusF')}: {t('speakup.track.all')}</option>
          {meta.statuses.map((s) => <option key={s} value={s}>{t(`speakup.status.${s}`)}</option>)}
        </select>
        <select value={f.office} onChange={(e) => setF({ ...f, office: e.target.value })} className={sel} aria-label={t('speakup.track.officeF')}>
          <option value="">{t('speakup.track.officeF')}: {t('speakup.track.all')}</option>
          <option value="unassigned">{t('speakup.adminQueue')}</option>
          {meta.offices.map((o) => <option key={o.key} value={o.key}>{o.name}</option>)}
        </select>
        <select value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value })} className={`${sel} ms-auto`} aria-label={t('speakup.track.sort')}>
          <option value="newest">{t('speakup.track.newest')}</option><option value="votes">{t('speakup.track.votes')}</option>
        </select>
      </div>
      {items.length === 0 ? <p className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center text-slate">{t('speakup.track.empty')}</p> : items.map((it) => (
        <ItemCard key={it.id} item={it} officeName={officeName} showSender>
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
            <button type="button" onClick={() => vote(it.id)} aria-pressed={it.voted}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${it.voted ? 'border-aui-green bg-aui-green text-white' : 'border-line text-slate hover:text-aui-green'}`}>
              <ThumbsUp size={15} />{it.votes}
            </button>
            <label className="ms-auto flex items-center gap-2 text-sm text-slate">
              {t('speakup.track.routeTo')}
              <select value={it.office || ''} onChange={(e) => route(it.id, e.target.value)} className={sel}>
                <option value="">{t('speakup.adminQueue')}</option>
                {meta.offices.map((o) => <option key={o.key} value={o.key}>{o.name}</option>)}
              </select>
            </label>
          </div>
          {it.response && <p className="mt-2 rounded-xl bg-aui-green-soft p-3 text-sm text-aui-green-dark"><b>{t('speakup.response')}:</b> {it.response}</p>}
        </ItemCard>
      ))}
    </div>
  )
}

/* ---------------------------------------------------------------- staff: office view */
function ResponseEditor({ item, onSaved }) {
  const { t } = useTranslation()
  const [status, setStatus] = useState(item.status)
  const [response, setResponse] = useState(item.response)
  const [state, setState] = useState(null)
  const save = async () => {
    setState('busy')
    try { await api(`/speakup/${item.id}/status`, { method: 'PATCH', body: { status, response } }); setState('saved'); onSaved() }
    catch (e) { setState(e.detail?.code === 'blocked' ? 'blocked' : e.detail?.code === 'notYourOffice' ? 'notYours' : 'error') }
  }
  return (
    <div className="mt-3 space-y-2 border-t border-line pt-3">
      <div className="flex flex-wrap gap-1.5">
        {['received', 'in_progress', 'resolved', 'closed'].map((s) => (
          <button key={s} type="button" onClick={() => setStatus(s)} aria-pressed={status === s}
            className={`rounded-full px-3 py-1 text-xs font-bold transition ${status === s ? STATUS_CLS[s] + ' ring-2 ring-aui-green/30' : 'bg-paper text-slate/70 hover:text-ink'}`}>{t(`speakup.status.${s}`)}</button>
        ))}
      </div>
      <textarea value={response} onChange={(e) => setResponse(e.target.value)} rows={2} maxLength={1500} placeholder={t('speakup.officeView.responsePh')} className={`${input} text-sm`} />
      <div className="flex items-center justify-end gap-3">
        {state === 'saved' && <span className="flex items-center gap-1 text-sm font-semibold text-aui-green"><Check size={15} />{t('speakup.officeView.saved')}</span>}
        {state === 'blocked' && <span className="text-sm font-semibold text-red-600">{t('speakup.blocked.title')}</span>}
        {state === 'notYours' && <span className="text-sm font-semibold text-red-600">{t('speakup.officeView.notYours')}</span>}
        <button type="button" onClick={save} disabled={state === 'busy'} className="flex items-center gap-2 rounded-xl bg-aui-green px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {state === 'busy' && <Loader2 size={15} className="animate-spin" />}{t('speakup.officeView.save')}
        </button>
      </div>
    </div>
  )
}

function OfficeView({ meta, officeName }) {
  const { t } = useTranslation()
  const [office, setOffice] = useState('')
  const [data, setData] = useState(null)
  const load = (o = office) => api(`/speakup/office${o ? `?office=${encodeURIComponent(o)}` : ''}`).then(setData).catch(() => setData({ items: [] }))
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!data) return <div className="flex justify-center py-10 text-slate"><Loader2 className="animate-spin" /></div>

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
        <h2 className="font-bold text-ink">{t('speakup.officeView.title', { office: data.office ? officeName(data.office) : t('speakup.officeView.allOffices') })}</h2>
        {data.is_admin && (
          <select value={office} onChange={(e) => { setOffice(e.target.value); load(e.target.value) }} className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm" aria-label={t('speakup.officeView.choose')}>
            <option value="">{t('speakup.officeView.allOffices')}</option>
            {meta.offices.map((o) => <option key={o.key} value={o.key}>{o.name}</option>)}
          </select>
        )}
      </div>
      {data.items.length === 0 ? <p className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center text-slate">{t('speakup.officeView.empty')}</p>
        : data.items.map((it) => (
          <ItemCard key={it.id} item={it} officeName={officeName} showSender>
            <ResponseEditor item={it} onSaved={() => load()} />
          </ItemCard>
        ))}
    </div>
  )
}

/* ---------------------------------------------------------------- page */
export default function SpeakUp() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const staff = user?.role === 'staff'
  const [tab, setTab] = useState('report')
  const [meta, setMeta] = useState(null)
  useEffect(() => { api('/speakup/meta').then(setMeta).catch(() => {}) }, [])

  const officeName = (key) => key ? meta?.offices.find((o) => o.key === key)?.name || key : t('speakup.adminQueue')
  // Track & upvote and Office view are never shown to students (and the server refuses them too).
  const tabs = [
    { k: 'report', icon: Megaphone }, { k: 'idea', icon: Lightbulb }, { k: 'mine', icon: Inbox },
    ...(staff ? [{ k: 'track', icon: ListChecks, staff: true }, { k: 'office', icon: Building2, staff: true }] : []),
  ]

  return (
    <section className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="flex items-center gap-2 text-2xl font-bold text-ink sm:text-3xl"><Megaphone size={26} className="text-aui-magenta" />{t('nav.speakup')}</h1>
      <p className="mt-1 text-slate">{t('speakup.sub')}</p>

      <div className="no-scrollbar mt-6 flex gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1">
        {tabs.map(({ k, icon: Icon, staff: isStaff }) => (
          <button key={k} type="button" onClick={() => setTab(k)} aria-pressed={tab === k}
            className={`relative flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${tab === k ? 'text-white' : 'text-slate hover:text-aui-green'}`}>
            {tab === k && <motion.span layoutId="speakup-tab" className={`absolute inset-0 -z-0 rounded-xl ${isStaff ? 'bg-aui-teal' : 'bg-aui-green'}`} transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
            <span className="relative z-10 flex items-center gap-2">
              <Icon size={16} />{t(`speakup.tabs.${k}`)}
              {isStaff && <Lock size={12} className="opacity-70" aria-label={t('speakup.staffOnly')} />}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-6">
        {!meta ? <div className="flex justify-center py-10 text-slate"><Loader2 className="animate-spin" /></div> : (
          <AnimatePresence mode="wait">
            <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
              {tab === 'report' && <ReportForm meta={meta} officeName={officeName} goMine={() => setTab('mine')} />}
              {tab === 'idea' && <IdeaForm meta={meta} officeName={officeName} goMine={() => setTab('mine')} />}
              {tab === 'mine' && <Mine officeName={officeName} />}
              {tab === 'track' && staff && <Track meta={meta} officeName={officeName} />}
              {tab === 'office' && staff && <OfficeView meta={meta} officeName={officeName} />}
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </section>
  )
}
