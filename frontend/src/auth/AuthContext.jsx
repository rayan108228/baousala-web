import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from '../lib/api'

/**
 * Keeps track of who is signed in. The truth always comes from the server
 * (GET /api/auth/me reads the secure session cookie), never from localStorage.
 */
const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const { user } = await api('/auth/me')
      setUser(user)
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { refresh() }, [refresh])

  const logout = useCallback(async () => {
    try { await api('/auth/logout', { method: 'POST' }) } finally { setUser(null) }
  }, [])

  return (
    <AuthContext.Provider value={{ user, setUser, loading, refresh, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
