import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import { Sun, Moon } from 'lucide-react'
import { useTheme } from '../lib/theme'

/** Sun / moon button in the top bar. */
export default function ThemeToggle() {
  const { t } = useTranslation()
  const { dark, setChoice } = useTheme()
  return (
    <button type="button" onClick={() => setChoice(dark ? 'light' : 'dark')} aria-label={dark ? t('theme.light') : t('theme.dark')} title={dark ? t('theme.light') : t('theme.dark')}
      className="relative grid h-9 w-9 place-items-center overflow-hidden rounded-full border border-line bg-surface text-slate transition hover:text-aui-gold">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={dark ? 'moon' : 'sun'} initial={{ rotate: -90, scale: 0.4, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} exit={{ rotate: 90, scale: 0.4, opacity: 0 }} transition={{ duration: 0.25 }}>
          {dark ? <Moon size={17} /> : <Sun size={17} />}
        </motion.span>
      </AnimatePresence>
    </button>
  )
}
