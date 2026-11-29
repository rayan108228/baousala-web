import { useState } from 'react'
import { NavLink, Link, useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import { Menu, X } from 'lucide-react'
import CompassLogo from './CompassLogo'
import LanguageSwitcher from './LanguageSwitcher'
import ProfileMenu from './ProfileMenu'
import NotificationBell from './NotificationBell'
import ThemeToggle from './ThemeToggle'
import { SECTIONS, sectionForPath } from '../sections'

export default function Navbar() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const active = sectionForPath(pathname)
  const [drawer, setDrawer] = useState(false)

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-surface/85 backdrop-blur-xl">
      {/* Row 1: logo, language, profile */}
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/home" className="flex items-center gap-3" aria-label="Baousala">
          <CompassLogo angle={(active?.angle ?? 0)} size={42} />
          <div className="leading-none">
            <div className="flex items-baseline gap-2">
              <span className="text-[22px] font-bold tracking-tight text-aui-green" style={{ fontFamily: 'var(--font-sans)' }}>Baousala</span>
              <span className="text-base font-semibold text-aui-orange" style={{ fontFamily: 'var(--font-arabic)' }}>بوصلة</span>
            </div>
            <span className="hidden text-xs text-slate sm:block">{t('brand.tagline')}</span>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
          <NotificationBell />
          <ProfileMenu />
          <button
            type="button"
            onClick={() => setDrawer(true)}
            aria-label={t('nav.menu')}
            className="grid h-9 w-9 place-items-center rounded-full border border-line lg:hidden"
          >
            <Menu size={18} />
          </button>
        </div>
      </div>

      {/* Row 2: the 8 sections (large screens). The green pill slides to the section you click. */}
      <nav className="mx-auto hidden max-w-7xl px-4 pb-2.5 sm:px-6 lg:block" aria-label="Main">
        <ul className="flex items-center gap-1">
          {SECTIONS.map((s) => {
            const isActive = s.key === active?.key
            const Icon = s.icon
            return (
              <li key={s.key} className="relative">
                <NavLink
                  to={s.path}
                  end
                  title={t(`nav.${s.key}`)}
                  className={`relative z-10 flex items-center gap-2 rounded-full px-3.5 py-2 text-[15px] font-semibold transition-colors ${isActive ? 'text-white' : 'text-slate hover:text-aui-green'}`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="nav-pill"
                      className="absolute inset-0 -z-10 rounded-full bg-aui-green shadow-md shadow-aui-green/25"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    >
                      <span className="absolute inset-x-5 -bottom-[3px] h-[3px] rounded-full bg-aui-gold" />
                    </motion.span>
                  )}
                  <Icon size={17} strokeWidth={2.2} />
                  <span className={`whitespace-nowrap ${isActive ? '' : 'hidden xl:inline'}`}>{t(`nav.${s.key}`)}</span>
                </NavLink>
              </li>
            )
          })}
        </ul>
      </nav>

      {/* Small screens: slide-in menu */}
      <AnimatePresence>
        {drawer && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-black/30 lg:hidden"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setDrawer(false)}
            />
            <motion.aside
              className="fixed inset-y-0 end-0 z-50 flex w-72 flex-col bg-surface p-4 shadow-2xl lg:hidden"
              initial={{ x: 'var(--drawer-from)' }} animate={{ x: 0 }} exit={{ x: 'var(--drawer-from)' }}
              transition={{ type: 'spring', stiffness: 320, damping: 34 }}
              style={{ '--drawer-from': document.documentElement.dir === 'rtl' ? '-100%' : '100%' }}
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="font-semibold text-aui-green">{t('nav.menu')}</span>
                <button type="button" onClick={() => setDrawer(false)} aria-label={t('nav.close')} className="grid h-9 w-9 place-items-center rounded-full border border-line">
                  <X size={18} />
                </button>
              </div>
              <ul className="flex flex-col gap-1">
                {SECTIONS.map((s) => {
                  const Icon = s.icon
                  const isActive = s.key === active?.key
                  return (
                    <li key={s.key}>
                      <NavLink
                        to={s.path}
                        end
                        onClick={() => setDrawer(false)}
                        className={`flex items-center gap-3 rounded-xl px-3 py-2.5 font-semibold transition ${isActive ? 'bg-aui-green text-white' : 'text-slate hover:bg-aui-green-soft hover:text-aui-green'}`}
                      >
                        <Icon size={18} />
                        {t(`nav.${s.key}`)}
                      </NavLink>
                    </li>
                  )
                })}
              </ul>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </header>
  )
}
