import { useRef } from 'react'
import { motion } from 'motion/react'

/**
 * The Baousala compass. The needle turns to a new direction for every section.
 * It always takes the SHORTEST way round (e.g. from 315° to 0° it turns +45°, not -315°).
 */
export default function CompassLogo({ angle = 0, size = 44 }) {
  const current = useRef(angle)
  let diff = ((angle - current.current) % 360 + 540) % 360 - 180
  current.current = current.current + diff

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <defs>
        <radialGradient id="cmp-face" cx="50%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#21693E" />
          <stop offset="100%" stopColor="#10391F" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="url(#cmp-face)" />
      <circle cx="32" cy="32" r="25" fill="none" stroke="#F7C668" strokeOpacity=".45" strokeWidth="1.2" />
      {/* 8 small ticks, one per section */}
      {Array.from({ length: 8 }).map((_, i) => (
        <line
          key={i}
          x1="32" y1={i % 2 ? 9.5 : 8} x2="32" y2={i % 2 ? 12 : 13}
          stroke="#F7C668" strokeWidth={i % 2 ? 1.2 : 2} strokeLinecap="round"
          strokeOpacity={i % 2 ? 0.6 : 1}
          transform={`rotate(${i * 45} 32 32)`}
        />
      ))}
      {/* The needle */}
      <motion.g
        initial={false}
        animate={{ rotate: current.current }}
        transition={{ type: 'spring', stiffness: 90, damping: 11, mass: 0.9 }}
      >
        <path d="M32 14 L36.5 32 L32 50 L27.5 32 Z" fill="#FFFFFF" fillOpacity=".92" />
        <path d="M32 14 L36.5 32 L27.5 32 Z" fill="#F7C668" />
      </motion.g>
      <circle cx="32" cy="32" r="3.2" fill="#10391F" stroke="#F7C668" strokeWidth="1.8" />
    </svg>
  )
}
