import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { motion } from 'motion/react'
import { Phone, PhoneCall, ShieldAlert, HeartPulse, Brain, ShieldX, Footprints, MapPin, Navigation, Search, ExternalLink, BookOpen, Siren } from 'lucide-react'
import { CONTENT, EMERGENCY, NUMBERS, OFFICES, SOURCES } from '../data/safetyContent'

const SECTION_STYLE = {
  sick: { icon: HeartPulse, color: 'bg-red-600', soft: 'bg-red-50 border-red-200' },
  psych: { icon: Brain, color: 'bg-aui-teal', soft: 'bg-aui-teal/5 border-aui-teal/25' },
  harassment: { icon: ShieldX, color: 'bg-aui-magenta', soft: 'bg-aui-magenta/5 border-aui-magenta/25' },
  unsafe: { icon: Footprints, color: 'bg-aui-navy', soft: 'bg-aui-navy/5 border-aui-navy/20' },
}
// Building positions for Google Maps directions (same data as the Campus Map).
const COORDS = { '9': [33.53871, -5.10851], '26': [33.54036, -5.10547], '7': [33.53781, -5.10781], '6': [33.53826, -5.10729], '8B': [33.53827, -5.10825], '39': [33.54213, -5.10429] }

function CallButton({ tel, label, big }) {
  return (
    <a href={`tel:${tel}`} className={`inline-flex items-center gap-2 rounded-full font-bold transition ${big ? 'bg-white px-5 py-3 text-lg text-red-600 shadow-lg hover:bg-red-100' : 'bg-surface/90 px-3 py-1.5 text-sm text-ink ring-1 ring-line hover:ring-aui-green'}`} dir="ltr">
      <PhoneCall size={big ? 20 : 15} />{label}
    </a>
  )
}

