import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, DailySummary } from '@/api'
import { Card } from '@/components/ui/card'

export default function DailyView() {
  const [data, setData] = useState<DailySummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api.getDaily()
      .then(d => {
        setData(d)
        setError('')
      })
      .catch(e => {
        console.error(e)
        setError('日报数据加载失败，请稍后重试')
      })
      .finally(() => setLoading(false))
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

  if (error) {
    return <p className="text-center py-20 text-sm" style={{ color: '#c2410c' }}>{error}</p>
  }

  if (!data) {
    return <p className="text-center py-20 text-sm" style={{ color: '#9ca3af' }}>暂无数据</p>
  }

  return (
    <div className="max-w-none mx-auto px-6 md:px-8 py-5">
      <h2 className="text-lg font-[510] mb-1" style={{ color: '#111' }}>日报</h2>
      <p className="text-xs mb-4" style={{ color: '#9ca3af' }}>
        {new Date(data.date).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' }).replace('年', '').replace(' ', '')}
        {' '}· 每日新闻冲击波综述
      </p>

      {/* 概览卡片 */}
      <Card className="mb-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: '监控公司', value: data.total_companies.toLocaleString(), icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2' },
            { label: '今日新闻', value: String(data.total_news), icon: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6' },
            { label: 'AI 评分', value: String(data.total_scores), icon: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z' },
            { label: '市场情绪', value: data.sentiment_label, color: data.avg_score > 0.05 ? '#dc2626' : data.avg_score < -0.05 ? '#059669' : '#6b7280', icon: data.avg_score > 0.05 ? 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5' : data.avg_score < -0.05 ? 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5' : 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5' },
          ].map(s => (
            <div key={s.label} className="flex flex-col items-center gap-1">
              {s.icon && (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={s.color || '#d1d5db'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                  {s.icon.split(/(?=M)/).map((d, i) => <path key={i} d={d} />)}
                </svg>
              )}
              <p className="text-lg font-semibold" style={{ color: s.color || '#111' }}>{s.value}</p>
              <p className="text-[11px]" style={{ color: '#9ca3af' }}>{s.label}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* 评分分布 */}
      <Card className="mb-4">
        <p className="text-sm font-[510] mb-3" style={{ color: '#111' }}>评分分布</p>
        <div className="flex items-center gap-3">
          <div className="flex-1 h-3 rounded-full overflow-hidden flex" style={{ background: '#f0f0f0', boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.04)' }}>
            {data.positive + data.negative > 0 && (
              <>
                <div className="h-full transition-all duration-500" style={{ width: `${data.positive / (data.positive + data.negative) * 100}%`, background: 'linear-gradient(90deg, #ef4444, #dc2626)', borderRadius: data.positive === data.positive + data.negative ? '999px' : '999px 0 0 999px' }} />
                <div className="h-full transition-all duration-500" style={{ width: `${data.negative / (data.positive + data.negative) * 100}%`, background: 'linear-gradient(90deg, #059669, #10b981)', borderRadius: data.negative === data.positive + data.negative ? '999px' : '0 999px 999px 0' }} />
              </>
            )}
          </div>
          <span className="text-xs font-medium shrink-0 tabular-nums" style={{ color: '#dc2626' }}>利好 {data.positive}</span>
          <span className="text-xs font-medium shrink-0 tabular-nums" style={{ color: '#059669' }}>利空 {data.negative}</span>
        </div>
        <p className="text-xs mt-2" style={{ color: '#9ca3af' }}>
          平均评分: <span className="font-medium" style={{ color: data.avg_score > 0 ? '#dc2626' : '#059669' }}>{data.avg_score > 0 ? '+' : ''}{data.avg_score}</span>
          · 加权冲击强度: <span className="font-medium" style={{ color: '#5e6ad2' }}>{data.top_companies.reduce((s, c) => s + Math.abs(c.total_impact), 0).toFixed(1)}</span>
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
                <p className="text-sm leading-relaxed" style={{ color: '#1f2937' }}>
                  {n.url && n.url.startsWith('http') ? (
                    <a href={n.url} target="_blank" rel="noopener noreferrer" className="no-underline hover:opacity-60 transition-opacity" style={{ color: '#1f2937' }}>
                      {n.title}
                    </a>
                  ) : n.title}
                </p>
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
                  <p className="text-sm font-bold" style={{ color: c.total_impact > 0 ? '#dc2626' : '#059669' }}>
                    {c.total_impact > 0 ? '+' : ''}{c.total_impact.toFixed(1)}
                  </p>
                  <p className="text-[10px]" style={{ color: '#9ca3af' }}>
                    <span style={{ color: '#dc2626' }}>{c.positive}利</span> / <span style={{ color: '#059669' }}>{c.negative}空</span>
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
