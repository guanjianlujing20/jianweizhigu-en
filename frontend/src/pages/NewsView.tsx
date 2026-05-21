import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, NewsItem } from '@/api'
import { Card } from '@/components/ui/card'

export default function NewsView() {
  const [items, setItems] = useState<NewsItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getTimeline({ limit: 50 }).then(d => setItems(d.items)).finally(() => setLoading(false))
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

  const positiveCount = items.filter(i => i.top_companies.some(c => c.score > 0)).length
  const negativeCount = items.filter(i => i.top_companies.some(c => c.score < 0)).length

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-6 py-4 md:py-6">
      {/* Stats bar */}
      <div className="flex items-center gap-6 pb-4 mb-4" style={{ borderBottom: '1px solid #f0f0f0' }}>
        <div>
          <p className="text-2xl font-[510]" style={{ color: '#111' }}>{items.length}</p>
          <p className="text-xs" style={{ color: '#9ca3af' }}>今日新闻</p>
        </div>
        <div className="text-right">
          <p className="text-lg font-[510]" style={{ color: '#059669' }}>{positiveCount}</p>
          <p className="text-xs" style={{ color: '#9ca3af' }}>正面影响</p>
        </div>
        <div className="text-right">
          <p className="text-lg font-[510]" style={{ color: '#dc2626' }}>{negativeCount}</p>
          <p className="text-xs" style={{ color: '#9ca3af' }}>负面影响</p>
        </div>
        <div className="flex-1" />
        <select className="text-xs px-2 py-1.5 rounded-md outline-none cursor-pointer" style={{ background: '#f9fafb', color: '#6b7280', border: '1px solid #e5e7eb' }}>
          <option>全部信源</option>
          <option>S 级</option>
          <option>A 级</option>
          <option>B 级</option>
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

              <Card style={{ 
                borderLeft: `3px solid ${hasNegative ? '#dc2626' : hasPositive ? '#059669' : '#e5e7eb'}`,
              }}>
                <div className="flex items-center gap-2 text-xs mb-2">
                  {item.impact_count > 0 && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ background: 'rgba(217,119,6,0.08)', color: '#d97706' }}>
                      波及 {item.impact_count} 家
                    </span>
                  )}
                  <span className={`font-bold text-xs ${
                    item.source.rank === 'S' ? 'text-yellow-600' :
                    item.source.rank === 'A' ? 'text-emerald-600' :
                    item.source.rank === 'B' ? 'text-[#5e6ad2]' : 'text-[#9ca3af]'
                  }`}>{item.source.rank}</span>
                  <span style={{ color: '#9ca3af' }}>{item.source.code}</span>
                  <span className="flex-1" />
                  {item.published_at && (
                    <span style={{ color: '#9ca3af' }}>
                      {new Date(item.published_at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                </div>

                <p className="text-sm leading-relaxed" style={{ color: '#1f2937', fontFeatureSettings: '"cv01","ss03"' }}>
                  {item.title}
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
