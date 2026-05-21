import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, DailySummary } from '@/api'
import { Card } from '@/components/ui/card'

export default function DailyView() {
  const [data, setData] = useState<DailySummary | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getDaily().then(setData).finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm" style={{ color: '#9ca3af' }}>
        <span className="inline-block w-4 h-4 mr-2 rounded-full border-2 animate-spin" 
          style={{ borderColor: '#e5e7eb', borderTopColor: '#5e6ad2' }} />
        加载中...
      </div>
    )
  }

  if (!data) {
    return <p className="text-center py-20 text-sm" style={{ color: '#9ca3af' }}>暂无数据</p>
  }

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-6 py-4 md:py-6">
      <h2 className="text-lg font-[510] mb-1" style={{ color: '#111' }}>日报</h2>
      <p className="text-xs mb-4" style={{ color: '#9ca3af' }}>{data.date} · 每日新闻冲击波综述</p>

      {/* 概览卡片 */}
      <Card className="mb-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: '监控公司', value: data.total_companies.toLocaleString() },
            { label: '今日新闻', value: String(data.total_news) },
            { label: 'AI 评分', value: String(data.total_scores) },
            { label: '市场情绪', value: data.sentiment_label, color: data.avg_score > 0.05 ? '#059669' : data.avg_score < -0.05 ? '#dc2626' : '#6b7280' },
          ].map(s => (
            <div key={s.label} className="text-center">
              <p className="text-xl font-[510]" style={{ color: s.color || '#111' }}>{s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: '#9ca3af' }}>{s.label}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* 评分分布 */}
      <Card className="mb-4">
        <p className="text-sm font-[510] mb-3" style={{ color: '#111' }}>评分分布</p>
        <div className="flex items-center gap-3">
          <div className="flex-1 h-3 rounded-full overflow-hidden flex" style={{ background: '#f0f0f0' }}>
            {data.positive + data.negative > 0 && (
              <>
                <div className="h-full transition-all" style={{ width: `${data.positive / (data.positive + data.negative) * 100}%`, background: '#059669' }} />
                <div className="h-full transition-all" style={{ width: `${data.negative / (data.positive + data.negative) * 100}%`, background: '#dc2626' }} />
              </>
            )}
          </div>
          <span className="text-xs shrink-0" style={{ color: '#059669' }}>利好 {data.positive}</span>
          <span className="text-xs shrink-0" style={{ color: '#dc2626' }}>利空 {data.negative}</span>
        </div>
        <p className="text-xs mt-2" style={{ color: '#9ca3af' }}>
          平均评分: <span style={{ color: data.avg_score > 0 ? '#059669' : '#dc2626' }}>{data.avg_score > 0 ? '+' : ''}{data.avg_score}</span>
          · 市场情绪: {data.sentiment_label}
        </p>
      </Card>

      {/* 最重磅新闻 */}
      {data.top_news.length > 0 && (
        <>
          <p className="text-sm font-[510] mb-2 px-1" style={{ color: '#111' }}>最重磅新闻 Top 10</p>
          {data.top_news.map((n, i) => (
            <Card key={n.id} className="mb-2 flex items-start gap-3">
              <span className="text-xs font-bold w-5 shrink-0 pt-0.5" style={{ color: '#9ca3af' }}>#{i + 1}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm leading-relaxed" style={{ color: '#1f2937' }}>{n.title}</p>
                <div className="flex items-center gap-3 mt-1.5">
                  <span className="text-[10px]" style={{ color: '#9ca3af' }}>{n.source_code}</span>
                  <span className="text-[10px] font-bold" style={{ color: '#d97706' }}>冲击波 {n.impact_count} 家</span>
                  <span className="text-[10px] font-bold" style={{ color: '#5e6ad2' }}>强度 {n.total_power}</span>
                </div>
              </div>
            </Card>
          ))}
        </>
      )}

      {/* 受影响最大的公司 */}
      {data.top_companies.length > 0 && (
        <>
          <p className="text-sm font-[510] mb-2 mt-4 px-1" style={{ color: '#111' }}>受影响最大的公司 Top 10</p>
          {data.top_companies.map((c, i) => (
            <Link key={c.code} to={`/company/${c.code}`} className="no-underline">
              <Card className="mb-2 flex items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity">
                <span className="text-xs font-bold w-5 shrink-0" style={{ color: '#9ca3af' }}>#{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-[510]" style={{ color: '#1f2937' }}>{c.short_name}</p>
                  <p className="text-[11px]" style={{ color: '#9ca3af' }}>{c.industry}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-bold" style={{ color: c.total_impact > 0 ? '#059669' : '#dc2626' }}>
                    {c.total_impact > 0 ? '+' : ''}{c.total_impact.toFixed(1)}
                  </p>
                  <p className="text-[10px]" style={{ color: '#9ca3af' }}>
                    <span style={{ color: '#059669' }}>{c.positive}利</span> / <span style={{ color: '#dc2626' }}>{c.negative}空</span>
                  </p>
                </div>
              </Card>
            </Link>
          ))}
        </>
      )}
    </div>
  )
}
