import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ArrowUp, BookOpen, GraduationCap, Globe, UserRound, ShieldAlert, RotateCcw, Copy, Check, Sparkles, ExternalLink, Database } from 'lucide-react'
import CompassLogo from '../components/CompassLogo'

const KIND_ICON = { handbook: BookOpen, catalog: GraduationCap, website: Globe, faculty: UserRound }
const STORE = 'baousala.ask.chat'

/** Read the streamed answer (Server-Sent Events) from POST /api/ask. */
async function askStream({ question, history, onSources, onDelta }) {
  const res = await fetch('/api/ask', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'baousala' },
    body: JSON.stringify({ question, history }),
  }).catch(() => { throw { code: 'network' } })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw data.detail && typeof data.detail === 'object' ? data.detail : { code: res.status >= 502 ? 'network' : 'generic' }
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let idx
    while ((idx = buffer.indexOf('\n\n')) >= 0) {
      const block = buffer.slice(0, idx)
      buffer = buffer.slice(idx + 2)
      const event = /^event: (.*)$/m.exec(block)?.[1]
      const data = JSON.parse(/^data: (.*)$/m.exec(block)?.[1] ?? 'null')
      if (event === 'sources') onSources(data)
      else if (event === 'delta') onDelta(data)
      else if (event === 'error') throw data
    }
  }
}

/** Turn "[3]" in the answer into clickable source chips. */
function withCiteLinks(text) {
  return text.replace(/\[(\d{1,2})\]/g, '[$1](#cite-$1)')
}

function AssistantMessage({ msg, msgIndex }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const [highlight, setHighlight] = useState(null)
  const cited = new Set([...msg.content.matchAll(/\[(\d{1,2})\]/g)].map((m) => Number(m[1])))
  const shown = (msg.sources || []).filter((s) => cited.has(s.n))

  return (
    <div className="flex gap-3">
      <div className="mt-1 shrink-0"><CompassLogo size={34} angle={45} /></div>
      <div className="min-w-0 flex-1">
        <div className="rounded-2xl rounded-ss-md border border-line bg-surface px-4 py-3 shadow-sm">
          {msg.content ? (
            <div className="prose-baousala text-[15px] leading-relaxed text-ink">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  a: ({ href, children }) => {
                    if (href?.startsWith('#cite-')) {
                      const n = Number(href.slice(6))
                      return (
                        <button type="button" onClick={() => setHighlight(n)}
                          className="mx-0.5 inline-grid h-[18px] min-w-[18px] place-items-center rounded-md bg-aui-green-soft px-1 align-text-top text-[11px] font-bold text-aui-green transition hover:bg-aui-green hover:text-white">
                          {n}
                        </button>
                      )
                    }
                    return <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-aui-teal underline underline-offset-2">{children}</a>
                  },
                }}
              >
                {withCiteLinks(msg.content)}
              </ReactMarkdown>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm text-slate">
              <span className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <motion.span key={i} className="h-1.5 w-1.5 rounded-full bg-aui-green" animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.2 }} />
                ))}
              </span>
              {t('ask.thinking')}
            </div>
          )}
          {msg.error && <p className="mt-1 text-sm font-medium text-red-600">{msg.error}</p>}
        </div>

        {shown.length > 0 && (
          <div className="mt-2">
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-slate/60">{t('ask.sources')}</p>
            <div className="flex flex-wrap gap-1.5">
              {shown.map((s) => {
                const Icon = KIND_ICON[s.kind] || Globe
                const label = s.kind === 'website' ? `aui.ma · ${s.title}` : s.title
                const cls = `flex max-w-full items-center gap-1.5 rounded-lg border px-2 py-1 text-xs transition ${highlight === s.n ? 'border-aui-green bg-aui-green-soft text-aui-green' : 'border-line bg-surface text-slate hover:border-aui-green/40'}`
                const inner = (
                  <>
                    <span className="grid h-4 min-w-4 place-items-center rounded bg-aui-green px-1 text-[10px] font-bold text-white">{s.n}</span>
                    <Icon size={13} className="shrink-0" />
                    <span className="truncate">{label}</span>
                    {s.url && <ExternalLink size={11} className="shrink-0 opacity-60" />}
                  </>
                )
                return s.url
                  ? <a key={`${msgIndex}-${s.n}`} href={s.url} target="_blank" rel="noopener noreferrer" className={cls}>{inner}</a>
                  : <span key={`${msgIndex}-${s.n}`} className={cls}>{inner}</span>
              })}
            </div>
          </div>
        )}

        {msg.content && msg.done && (
          <button type="button"
            onClick={() => { navigator.clipboard.writeText(msg.content.replace(/\[\d{1,2}\]/g, '')); setCopied(true); setTimeout(() => setCopied(false), 1500) }}
            className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-slate/70 hover:text-aui-green">
            {copied ? <Check size={13} /> : <Copy size={13} />}{copied ? t('ask.copied') : t('ask.copy')}
          </button>
        )}
      </div>
    </div>
  )
}

