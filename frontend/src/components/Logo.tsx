import iconUrl from '/favicon-mountain.svg'

interface LogoProps {
  className?: string
  size?: 'sm' | 'base' | 'lg'
  showSubtitle?: boolean
}

const sizes = {
  sm: { icon: '1.2em', gap: '0.15em', text: '14px' },
  base: { icon: '1.35em', gap: '0.55em', text: '16px' },
  lg: { icon: '1.6em', gap: '0.5em', text: '20px' },
}

export default function Logo({ className = '', size = 'base', showSubtitle = false }: LogoProps) {
  const s = sizes[size]
  return (
    <div className={`inline-flex flex-col items-center ${className}`}>
      <span
        className="inline-flex items-center leading-none"
        style={{ fontSize: s.text, color: '#111', letterSpacing: '0.02em' }}
      >
        <span className="font-semibold" style={{ letterSpacing: '0.06em' }}>见微</span>
        <span
          className="inline-flex items-center justify-center overflow-hidden"
          style={{
            width: s.icon,
            height: s.icon,
            margin: `0 ${s.gap}`,
            borderRadius: '30%',
            background: 'linear-gradient(135deg, #f5f0e8 0%, #ede6d8 100%)',
            border: '1px solid rgba(0,0,0,0.06)',
            boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.8), 0 1px 3px rgba(0,0,0,0.04)',
            flexShrink: 0,
          }}
        >
          <img
            src={iconUrl}
            className="block"
            style={{ width: '92%', height: '92%', objectFit: 'contain', display: 'block' }}
            alt=""
          />
        </span>
        <span className="font-semibold" style={{ letterSpacing: '0.06em' }}>知股</span>
      </span>
      {showSubtitle && (
        <span
          className="font-normal leading-none"
          style={{ fontSize: '10px', color: '#9ca3af', letterSpacing: '0.05em', marginTop: '5px' }}
        >
          新闻冲击波量化系统
        </span>
      )}
    </div>
  )
}
