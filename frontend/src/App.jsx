import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, useLocation, useOutlet } from 'react-router'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'motion/react'
import Navbar from './components/Navbar'
import ErrorBoundary from './components/ErrorBoundary'
import Home from './pages/Home'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Ask from './pages/Ask'
import Radar from './pages/Radar'
import Schedule from './pages/Schedule'
import SpeakUp from './pages/SpeakUp'
import CampusMap from './pages/CampusMap'
import Safety from './pages/Safety'
import Feedback from './pages/Feedback'
import Profile from './pages/Profile'
import { AuthProvider } from './auth/AuthContext'
import RequireAuth from './auth/RequireAuth'
import { sectionForPath } from './sections'

/** Browser tab title for each page, e.g. "Campus Map · Baousala". */
function usePageTitle() {
  const { pathname } = useLocation()
  const { t, i18n } = useTranslation()
  useEffect(() => {
    const section = sectionForPath(pathname)
    const name = section ? t(`nav.${section.key}`) : pathname.startsWith('/profile') ? t('profile.title') : pathname.startsWith('/login') ? t('login.title') : null
    document.title = name ? `${name} · Baousala` : 'Baousala · بوصلة'
  }, [pathname, t, i18n.language])
}

/** Layout for the app itself (after sign-in): menu on top, page below with a smooth transition. */
function AppLayout() {
  const location = useLocation()
  const outlet = useOutlet() // keep the old page visible while it fades out
  return (
    <RequireAuth>
      <Navbar />
      <AnimatePresence mode="wait" onExitComplete={() => { if (!location.hash) window.scrollTo({ top: 0 }) }}>
        <motion.main
          key={location.pathname}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
        >
          {/* a crash in one page shows a friendly message instead of a blank screen */}
          <ErrorBoundary key={location.pathname}>{outlet}</ErrorBoundary>
        </motion.main>
      </AnimatePresence>
    </RequireAuth>
  )
}

function TitleUpdater() {
  usePageTitle()
  return null
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <TitleUpdater />
        <Routes>
          {/* Public pages */}
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />

          {/* App pages: only for signed-in users (checked by the server on every API call too) */}
          <Route element={<AppLayout />}>
            <Route path="/home" element={<Home />} />
            <Route path="/ask" element={<Ask />} />
            <Route path="/radar" element={<Radar />} />
            <Route path="/schedule" element={<Schedule />} />
            <Route path="/speak-up" element={<SpeakUp />} />
            <Route path="/map" element={<CampusMap />} />
            <Route path="/safety" element={<Safety />} />
            <Route path="/feedback" element={<Feedback />} />
            <Route path="/profile" element={<Profile />} />
          </Route>

          <Route path="*" element={<Landing />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
