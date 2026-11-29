import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import { Bell, Radar, Clock } from 'lucide-react'
import { useRadarSummary, relativeDay } from '../lib/radar'

/** Bell in the top bar: important Radar matches the student hasn't opened yet. */
export default function NotificationBell() {
  const { t } = useTranslation()
  const summary = useRadarSummary((n) => t('radar.notif.title', { count: n, n }))
  const [open, setOpen] = useState(false)
  const box = useRef(null)

  useEffect(() => {
    const onClick = (e) => box.current && !box.current.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  if (!summary.enabled) return null
  const count = summary.unseen.length

  return (
    <div className="relative" ref={box}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-label={t('radar.bell.title')}
        className="relative grid h-9 w-9 place-items-center rounded-full border border-line bg-surface text-slate transition hover:text-aui-green">
        <motion.span animate={count ? { rotate: [0, -14, 12, -8, 0] } : {}} transition={{ duration: 0.8, repeat: count ? Infinity : 0, repeatDelay: 4 }}>
          <Bell size={18} />
        </motion.span>
        {count > 0 && (
          <span className="absolute -end-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-aui-orange px-1 text-[10px] font-bold text-white ring-2 ring-surface">{count}</span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }} transition={{ duration: 0.16 }}
            className="absolute end-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-line bg-surface shadow-xl shadow-black/5">
            <p className="border-b border-line px-4 py-3 text-sm font-bold text-ink">{t('radar.bell.title')}</p>
            {summary.needsInterests ? (
              <p className="px-4 py-4 text-sm text-slate">{t('radar.bell.setup')}</p>
            ) : count === 0 ? (
              <p className="px-4 py-4 text-sm text-slate">{t('radar.bell.empty')}</p>
            ) : (
              <ul className="max-h-72 overflow-auto">
                {summary.unseen.map((u) => {
                  const dl = relativeDay(u.deadline, t)
                  return (
                    <li key={u.id} className="border-b border-line/60 px-4 py-3 last:border-0">
                      <p className="text-sm font-semibold leading-snug text-ink">{u.subject}</p>
                      <p className="mt-1 flex items-center gap-2 text-xs text-slate">
                        <span className={`rounded-full px-1.5 py-px font-bold ${u.importance === 'high' ? 'bg-aui-orange text-white' : 'bg-aui-gold/40 text-aui-orange'}`}>{t(`radar.importance.${u.importance}`)}</span>
                        {dl && <span className="flex items-center gap-1"><Clock size={11} />{dl.label}</span>}
                      </p>
                    </li>
                  )
                })}
              </ul>
            )}
            <Link to="/radar" onClick={() => setOpen(false)} className="flex items-center justify-center gap-2 bg-paper px-4 py-2.5 text-sm font-semibold text-aui-green hover:bg-aui-green-soft">
              <Radar size={15} />{t('radar.bell.open')}
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
