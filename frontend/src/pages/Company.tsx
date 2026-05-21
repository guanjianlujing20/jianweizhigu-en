import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { api, CompanyDetail } from '@/api'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export default function Company() {
  const { code } = useParams()
  const [data, setData] = useState<CompanyDetail | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!code) return
    api.getCompany(code, 7).then(setData).finally(() => setLoading(false))
  }, [code])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm" style={{ color: '#8a8f98' }}>
        <span className="inline-block w-4 h-4 mr-2 rounded-full border-2 animate-spin"
          style={{ borderColor: 'rgba(255,255,255,0.08)', borderTopColor: '#5e6ad2' }} />
        加载中...
      </div>
    )
  }

  if (!data) {
    return <p className="text-center py-20 text-sm" style={{ color: '#62666d' }}>公司未找到</p>
  }

  const { company, dashboard, related_news } = data

  return (
    <div>
      {/* Back */}
      <Link to="/" className="inline-block px-5 py-3 text-sm no-underline" style={{ color: '#5e6ad2' }}>← 返回</Link>

      {/* Company Header */}
      <Card className="mx-4 mb-3">
        <div className="flex items-center gap-2.5 mb-1">
          <h1 className="text-xl font-[510]" style={{ color: '#f7f8f8' }}>{company.short_name}</h1>
          <Badge variant="outline" className="text-xs">{company.code}</Badge>
        </div>
        <p className="text-sm mb-2" style={{ color: '#8a8f98' }}>{company.industry}</p>
        {company.main_business && (
          <p className="text-xs leading-relaxed" style={{ color: '#62666d' }}>{company.main_business.substring(0, 120)}</p>
        )}
      </Card>

      {/* Dashboard */}
      <Card className="mx-4 mb-3">
        <p className="text-sm font-[510] mb-3" style={{ color: '#f7f8f8' }}>📊 综合影响</p>
        <div className="grid grid-cols-2 gap-2.5">
          {[
            { label: '综合评分', value: (dashboard.total_score >= 0 ? '+' : '') + dashboard.total_score.toFixed(2), color: dashboard.total_score >= 0 ? '#10b981' : '#ff1744' },
            { label: '利好', value: String(dashboard.positive_news), color: '#10b981' },
            { label: '利空', value: String(dashboard.negative_news), color: '#ff1744' },
            { label: '相关新闻', value: String(dashboard.total_news), color: '#f7f8f8' },
          ].map(m => (
            <div key={m.label} className="text-center py-2.5 rounded-lg" style={{ background: 'rgba(255,255,255,0.03)' }}>
              <p className="text-2xl font-[510]" style={{ color: m.color }}>{m.value}</p>
              <p className="text-[11px] mt-1" style={{ color: '#8a8f98' }}>{m.label}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Related News */}
      {related_news.length > 0 && (
        <>
          <p className="text-sm font-[510] px-5 pt-1 pb-2" style={{ color: '#f7f8f8' }}>相关新闻</p>
          {related_news.map((n, i) => (
            <Card key={i} className="mx-4 mb-2">
              <div className="flex items-center gap-2 mb-1.5">
                <Badge variant={n.score > 0 ? 'positive' : 'negative'}>
                  {n.score > 0 ? '+' : ''}{n.score.toFixed(2)}
                </Badge>
                <span className="text-[11px]" style={{ color: '#8a8f98' }}>
                  {n.published_at ? new Date(n.published_at).toLocaleDateString('zh-CN') : ''}
                </span>
              </div>
              <p className="text-sm leading-relaxed mb-1" style={{ color: '#f0f0f0' }}>{n.title}</p>
              <p className="text-xs leading-relaxed" style={{ color: '#8a8f98' }}>{n.reason}</p>
            </Card>
          ))}
        </>
      )}
    </div>
  )
}
