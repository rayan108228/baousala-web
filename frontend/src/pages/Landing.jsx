import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { motion, AnimatePresence } from 'motion/react'
import { GraduationCap, BriefcaseBusiness, Lock, ArrowRight, Check, ShieldCheck, EyeOff, HeartPulse, MailCheck, Phone } from 'lucide-react'
import CompassLogo from '../components/CompassLogo'
import LanguageSwitcher from '../components/LanguageSwitcher'
import ThemeToggle from '../components/ThemeToggle'
import { SECTIONS } from '../sections'
import { useAuth } from '../auth/AuthContext'

const FEATURES = SECTIONS.filter((s) => s.key !== 'home')
const ACCENTS = ['bg-aui-green', 'bg-aui-teal', 'bg-aui-orange', 'bg-aui-navy', 'bg-aui-magenta', 'bg-aui-amber', 'bg-aui-green']

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: (i = 0) => ({ opacity: 1, y: 0, transition: { delay: 0.08 * i, duration: 0.5, ease: 'easeOut' } }),
}

/* ---------- Header (public) ---------- */
function PublicHeader({ angle }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-surface/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <a href="#top" className="flex items-center gap-3" aria-label="Baousala">
          <CompassLogo angle={angle} size={42} />
          <span className="flex items-baseline gap-2 leading-none">
            <span className="text-[22px] font-bold tracking-tight text-aui-green" style={{ fontFamily: 'var(--font-sans)' }}>Baousala</span>
            <span className="text-base font-semibold text-aui-orange" style={{ fontFamily: 'var(--font-arabic)' }}>بوصلة</span>
          </span>
        </a>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <LanguageSwitcher />
          <Link
            to={user ? '/home' : '/login'}
            className="rounded-full bg-aui-green px-4 py-2 text-sm font-semibold text-white shadow-md shadow-aui-green/20 transition hover:bg-aui-green-dark"
          >
            {user ? t('landing.openApp') : t('landing.signIn')}
          </Link>
        </div>
      </div>
    </header>
  )
}

