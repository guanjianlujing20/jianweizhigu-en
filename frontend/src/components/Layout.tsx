import { Outlet, NavLink } from 'react-router-dom'
import './Layout.scss'

const navItems = [
  { path: '/', label: '炸弹时间线', icon: '⚡' },
  { path: '/search', label: '搜索', icon: '🔍' },
]

export default function Layout() {
  return (
    <div className="app-layout">
      <header className="app-header">
        <h1 className="logo">
          <span className="logo-icon">△</span>
          见微知股
        </h1>
        <span className="beta">BETA</span>
      </header>

      <main className="app-main">
        <Outlet />
      </main>

      <nav className="app-nav">
        {navItems.map(item => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <span className="nav-icon">{item.icon}</span>
            <span className="nav-label">{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