export default function Ask() {
  const { t } = useTranslation()
  const [messages, setMessages] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(STORE)) || [] } catch { return [] }
  })
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const endRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    sessionStorage.setItem(STORE, JSON.stringify(messages.filter((m) => m.done || m.role === 'user')))
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])

  const errorText = (e) => t(`ask.errors.${['aiBusy', 'tooMany', 'kbNotReady', 'network'].includes(e?.code) ? e.code : 'generic'}`, { min: Math.max(1, Math.ceil((e?.wait || 60) / 60)) })

  const send = async (text) => {
    const question = (text ?? input).trim()
    if (!question || busy) return
    setInput('')
    setBusy(true)
    const history = messages.filter((m) => m.content).map((m) => ({ role: m.role, content: m.content.slice(0, 3500) })).slice(-6)
    setMessages((m) => [...m, { role: 'user', content: question, done: true }, { role: 'assistant', content: '', sources: [], done: false }])
    const update = (fn) => setMessages((m) => { const copy = [...m]; copy[copy.length - 1] = fn(copy[copy.length - 1]); return copy })
    try {
      await askStream({
        question, history,
        onSources: (sources) => update((a) => ({ ...a, sources })),
        onDelta: (piece) => update((a) => ({ ...a, content: a.content + piece })),
      })
      update((a) => ({ ...a, done: true }))
    } catch (e) {
      update((a) => ({ ...a, done: true, error: errorText(e) }))
    } finally {
      setBusy(false)
      inputRef.current?.focus()
    }
  }

  // A question typed in the Home dashboard is asked automatically when the page opens.
  useEffect(() => {
    const q = sessionStorage.getItem('baousala.ask.prefill')
    if (q) { sessionStorage.removeItem('baousala.ask.prefill'); send(q) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const suggestions = t('ask.suggestions', { returnObjects: true })
  const kb = t('ask.kb', { returnObjects: true })
  const empty = messages.length === 0

  return (
    <section className="mx-auto flex min-h-[calc(100vh-7.5rem)] max-w-4xl flex-col px-4 pb-4 pt-6 sm:px-6">
      {/* header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-ink"><Sparkles size={22} className="text-aui-gold" />{t('nav.ask')}</h1>
          <p className="mt-0.5 text-sm text-slate">{t('ask.sub')}</p>
        </div>
        {!empty && (
          <button type="button" onClick={() => { setMessages([]); sessionStorage.removeItem(STORE) }} disabled={busy}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-semibold text-slate transition hover:text-aui-green disabled:opacity-50">
            <RotateCcw size={14} />{t('ask.newChat')}
          </button>
        )}
      </div>

      {/* conversation */}
      <div className="flex-1 py-6">
        {empty ? (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-2xl pt-4 text-center">
            <div className="mx-auto w-24"><CompassLogo size="100%" angle={45} /></div>
            <h2 className="mt-5 text-xl font-bold text-ink">{t('ask.suggestionsTitle')}</h2>
            <div className="mt-4 grid gap-2.5 text-start sm:grid-cols-2">
              {suggestions.map((s, i) => (
                <motion.button key={s} type="button" onClick={() => send(s)}
                  initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }}
                  className="rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-medium text-ink transition hover:-translate-y-0.5 hover:border-aui-green/40 hover:shadow-md hover:shadow-aui-green/5">
                  {s}
                </motion.button>
              ))}
            </div>
            <div className="mt-8 rounded-2xl border border-dashed border-aui-green/25 bg-aui-green-soft/50 p-4 text-start">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-aui-green"><Database size={14} />{t('ask.kbTitle')}</p>
              <ul className="mt-2 grid gap-1.5 text-sm text-slate sm:grid-cols-2">
                {kb.map((k, i) => {
                  const Icon = [BookOpen, GraduationCap, Globe, UserRound][i]
                  return <li key={k} className="flex items-center gap-2"><Icon size={15} className="text-aui-teal" />{k}</li>
                })}
              </ul>
            </div>
          </motion.div>
        ) : (
          <div className="space-y-6">
            <AnimatePresence initial={false}>
              {messages.map((m, i) => (
                <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                  {m.role === 'user' ? (
                    <div className="flex justify-end">
                      <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-se-md bg-aui-green px-4 py-2.5 text-[15px] text-white shadow-sm">{m.content}</div>
                    </div>
                  ) : (
                    <AssistantMessage msg={m} msgIndex={i} />
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
            <div ref={endRef} className="h-28" />
          </div>
        )}
      </div>

      {/* input */}
      <div className="sticky bottom-3">
        <form onSubmit={(e) => { e.preventDefault(); send() }}
          className="flex items-end gap-2 rounded-3xl border border-line bg-surface p-2 shadow-xl shadow-aui-green/5 focus-within:border-aui-green/50">
          <textarea
            ref={inputRef} value={input} rows={1} maxLength={1000}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
            placeholder={t('ask.placeholder')}
            className="max-h-40 min-h-[44px] flex-1 resize-none bg-transparent px-3 py-2.5 text-[15px] outline-none placeholder:text-slate/50"
          />
          <button type="submit" disabled={busy || !input.trim()} aria-label={t('ask.send')}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-aui-green text-white transition hover:bg-aui-green-dark disabled:opacity-40">
            <ArrowUp size={20} />
          </button>
        </form>
        <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate/70">
          <ShieldAlert size={12} />{t('ask.privacy')} {t('ask.disclaimer')}
        </p>
      </div>
    </section>
  )
}