/* ---------- The interactive compass in the hero ---------- */
function CompassWheel({ active, setActive }) {
  const { t } = useTranslation()
  const pausedUntil = useRef(0)

  // The needle visits each section by itself, until the user clicks one.
  useEffect(() => {
    const id = setInterval(() => {
      if (Date.now() < pausedUntil.current) return
      setActive((i) => (i + 1) % FEATURES.length)
    }, 2600)
    return () => clearInterval(id)
  }, [setActive])

  const choose = (i) => {
    pausedUntil.current = Date.now() + 9000
    setActive(i)
  }

  const current = FEATURES[active]
  return (
    <div className="w-full max-w-[480px]">
      <div className="relative mx-auto aspect-square w-full">
        {/* rings */}
        <div className="absolute inset-[6%] rounded-full border border-aui-green/10" />
        <div className="absolute inset-[17%] rounded-full border border-dashed border-aui-gold/50" />
        <div className="absolute inset-[30%] rounded-full bg-aui-green/5 blur-2xl" />

        {/* compass in the middle */}
        <div className="absolute inset-[29%] drop-shadow-2xl">
          <CompassLogo angle={current.angle} size="100%" />
        </div>

        {/* "N" = AUI at the top */}
        <span className="absolute start-1/2 top-[1%] -translate-x-1/2 rtl:translate-x-1/2 text-xs font-bold tracking-[0.3em] text-aui-gold">N</span>

        {/* one chip per section, placed around the circle at its own angle */}
        {FEATURES.map((s, i) => {
          const rad = (s.angle * Math.PI) / 180
          const x = 50 + 41 * Math.sin(rad)
          const y = 50 - 41 * Math.cos(rad)
          const Icon = s.icon
          const on = i === active
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => choose(i)}
              onMouseEnter={() => choose(i)}
              style={{ left: `${x}%`, top: `${y}%` }}
              title={t(`nav.${s.key}`)}
              className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1.5 text-xs font-semibold shadow-sm transition-all duration-300 sm:px-3 sm:text-[13px] ${
                on ? 'scale-110 border-aui-green bg-aui-green text-white shadow-lg shadow-aui-green/30' : 'border-line bg-surface text-slate hover:border-aui-green/40 hover:text-aui-green'
              }`}
              aria-pressed={on}
            >
              <Icon size={15} />
              <span className="hidden sm:inline">{t(`nav.${s.key}`)}</span>
            </button>
          )
        })}
      </div>

      {/* description of the section the needle points to */}
      <div className="mt-2 h-16 text-center">
        <AnimatePresence mode="wait">
          <motion.p
            key={current.key}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
            className="mx-auto max-w-sm text-sm text-slate"
          >
            <span className="font-semibold text-aui-green">{t(`nav.${current.key}`)}</span> · {t(`desc.${current.key}`)}
          </motion.p>
        </AnimatePresence>
        <p className="mt-1 text-[11px] uppercase tracking-[0.2em] text-slate/60">{t('landing.compassHint')}</p>
      </div>
    </div>
  )
}

/* ---------- Page ---------- */
export default function Landing() {
  const { t } = useTranslation()
  const [active, setActive] = useState(0)
  const how = t('landing.how', { returnObjects: true })
  const privacy = t('landing.privacy', { returnObjects: true })
  const studentItems = t('landing.student.items', { returnObjects: true })
  const staffItems = t('landing.staff.items', { returnObjects: true })
  const privacyIcons = [EyeOff, HeartPulse, MailCheck]

  return (
    <div id="top" className="min-h-screen">
      <PublicHeader angle={FEATURES[active].angle} />

      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 [background-image:radial-gradient(#1A563214_1px,transparent_1px)] [background-size:22px_22px]" />
        <div className="pointer-events-none absolute -top-40 end-[-10%] h-[520px] w-[520px] rounded-full bg-aui-gold/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 start-[-10%] h-[460px] w-[460px] rounded-full bg-aui-teal/15 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-16">
          <div>
            <motion.span variants={fadeUp} initial="hidden" animate="show" custom={0}
              className="inline-flex items-center gap-2 rounded-full border border-aui-green/15 bg-surface/80 px-3 py-1 text-xs font-semibold text-aui-green">
              <span className="h-1.5 w-1.5 rounded-full bg-aui-orange" />
              {t('landing.badge')}
            </motion.span>

            <motion.h1 variants={fadeUp} initial="hidden" animate="show" custom={1}
              className="mt-5 text-5xl font-bold leading-[1.02] tracking-tight text-ink sm:text-6xl lg:text-7xl">
              {t('landing.title1')}<br />
              <span className="relative inline-block text-aui-green">
                {t('landing.title2')}
                <svg className="absolute -bottom-2 start-0 h-3 w-full" viewBox="0 0 300 12" preserveAspectRatio="none" aria-hidden="true">
                  <motion.path d="M2 9 C 80 2, 200 2, 298 7" fill="none" stroke="#F7C668" strokeWidth="5" strokeLinecap="round"
                    initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.6, duration: 0.9, ease: 'easeInOut' }} />
                </svg>
              </span>
            </motion.h1>

            <motion.p variants={fadeUp} initial="hidden" animate="show" custom={2}
              className="mt-6 max-w-xl text-lg leading-relaxed text-slate">
              {t('landing.lead')}
            </motion.p>

            <motion.div variants={fadeUp} initial="hidden" animate="show" custom={3} className="mt-8 grid max-w-xl gap-3 sm:grid-cols-2">
              <Link to="/login?role=student"
                className="group flex items-center justify-between gap-3 rounded-2xl bg-aui-green px-5 py-4 text-white shadow-lg shadow-aui-green/25 transition hover:-translate-y-0.5 hover:bg-aui-green-dark">
                <span className="flex items-center gap-3 font-semibold"><GraduationCap size={22} />{t('landing.ctaStudent')}</span>
                <ArrowRight size={18} className="transition group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1" />
              </Link>
              <Link to="/login?role=staff"
                className="group flex items-center justify-between gap-3 rounded-2xl border border-aui-green/20 bg-surface px-5 py-4 text-aui-green transition hover:-translate-y-0.5 hover:border-aui-green/50 hover:shadow-lg hover:shadow-aui-green/10">
                <span className="flex items-center gap-3 font-semibold"><BriefcaseBusiness size={22} />{t('landing.ctaStaff')}</span>
                <ArrowRight size={18} className="transition group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1" />
              </Link>
            </motion.div>

            <motion.p variants={fadeUp} initial="hidden" animate="show" custom={4} className="mt-4 flex items-center gap-2 text-sm text-slate">
              <ShieldCheck size={16} className="text-aui-teal" />
              {t('landing.communityOnly')}
            </motion.p>
          </div>

          <motion.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2, duration: 0.6 }}
            className="flex justify-center">
            <CompassWheel active={active} setActive={setActive} />
          </motion.div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <motion.div variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-80px' }} className="max-w-2xl">
          <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">{t('landing.featuresTitle')}</h2>
          <p className="mt-2 text-slate">{t('landing.featuresSub')}</p>
        </motion.div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((s, i) => {
            const Icon = s.icon
            return (
              <motion.div key={s.key} variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} custom={i}
                className={`group relative overflow-hidden rounded-2xl border border-line bg-surface p-5 transition hover:-translate-y-1 hover:shadow-xl hover:shadow-aui-green/5 ${i === 0 ? 'lg:col-span-2 lg:row-span-1' : ''}`}>
                <div className="flex items-start justify-between">
                  <span className={`grid h-11 w-11 place-items-center rounded-xl text-white ${ACCENTS[i]}`}><Icon size={22} /></span>
                  <span className="flex items-center gap-1 rounded-full bg-paper px-2 py-1 text-[11px] font-semibold text-slate/80">
                    <Lock size={11} />{t('landing.locked')}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-ink">{t(`nav.${s.key}`)}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate">{t(`desc.${s.key}`)}</p>
              </motion.div>
            )
          })}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="bg-surface py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <motion.div variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }}>
            <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">{t('landing.howTitle')}</h2>
            <p className="mt-2 text-slate">{t('landing.howSub')}</p>
          </motion.div>
          <ol className="relative mt-10 grid gap-6 md:grid-cols-4">
            <div className="absolute inset-x-[12%] top-6 hidden h-px bg-gradient-to-r from-aui-green/10 via-aui-gold to-aui-green/10 md:block" />
            {how.map((step, i) => (
              <motion.li key={i} variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} custom={i} className="relative">
                <span className="relative z-10 grid h-12 w-12 place-items-center rounded-full bg-aui-green text-lg font-bold text-white ring-8 ring-white">{i + 1}</span>
                <h3 className="mt-4 font-bold text-ink">{step.t}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate">{step.d}</p>
              </motion.li>
            ))}
          </ol>
        </div>
      </section>

      {/* STUDENT / STAFF */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <motion.h2 variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          {t('landing.rolesTitle')}
        </motion.h2>
        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          <motion.div variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }}
            className="relative overflow-hidden rounded-3xl bg-aui-green p-7 text-white sm:p-9">
            <div className="pointer-events-none absolute -end-16 -top-16 h-56 w-56 rounded-full bg-aui-gold/25 blur-2xl" />
            <GraduationCap size={34} className="relative text-aui-gold" />
            <h3 className="relative mt-4 text-2xl font-bold">{t('landing.student.title')}</h3>
            <ul className="relative mt-5 space-y-3">
              {studentItems.map((it) => (
                <li key={it} className="flex gap-3 text-white/90"><Check size={18} className="mt-0.5 shrink-0 text-aui-gold" />{it}</li>
              ))}
            </ul>
            <Link to="/login?role=student" className="relative mt-7 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 font-semibold text-[#1A5632] transition hover:bg-aui-gold">
              {t('landing.student.cta')}<ArrowRight size={16} className="rtl:-scale-x-100" />
            </Link>
          </motion.div>

          <motion.div variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} custom={1}
            className="relative overflow-hidden rounded-3xl border border-line bg-surface p-7 sm:p-9">
            <div className="pointer-events-none absolute -end-16 -top-16 h-56 w-56 rounded-full bg-aui-teal/10 blur-2xl" />
            <BriefcaseBusiness size={34} className="relative text-aui-teal" />
            <h3 className="relative mt-4 text-2xl font-bold text-ink">{t('landing.staff.title')}</h3>
            <ul className="relative mt-5 space-y-3">
              {staffItems.map((it) => (
                <li key={it} className="flex gap-3 text-slate"><Check size={18} className="mt-0.5 shrink-0 text-aui-teal" />{it}</li>
              ))}
            </ul>
            <Link to="/login?role=staff" className="relative mt-7 inline-flex items-center gap-2 rounded-full bg-aui-teal px-5 py-2.5 font-semibold text-white transition hover:brightness-110">
              {t('landing.staff.cta')}<ArrowRight size={16} className="rtl:-scale-x-100" />
            </Link>
          </motion.div>
        </div>
      </section>

      {/* PRIVACY */}
      <section className="relative overflow-hidden bg-aui-green-dark py-16 text-white">
        <div className="pointer-events-none absolute inset-0 [background-image:radial-gradient(#F7C66818_1px,transparent_1px)] [background-size:22px_22px]" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <motion.h2 variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} className="max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
            {t('landing.privacyTitle')}
          </motion.h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {privacy.map((p, i) => {
              const Icon = privacyIcons[i]
              return (
                <motion.div key={i} variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} custom={i}
                  className="rounded-2xl border border-white/10 bg-surface/5 p-6 backdrop-blur">
                  <Icon size={24} className="text-aui-gold" />
                  <h3 className="mt-3 font-bold">{p.t}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-white/75">{p.d}</p>
                </motion.div>
              )
            })}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-surface">
        <div className="bg-aui-orange/10">
          <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 text-sm font-semibold text-aui-orange sm:px-6">
            <Phone size={16} />
            {t('landing.emergency')}
          </div>
        </div>
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-8 text-sm text-slate sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <CompassLogo angle={FEATURES[active].angle} size={30} />
            <span className="font-bold text-aui-green">Baousala</span>
            <span style={{ fontFamily: 'var(--font-arabic)' }} className="text-aui-orange">بوصلة</span>
          </div>
          <div className="space-y-1 sm:text-end">
            <p>{t('landing.footer')}</p>
            <p className="text-xs text-slate/70">{t('landing.sources')}</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
