import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import NewsView from './pages/NewsView'
import MarketView from './pages/MarketView'
import DailyView from './pages/DailyView'
import AboutView from './pages/AboutView'
import FeedbackView from './pages/FeedbackView'
import SourcesView from './pages/SourcesView'
import SearchView from './pages/SearchView'
import Company from './pages/Company'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<NewsView />} />
        <Route path="/market" element={<MarketView />} />
        <Route path="/daily" element={<DailyView />} />
        <Route path="/about" element={<AboutView />} />
        <Route path="/feedback" element={<FeedbackView />} />
        <Route path="/sources" element={<SourcesView />} />
        <Route path="/search" element={<SearchView />} />
        <Route path="/company/:code" element={<Company />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
