import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import { LogOut, UserRound, Settings } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'

/** Round avatar with the user's initials. Opens a small menu (full Profile page comes in Task 10). */
export default function ProfileMenu() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const box = useRef(null)

  useEffect(() => {
    const onClick = (e) => box.current && !box.current.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onClick); document.removeEventListener('keydown', onKey) }
  }, [])

  if (!user) return null
  const initials = user.full_name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('')

  return (
    <div className="relative" ref={box}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-label={t('nav.profile')} aria-expanded={open}
        className="grid h-9 w-9 place-items-center rounded-full bg-aui-green text-sm font-bold text-white ring-2 ring-aui-gold/60 transition hover:ring-aui-gold">
        {initials || <UserRound size={18} />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            className="absolute end-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-line bg-surface shadow-xl shadow-black/5"
          >
            <div className="flex items-center gap-3 border-b border-line p-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-aui-green font-bold text-white">{initials}</span>
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink">{user.full_name}</p>
                <p className="truncate text-xs text-slate" dir="ltr">{user.email}</p>
                <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${user.role === 'staff' ? 'bg-aui-teal/15 text-aui-teal' : 'bg-aui-gold/30 text-aui-orange'}`}>
                  {t(`nav.roles.${user.role}`)}
                </span>
              </div>
            </div>
            <button type="button" onClick={() => { setOpen(false); navigate('/profile') }}
              className="flex w-full items-center gap-2.5 border-b border-line px-4 py-3 text-sm font-semibold text-slate transition hover:bg-paper hover:text-aui-green">
              <Settings size={16} />{t('profile.menu')}
            </button>
            <button type="button"
              onClick={async () => { navigate('/', { replace: true }); await logout() }}
              className="flex w-full items-center gap-2.5 px-4 py-3 text-sm font-semibold text-slate transition hover:bg-paper hover:text-red-600">
              <LogOut size={16} className="rtl:-scale-x-100" />{t('nav.signOut')}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
