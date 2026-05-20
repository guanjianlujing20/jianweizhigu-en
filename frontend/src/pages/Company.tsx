import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { api, CompanyDetail } from '@/api'
import './Company.scss'

export default function Company() {
  const { code } = useParams()
  const [data, setData] = useState<CompanyDetail | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!code) return
    api.getCompany(code, 7).then(setData).finally(() => setLoading(false))
  }, [code])

  if (loading) return <div className="loading"><div className="spinner" /> 加载中...</div>
  if (!data) return <div className="loading">公司未找到</div>

  const { company, dashboard, related_news } = data

  return (
    <div className="company-page">
      <Link to="/" className="back-link">← 返回</Link>

      <div className="card company-header">
        <h1 className="name">{company.short_name}</h1>
        <span className="code-tag">{company.code}</span>
        <p className="industry">{company.industry}</p>
        {company.main_business && (
          <p className="business">{company.main_business}</p>
        )}
      </div>

      <div className="card dashboard">
        <h3>📊 综合影响</h3>
        <div className="metrics">
          <div className="metric">
            <span className="m-value" style={{color: dashboard.total_score >= 0 ? 'var(--accent-green)' : 'var(--accent-red)'}}>
              {dashboard.total_score >= 0 ? '+' : ''}{dashboard.total_score.toFixed(2)}
            </span>
            <span className="m-label">综合评分</span>
          </div>
          <div className="metric">
            <span className="m-value positive">{dashboard.positive_news}</span>
            <span className="m-label">利好新闻</span>
          </div>
          <div className="metric">
            <span className="m-value negative">{dashboard.negative_news}</span>
            <span className="m-label">利空新闻</span>
          </div>
          <div className="metric">
            <span className="m-value">{dashboard.total_news}</span>
            <span className="m-label">相关新闻</span>
          </div>
        </div>
      </div>

      <h3 className="section-title">相关新闻</h3>
      {related_news.map((n, i) => (
        <div key={i} className="card related-item">
          <div className="r-header">
            <span className={`score-badge ${n.score > 0 ? 'score-positive' : 'score-negative'}`}>
              {n.score > 0 ? '+' : ''}{n.score.toFixed(2)}
            </span>
            <span className="r-time">{n.published_at ? new Date(n.published_at).toLocaleDateString('zh-CN') : ''}</span>
          </div>
          <p className="r-title">{n.title}</p>
          <p className="r-reason">{n.reason}</p>
        </div>
      ))}
    </div>
  )
}
