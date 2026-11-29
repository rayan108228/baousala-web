import { Navigate, useLocation } from 'react-router'
import { useAuth } from './AuthContext'
import CompassLogo from '../components/CompassLogo'

/** Shows the page only to signed-in users. Others are sent to the sign-in page. */
export default function RequireAuth({ children, staffOnly = false }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <div className="animate-spin [animation-duration:2.5s]"><CompassLogo size={56} /></div>
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (user.consent_outlook === null) return <Navigate to="/login" replace />
  if (staffOnly && user.role !== 'staff') return <Navigate to="/home" replace />
  return children
}
