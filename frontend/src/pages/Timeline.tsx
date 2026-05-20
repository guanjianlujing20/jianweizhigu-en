import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, NewsItem } from '@/api'
import './Timeline.scss'

export default function Timeline() {
  const [items, setItems] = useState<NewsItem[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getTimeline({ limit: 30 }).then(d => {
      setItems(d.items)
      setTotal(d.total)
    }).finally(() => setLoading(false))
  }, [])

  return (
    <div className="timeline">
      <h2 className="page-title">⚡ 炸弹时间线</h2>
      <p className="page-subtitle">实时量化每条新闻对A股公司的冲击</p>

      {loading && <div className="loading"><div className="spinner" /> 加载中...</div>}

      {items.map(item => (
        <div key={item.id} className="card news-card">
          <div className="news-meta">
            <span className={`badge rank-${item.source.rank}`}>{item.source.rank}</span>
            <span className="source">{item.source.code}</span>
            {item.published_at && (
              <span className="time">{new Date(item.published_at).toLocaleString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
            )}
          </div>
          <p className="news-title">{item.title}</p>
          {item.top_companies.length > 0 && (
            <div className="impacts">
              {item.top_companies.slice(0, 4).map((c, i) => (
                <Link key={i} to={`/company/${c.code}`} className={`score-badge ${c.score > 0 ? 'score-positive' : 'score-negative'}`}>
                  <span>{c.short_name}</span>
                  <span>{c.score > 0 ? '+' : ''}{c.score.toFixed(2)}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
