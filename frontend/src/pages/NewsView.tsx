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

export default function NewsView() {
  const [items, setItems] = useState<NewsItem[]>([])
  const [loading, setLoading] = useState(true)
  const [sourceFilter, setSourceFilter] = useState('')

  useEffect(() => {
    api.getTimeline({ limit: 50, source: sourceFilter || undefined })
      .then(d => setItems(d.items))
      .finally(() => setLoading(false))
  }, [sourceFilter])

  const allSources = [...new Set(items.map(i => i.source.code))]
  const sourceOptions = allSources.map(code => ({ code, name: SOURCE_NAMES[code] || code }))

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm" style={{ color: '#9ca3af' }}>
        <span className="inline-block w-4 h-4 mr-2 rounded-full border-2 animate-spin" 
          style={{ borderColor: '#e5e7eb', borderTopColor: '#5e6ad2' }} />
        加载中...
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-6 py-4 md:py-6">
      {/* Filter bar */}
      <div className="flex items-center gap-2 pb-4 mb-4" style={{ borderBottom: '1px solid #f0f0f0' }}>
        <span className="text-xs" style={{ color: '#9ca3af' }}>筛选信源</span>
        <select
          className="text-xs px-3 py-1.5 rounded-md outline-none cursor-pointer flex-1 max-w-[200px]"
          style={{ background: '#f9fafb', color: '#374151', border: '1px solid #e5e7eb' }}
          value={sourceFilter}
          onChange={e => setSourceFilter(e.target.value)}
        >
          <option value="">全部信源</option>
          {sourceOptions.map(s => (
            <option key={s.code} value={s.code}>{s.name}</option>
          ))}
        </select>
      </div>

      {/* Timeline */}
      <div className="relative">
        <div className="absolute left-[7px] top-2 bottom-0 w-px" style={{ background: '#e5e7eb' }} />

        {items.map((item, idx) => {
          const hasPositive = item.top_companies.some(c => c.score > 0)
          const hasNegative = item.top_companies.some(c => c.score < 0)
          const dotColor = hasNegative ? '#dc2626' : hasPositive ? '#059669' : '#d1d5db'
          const dotBg = hasNegative ? 'rgba(220,38,38,0.08)' : hasPositive ? 'rgba(5,150,105,0.08)' : '#f3f4f6'

          return (
            <div key={item.id} className="relative pl-8 pb-4">
              <div className="absolute left-0 top-1.5 w-[15px] h-[15px] rounded-full z-10" style={{ background: dotBg, border: `2px solid ${dotColor}` }} />

              <Card style={{ borderLeft: `3px solid ${hasNegative ? '#dc2626' : hasPositive ? '#059669' : '#e5e7eb'}` }}>
                <div className="flex items-center gap-2 text-xs mb-2">
                  {item.impact_count > 0 && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ background: 'rgba(217,119,6,0.08)', color: '#d97706' }}>
                      波及 {item.impact_count} 家
                    </span>
                  )}
                  <span className="text-xs" style={{ color: '#9ca3af' }}>{SOURCE_NAMES[item.source.code] || item.source.code}</span>
                  <span className="flex-1" />
                  {item.url && item.url.startsWith('http') && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="no-underline inline-flex items-center"
                      title="查看原文"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                        <polyline points="15 3 21 3 21 9" />
                        <line x1="10" y1="14" x2="21" y2="3" />
                      </svg>
                    </a>
                  )}
                  {item.published_at && (
                    <span style={{ color: '#9ca3af' }}>
                      {(() => {
                        const d = new Date(item.published_at)
                        const today = new Date()
                        const isToday = d.toDateString() === today.toDateString()
                        return isToday
                          ? d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
                          : d.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
                      })()}
                    </span>
                  )}
                </div>

                <p className="text-sm leading-relaxed" style={{ color: '#1f2937', fontFeatureSettings: '"cv01","ss03"' }}>
                  {item.url && item.url.startsWith('http') ? (
                    <a href={item.url} target="_blank" rel="noopener noreferrer" className="no-underline hover:opacity-60 transition-opacity" style={{ color: '#1f2937' }}>
                      {item.title}
                    </a>
                  ) : item.title}
                </p>

                {item.top_companies.length > 0 && (
                  <div className="mt-3 pt-3" style={{ borderTop: '1px solid #f0f0f0' }}>
                    <div className="flex flex-wrap gap-1.5">
                      {item.top_companies.slice(0, 5).map((c, i) => (
                        <Link key={i} to={`/company/${c.code}`} className="no-underline">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-[510] border transition-all hover:opacity-80"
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
                      {item.impact_count > 5 && (
                        <span className="text-xs py-1" style={{ color: '#9ca3af' }}>+{item.impact_count - 5}</span>
                      )}
                    </div>
                  </div>
                )}
              </Card>
            </div>
          )
        })}
      </div>
    </div>
  )
}
