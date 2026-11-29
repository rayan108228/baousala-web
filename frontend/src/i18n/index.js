import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'
import fr from './locales/fr.json'
import ar from './locales/ar.json'

export const LANGUAGES = [
  { code: 'en', label: 'English', short: 'EN', dir: 'ltr' },
  { code: 'fr', label: 'Français', short: 'FR', dir: 'ltr' },
  { code: 'ar', label: 'العربية', short: 'ع', dir: 'rtl' },
]

const saved = localStorage.getItem('baousala.lang')
const start = LANGUAGES.some((l) => l.code === saved) ? saved : 'en'

// Arabic is written right-to-left, so the whole page flips when it is chosen.
function applyDirection(code) {
  const lang = LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0]
  document.documentElement.lang = lang.code
  document.documentElement.dir = lang.dir
}

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, fr: { translation: fr }, ar: { translation: ar } },
  lng: start,
  fallbackLng: 'en',
  interpolation: { escapeValue: false }, // React already escapes text
})

applyDirection(start)
i18n.on('languageChanged', (code) => {
  localStorage.setItem('baousala.lang', code)
  applyDirection(code)
})

export default i18n
