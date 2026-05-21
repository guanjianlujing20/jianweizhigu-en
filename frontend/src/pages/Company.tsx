import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { api, CompanyDetail } from '@/api'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

function ImpactBar({ score }: { score: number }) {
  const width = Math.abs(score) * 50
  return (
    <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.05)' }}>
      <div className="h-full rounded-full transition-all" style={{
        width: `${Math.min(width, 100)}%`,
        marginLeft: score < 0 ? 'auto' : '0',
        background: score > 0 ? '#10b981' : '#ff1744',
      }} />
    </div>
  )
}

export default function Company() {
  const { code } = useParams()
  const [data, setData] = useState<CompanyDetail | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!code) return
    api.getCompany(code, 30).then(setData).finally(() => setLoading(false))
  }, [code])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm" style={{ color: '#62666d' }}>
        <span className="inline-block w-4 h-4 mr-2 rounded-full border-2 animate-spin"
          style={{ borderColor: 'rgba(255,255,255,0.08)', borderTopColor: '#5e6ad2' }} />
        加载中...
      </div>
    )
  }

  if (!data) return <p className="text-center py-20 text-sm" style={{ color: '#62666d' }}>未找到该公司</p>

  const { company, dashboard, related_news } = data

  const sortedNews = [...related_news].sort((a, b) => {
    if (!a.published_at) return 1
    if (!b.published_at) return -1
    return new Date(b.published_at).getTime() - new Date(a.published_at).getTime()
  })

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-6 py-4 md:py-6">
      {/* Back */}
      <Link to="/market" className="inline-block text-xs mb-4 no-underline hover:opacity-80" style={{ color: '#5e6ad2' }}>
        &larr; 返回市场
      </Link>

      {/* Company Header */}
      <Card className="mb-4 text-center py-6 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.04]" style={{
          background: `radial-gradient(circle at 50% 50%, ${dashboard.total_score >= 0 ? '#10b981' : '#ff1744'} 0%, transparent 70%)`,
        }} />
        <div className="relative">
          <h1 className="text-2xl font-[510]" style={{ color: '#f7f8f8' }}>{company.short_name}</h1>
          <div className="flex items-center justify-center gap-2 mt-1.5">
            <Badge variant="outline" className="text-[10px]">{company.code}</Badge>
            <span className="text-xs" style={{ color: '#62666d' }}>{company.industry}</span>
          </div>

          {/* Cumulative score */}
          <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full" style={{
            background: dashboard.total_score >= 0 ? 'rgba(16,185,129,0.08)' : 'rgba(255,23,68,0.08)',
            border: `1px solid ${dashboard.total_score >= 0 ? 'rgba(16,185,129,0.15)' : 'rgba(255,23,68,0.15)'}`,
          }}>
            <span className="text-lg font-bold" style={{ color: dashboard.total_score >= 0 ? '#10b981' : '#ff1744' }}>
              {dashboard.total_score >= 0 ? '+' : ''}{dashboard.total_score.toFixed(2)}
            </span>
            <span className="text-[10px]" style={{ color: '#62666d' }}>累计冲击</span>
          </div>
        </div>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        {[
          { label: '正面新闻', value: String(dashboard.positive_news), color: '#10b981' },
          { label: '负面新闻', value: String(dashboard.negative_news), color: '#ff1744' },
          { label: '相关新闻', value: String(dashboard.total_news), color: '#f7f8f8' },
        ].map(m => (
          <div key={m.label} className="text-center py-3 rounded-lg" style={{ background: 'rgba(255,255,255,0.03)' }}>
            <p className="text-xl font-[510]" style={{ color: m.color }}>{m.value}</p>
            <p className="text-[10px] mt-0.5" style={{ color: '#62666d' }}>{m.label}</p>
          </div>
        ))}
      </div>

      {/* Related News */}
      {sortedNews.length > 0 && (
        <>
          <div className="flex items-center gap-2 mb-3 px-1">
            <span className="text-sm font-[510]" style={{ color: '#e8e8e8' }}>影响记录</span>
            <span className="text-xs" style={{ color: '#555' }}>近30天 / {sortedNews.length} 条</span>
          </div>

          {sortedNews.map((n, i) => (
            <Card key={i} className="mb-2" style={{
              borderLeft: `3px solid ${n.score > 0 ? '#10b981' : '#ff1744'}`,
            }}>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-xs font-bold px-2 py-0.5 rounded" style={{
                  background: n.score > 0 ? 'rgba(16,185,129,0.1)' : 'rgba(255,23,68,0.1)',
                  color: n.score > 0 ? '#10b981' : '#ff1744',
                }}>
                  {n.score > 0 ? '+' : ''}{n.score.toFixed(1)}
                </span>
                <span className="text-[11px]" style={{ color: '#555' }}>
                  {n.published_at ? new Date(n.published_at).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
                </span>
                <span className="flex-1" />
                <span className="text-[10px]" style={{ color: n.is_direct ? '#cca300' : '#555' }}>
                  {n.is_direct ? '直接' : '波及'}
                </span>
              </div>

              <p className="text-[13px] leading-relaxed" style={{ color: '#ccc' }}>{n.title}</p>
              <p className="text-[11px] mt-1.5 leading-relaxed" style={{ color: '#62666d' }}>{n.reason}</p>

              <div className="flex items-center gap-2 mt-2">
                <span className="text-[10px]" style={{ color: '#555' }}>力度</span>
                <ImpactBar score={n.score} />
                <span className="text-[11px] font-bold" style={{ color: n.score > 0 ? '#10b981' : '#ff1744' }}>
                  {n.score > 0 ? '+' : ''}{n.score.toFixed(2)}
                </span>
              </div>
            </Card>
          ))}
        </>
      )}
    </div>
  )
}
