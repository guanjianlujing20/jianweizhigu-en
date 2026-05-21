import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, NewsItem } from '@/api'
import { Card } from '@/components/ui/card'

const SOURCE_NAMES: Record<string, string> = {
  cls_telegraph: '财联社电报',
  wallstreetcn_live: '华尔街见闻',
  eastmoney_global: '东方财富',
  szse_announcement: '深交所公告',
  news_cctv: '央视新闻',
  wallstreetcn_article: '华尔街见闻',
  sse_announcement: '上交所公告',
  cninfo: '巨潮资讯网',
}

const SOURCE_COLORS: Record<string, string> = {
  cls_telegraph: '#e67e22',
  wallstreetcn_live: '#3498db',
  eastmoney_global: '#e74c3c',
  cninfo: '#9b59b6',
}

const NEWS_TYPE_LABELS: Record<string, string> = {
  policy: '政策',
  earnings: '财报',
  supply: '产业',
  lawsuit: '诉讼',
  announcement: '公告',
  industry: '行业',
  hr: '人事',
  rumor: '传闻',
}

const NEWS_TYPES = [
  { key: '', label: '全部' },
  { key: 'policy', label: '政策' },
  { key: 'earnings', label: '财报' },
  { key: 'supply', label: '产业' },
  { key: 'lawsuit', label: '诉讼' },
  { key: 'announcement', label: '公告' },
  { key: 'industry', label: '行业' },
  { key: 'hr', label: '人事' },
  { key: 'rumor', label: '传闻' },
]

function formatTime(ts: string): { dateLabel: string; timeLabel: string } {
  const d = new Date(ts)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  const mmdd = `${d.getMonth() + 1}月${d.getDate()}日`
  let dateLabel: string

  if (d.toDateString() === today.toDateString()) {
    dateLabel = '今天'
  } else if (d.toDateString() === yesterday.toDateString()) {
    dateLabel = '昨天'
  } else {
    dateLabel = mmdd
  }

  const timeLabel = d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
  return { dateLabel, timeLabel }
}

