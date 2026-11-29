import { useEffect, useSyncExternalStore } from 'react'
import { api } from './api'

/**
 * Shared Opportunity Radar state for the bell and the Radar page.
 * The bell asks the server every minute which important matches are still unseen,
 * and shows a browser notification when new ones appear (if the student allowed notifications).
 */
let state = { enabled: false, unseen: [], needsInterests: false }
const listeners = new Set()
const emit = () => listeners.forEach((l) => l())

export async function refreshRadarSummary(notifyTitle) {
  try {
    const data = await api('/radar/summary')
    const before = new Set(JSON.parse(localStorage.getItem('baousala.radar.notified') || '[]'))
    const fresh = data.unseen.filter((u) => !before.has(u.id))
    if (fresh.length && notifyTitle && 'Notification' in window && Notification.permission === 'granted') {
      const n = new Notification(notifyTitle(fresh.length), { body: fresh.map((f) => f.subject).join('\n'), icon: '/compass.svg', tag: 'baousala-radar' })
      n.onclick = () => { window.focus(); window.location.assign('/radar') }
    }
    localStorage.setItem('baousala.radar.notified', JSON.stringify([...before, ...fresh.map((f) => f.id)]))
    state = { enabled: data.enabled, unseen: data.unseen, needsInterests: !!data.needsInterests }
  } catch {
    state = { enabled: false, unseen: [], needsInterests: false }
  }
  emit()
}

export function useRadarSummary(notifyTitle) {
  const snap = useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => state)
  useEffect(() => {
    refreshRadarSummary(notifyTitle)
    const id = setInterval(() => refreshRadarSummary(notifyTitle), 60_000)
    return () => clearInterval(id)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return snap
}

/** "In 3 days", "Tomorrow", "Closed"... for a date string like "2026-12-06T11:45". */
export function relativeDay(iso, t) {
  if (!iso) return null
  const d = new Date(iso)
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const days = Math.round((start(d) - start(new Date())) / 86_400_000)
  if (d.getTime() < Date.now()) return { label: t('radar.closed'), days, past: true }
  if (days === 0) return { label: t('radar.today'), days, past: false }
  if (days === 1) return { label: t('radar.tomorrow'), days, past: false }
  return { label: t('radar.inDays', { n: days }), days, past: false }
}
