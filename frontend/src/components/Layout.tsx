import { Outlet, NavLink } from 'react-router-dom'
import Logo from './Logo'

const navItems = [
  { path: '/', label: '新闻', desc: '新闻视角' },
  { path: '/market', label: '市场', desc: '公司视角' },
  { path: '/daily', label: '日报', desc: '每日综述' },
  { path: '/about', label: '关于', desc: '关于见微知股' },
  { path: '/feedback', label: '反馈', desc: '意见与建议' },
  { path: '/sources', label: '信源', desc: '数据来源' },
]

export default function Layout() {
  return (
    <div className="flex min-h-screen w-full min-w-0 overflow-x-hidden" style={{ background: '#f5f5f5' }}>
      {/* Left Sidebar */}
      <aside className="hidden md:flex flex-col w-[200px] shrink-0 h-screen sticky top-0"
        style={{ background: '#ffffff', borderRight: '1px solid #e8e8e8' }}>

        {/* Logo — sidebar brand container */}
        <div className="flex items-center justify-center mx-auto w-full min-h-[100px] px-3 py-4"
          style={{ borderBottom: '1px solid #f0f0f0' }}>
          <div
            className="flex items-center justify-center w-full max-w-[190px] mx-auto px-[18px] py-[25px]"
            style={{
              borderRadius: '14px',
              border: '1px solid #eeeeee',
              background: '#fafafa',
            }}
          >
            <Logo size="lg" />
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-3 px-2 space-y-0.5">
          {navItems.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                `flex flex-col gap-0 px-3 py-3 rounded-lg text-base transition-all no-underline ${
                  isActive ? 'font-medium' : ''
                }`
              }
              style={({ isActive }) => ({
                color: isActive ? '#111' : '#6b7280',
                background: isActive ? '#f0f0f0' : 'transparent',
              })}
            >
              <span className="text-base">{item.label}</span>
              <span className="text-sm" style={{ color: 'inherit', opacity: 0.5 }}>{item.desc}</span>
            </NavLink>
          ))}
        </nav>

        {/* Market Toggle */}
        <a href="/us/" className="flex items-center gap-1.5 px-3 py-2.5 mx-2 no-underline rounded-lg hover:opacity-70 transition-opacity"
          style={{ color: '#6b7280', fontSize: '13px' }}>
          <span>美股</span>
          <span style={{ fontSize: '11px' }}>→</span>
        </a>

        {/* Footer */}
        <div className="px-5 py-4 text-xs" style={{ color: '#ccc', borderTop: '1px solid #f0f0f0' }}>
          v0.2 · 数据仅供参考
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-20 flex items-center gap-2 px-4 py-3" 
        style={{ background: '#ffffff', borderBottom: '1px solid #e8e8e8' }}>
        <h1 className="text-sm font-semibold" style={{ color: '#111' }}>
          <Logo />
        </h1>
        <span className="text-[10px] px-1.5 py-0.5 rounded ml-auto" 
          style={{ background: 'rgba(217,119,6,0.1)', color: '#d97706' }}>BETA</span>
        <a href="/us/" className="text-[10px] px-1.5 py-0.5 no-underline ml-1"
          style={{ color: '#6b7280' }}>美股→</a>
      </div>

      {/* Main Content — full width, no artificial max-w constraint */}
      <main className="min-w-0 flex-1 min-h-screen pt-12 pb-14 md:pt-0 md:pb-0">
        <Outlet />
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 flex backdrop-blur-lg z-20"
        style={{ background: 'rgba(255,255,255,0.95)', borderTop: '1px solid #e8e8e8', padding: '4px 0', paddingBottom: 'max(4px, env(safe-area-inset-bottom))' }}>
        {navItems.slice(0, 4).map(item => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) =>
              `flex-1 flex flex-col items-center gap-0 py-1.5 text-[10px] font-medium no-underline transition-colors ${
                isActive ? '' : ''
              }`
            }
            style={({ isActive }) => ({
              color: isActive ? '#111' : '#bbb',
            })}
          >
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
