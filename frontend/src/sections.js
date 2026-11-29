import { House, Sparkles, Radar, CalendarClock, Megaphone, Map, ShieldPlus, MessageSquareHeart } from 'lucide-react'

// The 8 sections of Baousala, in the order they appear in the menu.
// "angle" is where the compass needle points when this section is open:
// each section gets its own direction (N, NE, E, SE, S, SW, W, NW).
export const SECTIONS = [
  { key: 'home', path: '/home', icon: House, angle: 0, task: 2 },
  { key: 'ask', path: '/ask', icon: Sparkles, angle: 45, task: 4 },
  { key: 'radar', path: '/radar', icon: Radar, angle: 90, task: 5 },
  { key: 'schedule', path: '/schedule', icon: CalendarClock, angle: 135, task: 6 },
  { key: 'speakup', path: '/speak-up', icon: Megaphone, angle: 180, task: 7 },
  { key: 'map', path: '/map', icon: Map, angle: 225, task: 8 },
  { key: 'safety', path: '/safety', icon: ShieldPlus, angle: 270, task: 9 },
  { key: 'feedback', path: '/feedback', icon: MessageSquareHeart, angle: 315, task: 10 },
]

export function sectionForPath(pathname) {
  return SECTIONS.find((s) => pathname.startsWith(s.path)) ?? null  // e.g. /profile is not one of the 8 sections
}
