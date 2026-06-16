import { Outlet, NavLink } from 'react-router-dom'
import {
  ArrowUpRight,
  Building2,
  CalendarDays,
  Database,
  Info,
  MessageSquare,
  Newspaper,
  type LucideIcon,
} from 'lucide-react'
import Logo from './Logo'

const navItems: Array<{ path: string; label: string; desc: string; icon: LucideIcon }> = [
  { path: '/', label: '新闻', desc: '新闻视角', icon: Newspaper },
  { path: '/market', label: '市场', desc: '公司视角', icon: Building2 },
  { path: '/daily', label: '日报', desc: '每日综述', icon: CalendarDays },
  { path: '/about', label: '关于', desc: '关于见微知股', icon: Info },
  { path: '/feedback', label: '反馈', desc: '意见与建议', icon: MessageSquare },
  { path: '/sources', label: '信源', desc: '数据来源', icon: Database },
]

export default function Layout() {
  return (
    <div className="flex min-h-screen w-full min-w-0 overflow-x-hidden" style={{ background: '#f6f8fa' }}>
      {/* Left Sidebar */}
      <aside className="hidden md:flex h-screen w-[216px] shrink-0 flex-col sticky top-0"
        style={{ background: '#ffffff', borderRight: '1px solid #e5e7eb' }}>

        {/* Logo */}
        <div className="flex min-h-[88px] w-full items-center px-5"
          style={{ borderBottom: '1px solid #eef2f7' }}>
          <Logo size="base" />
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map(item => {
            const Icon = item.icon

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                className={({ isActive }) =>
                  [
                    'grid grid-cols-[18px_minmax(0,1fr)] items-center gap-3 rounded-md border px-3 py-2.5 no-underline transition-colors',
                    isActive
                      ? 'border-[#dbeafe] bg-[#f8fbff] text-[#0f766e] shadow-[inset_3px_0_0_#0f766e]'
                      : 'border-transparent text-[#536471] hover:border-[#e5e7eb] hover:bg-[#f9fafb] hover:text-[#111827]',
                  ].join(' ')
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon size={17} strokeWidth={1.9} className={isActive ? 'text-[#0f766e]' : 'text-[#94a3b8]'} />
                    <span className="min-w-0">
                      <span className="block text-[15px] font-[510] leading-5">{item.label}</span>
                      <span className={`mt-0.5 block truncate text-[11px] leading-4 ${isActive ? 'text-[#3f7f78]' : 'text-[#9ca3af]'}`}>
                        {item.desc}
                      </span>
                    </span>
                  </>
                )}
              </NavLink>
            )
          })}
        </nav>

        {/* Market Toggle */}
        <a href="/us/" className="mx-3 mb-3 flex h-9 items-center justify-between rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 text-[13px] font-[510] text-[#4b5563] no-underline transition-colors hover:border-[#dbeafe] hover:bg-[#f8fbff] hover:text-[#0f766e]">
          <span>美股</span>
          <ArrowUpRight size={14} />
        </a>

        {/* Footer */}
        <div className="px-5 py-4 text-xs" style={{ color: '#9ca3af', borderTop: '1px solid #eef2f7' }}>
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