export default function Safety() {
  const { i18n } = useTranslation()
  const c = CONTENT[i18n.language] || CONTENT.en
  const [filter, setFilter] = useState('')
  const numbers = useMemo(() => NUMBERS.filter((n) => !filter || (c.numbers[n.key] + ' ' + n.ext).toLowerCase().includes(filter.toLowerCase())), [filter, c])

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="flex items-center gap-2 text-2xl font-bold text-ink sm:text-3xl"><ShieldAlert size={26} className="text-red-600" />{c.title}</h1>
      <p className="mt-1 text-slate">{c.sub}</p>

      {/* emergency banner */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
        className="relative mt-6 overflow-hidden rounded-3xl bg-gradient-to-br from-red-600 to-red-800 p-6 text-white shadow-xl shadow-red-900/20 sm:p-8">
        <div className="pointer-events-none absolute -end-10 -top-10 h-48 w-48 rounded-full bg-surface/10 blur-2xl" />
        <div className="relative flex flex-wrap items-center gap-6">
          <motion.span animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 1.6, repeat: Infinity }} className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-surface/15 ring-1 ring-white/30">
            <Siren size={32} />
          </motion.span>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-bold sm:text-2xl">{c.emergencyTitle}</h2>
            <p className="mt-1 text-white/85">{c.emergencyText}</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <CallButton big tel={EMERGENCY.tel} label={EMERGENCY.display} />
              <span className="rounded-full bg-surface/15 px-4 py-2 text-lg font-bold ring-1 ring-white/30">{c.ext} {EMERGENCY.ext}</span>
              <span className="text-sm text-white/80" dir="ltr">{c.fromAbroad}: {EMERGENCY.intl}</span>
              <span className="text-sm text-white/80">· {c.police}</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* quick links */}
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Object.keys(SECTION_STYLE).map((k, i) => {
          const s = SECTION_STYLE[k]
          const Icon = s.icon
          return (
            <motion.a key={k} href={`#${k}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }}
              className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 font-semibold text-ink transition hover:-translate-y-0.5 hover:shadow-lg">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white ${s.color}`}><Icon size={20} /></span>{c.quick[k]}
            </motion.a>
          )
        })}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* what to do */}
        <div className="min-w-0 space-y-5">
          {Object.keys(SECTION_STYLE).map((k) => {
            const s = SECTION_STYLE[k]
            const sec = c.sections[k]
            const Icon = s.icon
            return (
              <motion.article key={k} id={k} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
                className={`scroll-mt-36 rounded-3xl border p-5 sm:p-6 ${s.soft}`}>
                <h2 className="flex items-center gap-3 text-xl font-bold text-ink">
                  <span className={`grid h-10 w-10 place-items-center rounded-xl text-white ${s.color}`}><Icon size={20} /></span>{sec.title}
                </h2>
                <ol className="mt-4 space-y-3">
                  {sec.steps.map((st, i) => (
                    <li key={i} className="flex gap-3">
                      <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold text-white ${s.color}`}>{i + 1}</span>
                      <div className="min-w-0">
                        <p className="leading-relaxed text-ink">{st.t}</p>
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate/70"><BookOpen size={11} />{c.sourceLabel}: {SOURCES[st.src]}</p>
                      </div>
                    </li>
                  ))}
                </ol>
                {k === 'sick' && <div className="mt-4 flex flex-wrap gap-2"><CallButton tel="0535862222" label={`2222 · ${c.offices.security.name}`} /><CallButton tel="0535862057" label={`2057 · ${c.offices.health.name}`} /><CallButton tel="0535863333" label={`3333 · ${c.offices.housing.name}`} /></div>}
                {k === 'psych' && <div className="mt-4 flex flex-wrap gap-2"><CallButton tel="0535862034" label={`2034 · ${c.offices.counseling6.name}`} /><a href="mailto:counselor@aui.ma" className="inline-flex items-center gap-2 rounded-full bg-surface/90 px-3 py-1.5 text-sm font-bold text-ink ring-1 ring-line hover:ring-aui-green">counselor@aui.ma</a></div>}
                {k === 'harassment' && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <CallButton tel="0535862323" label="2323 · CCSO" />
                    <a href="mailto:CCSO@aui.ma" className="inline-flex items-center gap-2 rounded-full bg-surface/90 px-3 py-1.5 text-sm font-bold text-ink ring-1 ring-line hover:ring-aui-green">CCSO@aui.ma</a>
                    <a href={sec.formUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-aui-magenta px-3 py-1.5 text-sm font-bold text-white hover:brightness-110"><ExternalLink size={14} />forms.office.com</a>
                  </div>
                )}
                {k === 'unsafe' && <div className="mt-4 flex flex-wrap gap-2"><CallButton tel="19" label={`19 · ${c.numbers.police}`} /><CallButton tel="0535862222" label={`05 35 86 22 22 · ${c.offices.security.name}`} /></div>}
              </motion.article>
            )
          })}
        </div>

        {/* where to go + numbers */}
        <aside className="min-w-0 space-y-6">
          <div className="rounded-3xl border border-line bg-surface p-5">
            <h2 className="flex items-center gap-2 font-bold text-ink"><MapPin size={18} className="text-aui-green" />{c.officesTitle}</h2>
            <ul className="mt-3 space-y-3">
              {OFFICES.map((o) => {
                const info = c.offices[o.id]
                const [lat, lon] = COORDS[o.building]
                return (
                  <li key={o.id} className="rounded-2xl bg-paper/70 p-3">
                    <p className="font-semibold text-ink">{info.name}</p>
                    <p className="text-sm text-slate">{info.where}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5 text-xs font-semibold">
                      <a href={`tel:${o.tel}`} className="flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-ink ring-1 ring-line" dir="ltr"><Phone size={12} />{o.ext}</a>
                      <Link to={`/map?place=${encodeURIComponent(o.building)}`} className="flex items-center gap-1 rounded-full bg-aui-green-soft px-2.5 py-1 text-aui-green"><MapPin size={12} />{c.showOnMap}</Link>
                      <a href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=walking`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-slate ring-1 ring-line"><Navigation size={12} />{c.directions}</a>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="rounded-3xl border border-line bg-surface p-5">
            <h2 className="flex items-center gap-2 font-bold text-ink"><Phone size={18} className="text-aui-orange" />{c.numbersTitle}</h2>
            <p className="mt-1 text-xs text-slate">{c.numbersHelp}</p>
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-line px-2.5">
              <Search size={15} className="text-slate/60" />
              <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={c.filter} className="w-full bg-transparent py-2 text-sm outline-none" />
            </div>
            <ul className="mt-2 divide-y divide-line">
              {numbers.map((n) => (
                <li key={n.key} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0 text-ink">{c.numbers[n.key]}</span>
                  {n.tel ? <a href={`tel:${n.tel}`} className="shrink-0 font-mono font-bold text-aui-green hover:underline" dir="ltr">{n.ext}</a>
                    : <span className="shrink-0 font-mono font-bold text-slate" dir="ltr">{n.ext}</span>}
                </li>
              ))}
            </ul>
            <p className="mt-2 flex items-center gap-1 text-[11px] text-slate/70"><BookOpen size={11} />{c.sourceLabel}: {SOURCES.HB}</p>
          </div>
        </aside>
      </div>

      <p className="mt-8 rounded-2xl bg-paper p-4 text-xs text-slate">{c.sourcesNote}</p>
    </section>
  )
}
