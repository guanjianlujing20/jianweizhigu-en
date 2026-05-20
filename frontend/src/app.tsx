import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import Timeline from './pages/Timeline'
import Company from './pages/Company'
import Search from './pages/Search'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Timeline />} />
        <Route path="/search" element={<Search />} />
        <Route path="/company/:code" element={<Company />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
