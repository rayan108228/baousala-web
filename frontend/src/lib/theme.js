import { useSyncExternalStore } from 'react'

/**
 * Light / dark / system theme. The choice is remembered in this browser.
 * "system" follows the computer's own setting.
 */
const KEY = 'baousala.theme'
const media = window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set()

export function getThemeChoice() {
  const v = localStorage.getItem(KEY)
  return v === 'light' || v === 'dark' ? v : 'system'
}

export function isDark(choice = getThemeChoice()) {
  return choice === 'dark' || (choice === 'system' && media.matches)
}

function apply() {
  document.documentElement.classList.toggle('dark', isDark())
  listeners.forEach((l) => l())
}

export function setThemeChoice(choice) {
  if (choice === 'system') localStorage.removeItem(KEY)
  else localStorage.setItem(KEY, choice)
  apply()
}

media.addEventListener('change', apply)
apply() // run once at start-up, before the first paint

export function useTheme() {
  const choice = useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, getThemeChoice)
  return { choice, dark: isDark(choice), setChoice: setThemeChoice }
}
