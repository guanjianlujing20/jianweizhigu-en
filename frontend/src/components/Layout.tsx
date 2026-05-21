import { Outlet, NavLink } from 'react-router-dom'

const navItems = [
  { path: '/', label: '新闻', desc: '新闻视角' },
  { path: '/market', label: '市场', desc: '股票视角' },
  { path: '/daily', label: '日报', desc: '每日综述' },
  { path: '/about', label: '关于', desc: '关于见微知股' },
  { path: '/feedback', label: '反馈', desc: '意见与建议' },
  { path: '/sources', label: '信源', desc: '数据来源' },
]

export default function Layout() {
  return (
    <div className="min-h-screen flex" style={{ background: '#08090a' }}>
      {/* Left Sidebar */}
      <aside className="hidden md:flex flex-col w-56 shrink-0 h-screen sticky top-0" 
        style={{ background: '#0a0b0c', borderRight: '1px solid rgba(255,255,255,0.06)' }}>
        
        {/* Logo */}
        <div className="px-5 pt-6 pb-5" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <h1 className="text-base font-[510] tracking-tight" style={{ color: '#f7f8f8', fontFeatureSettings: '"cv01","ss03"' }}>
            见微知股
          </h1>
          <p className="text-[11px] mt-0.5" style={{ color: '#62666d' }}>
            新闻冲击波量化系统
          </p>
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-3 px-2 space-y-0.5">
          {navItems.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                `flex flex-col gap-0 px-3 py-2.5 rounded-lg text-sm transition-all no-underline ${
                  isActive 
                    ? 'text-[#f7f8f8]' 
                    : 'text-[#62666d] hover:text-[#8a8f98]'
                }`
              }
              style={({ isActive }) => isActive ? { background: 'rgba(94,106,210,0.12)' } : {}}
            >
              <span className="text-sm font-[510]" style={{ fontFeatureSettings: '"cv01","ss03"' }}>{item.label}</span>
              <span className="text-[11px]" style={{ color: 'inherit', opacity: 0.5 }}>{item.desc}</span>
            </NavLink>
          ))}
        </nav>

        {/* Footer */}
        <div className="px-5 py-4 text-[10px]" style={{ color: '#444', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          v0.1 · 数据仅供参考
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-20 flex items-center gap-2 px-4 py-3" 
        style={{ background: '#08090a', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <h1 className="text-sm font-[510]" style={{ color: '#f7f8f8' }}>见微知股</h1>
        <span className="text-[10px] px-1.5 py-0.5 rounded ml-auto" 
          style={{ background: 'rgba(245,158,11,0.12)', color: '#f59e0b' }}>BETA</span>
      </div>

      {/* Main Content */}
      <main className="flex-1 min-h-screen md:pt-0 pt-12">
        <Outlet />
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 flex backdrop-blur-lg z-20"
        style={{ background: 'rgba(8,9,10,0.95)', borderTop: '1px solid rgba(255,255,255,0.08)', padding: '4px 0', paddingBottom: 'max(4px, env(safe-area-inset-bottom))' }}>
        {navItems.slice(0, 4).map(item => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) =>
              `flex-1 flex flex-col items-center gap-0 py-1.5 text-[10px] font-[510] no-underline transition-colors ${
                isActive ? 'text-[#5e6ad2]' : 'text-[#444]'
              }`
            }
          >
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