export default function NewsView() {
  const [items, setItems] = useState<NewsItem[]>([])
  const [loading, setLoading] = useState(true)
  const [sourceFilter, setSourceFilter] = useState('')
  const [scoreThreshold, setScoreThreshold] = useState(0)

  useEffect(() => {
    setLoading(true)
    api.getTimeline({ limit: 80, source: sourceFilter || undefined })
      .then(d => setItems(d.items))
      .finally(() => setLoading(false))
  }, [sourceFilter])

  // Group items by date
  const grouped = items.reduce<Record<string, NewsItem[]>>((acc, item) => {
    const key = item.published_at
      ? new Date(item.published_at).toDateString()
      : 'unknown'
    if (!acc[key]) acc[key] = []
    // Apply score threshold filter
    const passesScore = scoreThreshold === 0 || item.top_companies.some(c => Math.abs(c.score) >= scoreThreshold)
    if (passesScore) {
      acc[key].push(item)
    }
    return acc
  }, {})

  const allSources = [...new Set(items.map(i => i.source.code))]
  const sourceOptions = allSources.map(code => ({ code, name: SOURCE_NAMES[code] || code }))

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm" style={{ color: '#999' }}>
        <span className="inline-block w-4 h-4 mr-2 rounded-full border-2 animate-spin" 
          style={{ borderColor: '#e5e7eb', borderTopColor: '#111' }} />
        加载中...
      </div>
    )
  }

  return (
    <div style={{ margin: '0 auto', padding: '24px 28px', maxWidth: 'none' }}>
      {/* === Filter bar: score slider + source === */}
      <div className="flex items-center gap-3 pb-4 mb-3" style={{ borderBottom: '1px solid #e8e8e8' }}>
        <div className="flex items-center gap-2 flex-1">
          <span className="text-[10px] tabular-nums" style={{ color: scoreThreshold > 0 ? '#dc2626' : '#bbb' }}>
            {scoreThreshold > 0 ? `-${scoreThreshold.toFixed(1)}` : '-1'}
          </span>
          <div className="relative flex-1 h-3 flex items-center">
            <div className="absolute left-0 right-0 h-[3px] rounded-full" style={{ background: '#e8e8e8' }} />
            <div className="absolute h-[3px] rounded-full transition-all" style={{
              left: '50%',
              width: scoreThreshold > 0 ? `${scoreThreshold * 50}%` : '0%',
              background: scoreThreshold > 0 ? '#059669' : 'transparent',
            }} />
            <div className="absolute h-[3px] rounded-full transition-all" style={{
              right: '50%',
              width: scoreThreshold > 0 ? `${scoreThreshold * 50}%` : '0%',
              background: scoreThreshold > 0 ? '#dc2626' : 'transparent',
            }} />
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={scoreThreshold}
              onChange={e => setScoreThreshold(parseFloat(e.target.value))}
              className="absolute inset-0 w-full opacity-0 cursor-pointer z-10"
            />
            {scoreThreshold === 0 && (
              <div className="absolute left-1/2 -ml-[5px] w-[10px] h-[10px] rounded-full border-2 z-[5]" 
                style={{ background: '#fff', borderColor: '#bbb' }} />
            )}
            {scoreThreshold > 0 && (
              <>
                <div className="absolute w-[10px] h-[10px] rounded-full border-2 z-[5] transition-all"
                  style={{
                    left: `calc(50% + ${scoreThreshold * 50}% - 5px)`,
                    background: '#fff', borderColor: '#059669',
                  }} />
                <div className="absolute w-[10px] h-[10px] rounded-full border-2 z-[5] transition-all"
                  style={{
                    right: `calc(50% + ${scoreThreshold * 50}% - 5px)`,
                    background: '#fff', borderColor: '#dc2626',
                  }} />
              </>
            )}
          </div>
          <span className="text-[10px] tabular-nums" style={{ color: scoreThreshold > 0 ? '#059669' : '#bbb' }}>
            {scoreThreshold > 0 ? `+${scoreThreshold.toFixed(1)}` : '+1'}
          </span>
        </div>

        {scoreThreshold > 0 && (
          <button
            onClick={() => setScoreThreshold(0)}
            className="text-[10px] px-2 py-0.5 rounded-full border-none cursor-pointer"
            style={{ background: '#f0f0f0', color: '#999' }}
          >
            清除
          </button>
        )}

        <div className="w-px h-4" style={{ background: '#e8e8e8' }} />

        {/* Source filter */}
        <select
          className="text-xs px-3 py-1.5 rounded-full outline-none cursor-pointer border-none shrink-0"
          style={{ background: '#f0f0f0', color: '#666' }}
          value={sourceFilter}
          onChange={e => setSourceFilter(e.target.value)}
        >
          <option value="">全部信源</option>
          {sourceOptions.map(s => (
            <option key={s.code} value={s.code}>{s.name}</option>
          ))}
        </select>
      </div>

      {/* === Timeline === */}
      {Object.entries(grouped).map(([dateKey, dayItems]) => {
        if (dayItems.length === 0) return null
        const firstItem = dayItems[0]
        const dateLabel = firstItem.published_at
          ? formatTime(firstItem.published_at).dateLabel
          : dateKey

        return (
          <div key={dateKey} className="mb-8">
            {/* Date separator */}
            <div className="flex items-center gap-3 mb-4">
              <span className="text-xs font-medium" style={{ color: '#999' }}>{dateLabel}</span>
              <div className="flex-1 h-px" style={{ background: '#e8e8e8' }} />
            </div>

            {/* News items */}
            <div className="space-y-3">
              {dayItems.map(item => {
                const hasPositive = item.top_companies.some(c => c.score > 0)
                const hasNegative = item.top_companies.some(c => c.score < 0)
                const impactColor = hasNegative ? '#dc2626' : hasPositive ? '#059669' : '#e5e7eb'
                const sourceDot = SOURCE_COLORS[item.source.code] || '#999'
                const { timeLabel } = item.published_at ? formatTime(item.published_at) : { timeLabel: '' }

                return (
                  <div key={item.id} className="flex gap-4">
                    {/* Time label */}
                    <div className="w-12 shrink-0 pt-3 text-right">
                      <span className="text-xs tabular-nums" style={{ color: '#999' }}>{timeLabel}</span>
                    </div>

                    {/* Vertical line connector */}
                    <div className="relative shrink-0">
                      <div className="w-[3px] h-full absolute left-0 top-0 rounded-full" style={{ background: impactColor, opacity: 0.3 }} />
                    </div>

                    {/* Card */}
                    <div className="flex-1 min-w-0">
                      <Card style={{ padding: '14px 18px' }}>
                        {/* Header: source + link */}
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ background: sourceDot }} />
                          <span className="text-[11px]" style={{ color: sourceDot, fontWeight: 500 }}>
                            {SOURCE_NAMES[item.source.code] || item.source.code}
                          </span>
                          {item.impact_count > 0 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: '#f0f0f0', color: '#888' }}>
                              波及 {item.impact_count} 家
                            </span>
                          )}
                          <span className="flex-1" />
                          {item.url && item.url.startsWith('http') && (
                            <a href={item.url} target="_blank" rel="noopener noreferrer" className="no-underline" title="查看原文">
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#bbb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                                <polyline points="15 3 21 3 21 9" />
                                <line x1="10" y1="14" x2="21" y2="3" />
                              </svg>
                            </a>
                          )}
                        </div>

                        {/* Title */}
                        <p className="text-sm leading-relaxed font-medium" style={{ color: '#1f2937', lineHeight: 1.5 }}>
                          {item.url && item.url.startsWith('http') ? (
                            <a href={item.url} target="_blank" rel="noopener noreferrer"
                              className="no-underline hover:opacity-60 transition-opacity" style={{ color: '#1f2937' }}>
                              {item.title}
                            </a>
                          ) : item.title}
                        </p>

                        {/* Summary / excerpt */}
                        {item.summary && (
                          <p className="text-xs mt-1.5 leading-relaxed" style={{ color: '#666', lineHeight: 1.6 }}>
                            {item.summary.length > 200 ? item.summary.slice(0, 200) + '...' : item.summary}
                          </p>
                        )}

                        {/* Tags row: news_type + scoring reason */}
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          {item.news_type && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: '#f0f0f0', color: '#888' }}>
                              {NEWS_TYPE_LABELS[item.news_type] || item.news_type}
                            </span>
                          )}
                          {item.top_companies.length > 0 && (
                            <span className="text-[10px]" style={{ color: '#bbb' }}>
                              推荐理由：{item.top_companies[0].reason.length > 60 
                                ? item.top_companies[0].reason.slice(0, 60) + '...' 
                                : item.top_companies[0].reason}
                            </span>
                          )}
                        </div>

                        {/* Impacted companies */}
                        {item.top_companies.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {item.top_companies.slice(0, 6).map((c, i) => (
                              <Link key={i} to={`/company/${c.code}`} className="no-underline">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border transition-all hover:opacity-70"
                                  style={{
                                    background: c.score > 0 ? 'rgba(5,150,105,0.06)' : 'rgba(220,38,38,0.06)',
                                    borderColor: c.score > 0 ? 'rgba(5,150,105,0.15)' : 'rgba(220,38,38,0.15)',
                                    color: c.score > 0 ? '#059669' : '#dc2626',
                                  }}>
                                  <span>{c.short_name}</span>
                                  <span style={{ fontWeight: 600 }}>{c.score > 0 ? '+' : ''}{c.score.toFixed(1)}</span>
                                </span>
                              </Link>
                            ))}
                            {item.impact_count > 6 && (
                              <span className="text-[11px] py-0.5" style={{ color: '#bbb' }}>+{item.impact_count - 6}</span>
                            )}
                          </div>
                        )}
                      </Card>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}

      {items.length === 0 && (
        <div className="text-center py-16 text-sm" style={{ color: '#bbb' }}>暂无数据</div>
      )}
    </div>
  )
}
