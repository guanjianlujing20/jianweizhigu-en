import { Outlet, NavLink } from 'react-router-dom'

const navItems = [
  { path: '/', label: '时间线', icon: '⚡' },
  { path: '/search', label: '搜索', icon: '🔍' },
]

export default function Layout() {
  return (
    <div className="min-h-screen flex flex-col" style={{ background: '#08090a' }}>
      {/* Header */}
      <header className="sticky top-0 z-10 flex items-center gap-2 px-5 py-3.5" 
        style={{ background: '#08090a', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
        <span className="text-lg font-[510]" style={{ color: '#f7f8f8', fontFeatureSettings: '"cv01","ss03"' }}>
          <span className="text-[#10b981]">△</span> 见微知股
        </span>
        <span className="text-[10px] font-[510] px-2 py-0.5 rounded-full" 
          style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981' }}>BETA</span>
      </header>

      {/* Main */}
      <main className="flex-1 pb-20">
        <Outlet />
      </main>

      {/* Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 flex backdrop-blur-lg"
        style={{ background: 'rgba(8,9,10,0.95)', borderTop: '1px solid rgba(255,255,255,0.08)', padding: '6px 0', paddingBottom: 'max(6px, env(safe-area-inset-bottom))' }}>
        {navItems.map(item => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) => `flex-1 flex flex-col items-center gap-0.5 py-1.5 text-[11px] font-[510] no-underline transition-colors ${isActive ? 'text-[#10b981]' : 'text-[#62666d]'}`}
          >
            <span className="text-lg">{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
