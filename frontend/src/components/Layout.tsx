import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useStore } from '@/store'

export default function Layout() {
  const viewMode = useStore(s => s.viewMode)
  const setViewMode = useStore(s => s.setViewMode)
  const navigate = useNavigate()

  return (
    <div className="min-h-screen flex flex-col" style={{ background: '#08090a' }}>
      {/* Header */}
      <header className="sticky top-0 z-20 flex flex-col" style={{ background: '#08090a', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>

        {/* Top row: logo + nav */}  
        <div className="flex items-center gap-2 px-5 py-3">
          <span className="text-lg font-[510] flex items-center gap-1.5 cursor-pointer" 
            style={{ color: '#f7f8f8', fontFeatureSettings: '"cv01","ss03"' }}
            onClick={() => navigate('/')}>
            <span className="text-lg">💣</span>
            <span>见微知股</span>
          </span>
          <span className="text-[10px] font-[510] px-2 py-0.5 rounded-full ml-auto" 
            style={{ background: 'rgba(245,158,11,0.15)', color: '#f59e0b' }}>BOMB</span>
        </div>

        {/* View mode toggle */}
        <div className="flex mx-4 mb-2.5 rounded-lg p-0.5" 
          style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}>
          <button
            className={`flex-1 py-1.5 text-xs font-[510] rounded-md transition-all cursor-pointer ${
              viewMode === 'bomb' ? 'text-[#f7f8f8]' : 'text-[#62666d]'
            }`}
            style={viewMode === 'bomb' ? { background: '#5e6ad2', color: '#fff' } : {}}
            onClick={() => setViewMode('bomb')}
          >
            💣 新闻视角
          </button>
          <button
            className={`flex-1 py-1.5 text-xs font-[510] rounded-md transition-all cursor-pointer ${
              viewMode === 'stock' ? 'text-[#f7f8f8]' : 'text-[#62666d]'
            }`}
            style={viewMode === 'stock' ? { background: '#5e6ad2', color: '#fff' } : {}}
            onClick={() => setViewMode('stock')}
          >
            📈 股票视角
          </button>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 pb-20">
        <Outlet />
      </main>

      {/* Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 flex backdrop-blur-lg z-20"
        style={{ background: 'rgba(8,9,10,0.95)', borderTop: '1px solid rgba(255,255,255,0.08)', padding: '6px 0', paddingBottom: 'max(6px, env(safe-area-inset-bottom))' }}>
        <NavLink to="/" end className={({ isActive }) => 
          `flex-1 flex flex-col items-center gap-0.5 py-1.5 text-[11px] font-[510] no-underline transition-colors ${isActive ? 'text-[#10b981]' : 'text-[#62666d]'}`}>
          <span className="text-lg">💣</span>
          <span>爆炸时间线</span>
        </NavLink>
        <NavLink to="/search" className={({ isActive }) => 
          `flex-1 flex flex-col items-center gap-0.5 py-1.5 text-[11px] font-[510] no-underline transition-colors ${isActive ? 'text-[#10b981]' : 'text-[#62666d]'}`}>
          <span className="text-lg">🔍</span>
          <span>搜索</span>
        </NavLink>
      </nav>
    </div>
  )
}
