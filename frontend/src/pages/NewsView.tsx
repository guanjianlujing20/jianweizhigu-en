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
      <div className="flex items-center justify-center py-20 text-sm" style={{ color: '#62666d' }}>
        <span className="inline-block w-4 h-4 mr-2 rounded-full border-2 animate-spin" 
          style={{ borderColor: 'rgba(255,255,255,0.08)', borderTopColor: '#5e6ad2' }} />
        加载中...
      </div>
    )
  }

  const positiveCount = items.filter(i => i.top_companies.some(c => c.score > 0)).length
  const negativeCount = items.filter(i => i.top_companies.some(c => c.score < 0)).length

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-6 py-4 md:py-6">
      {/* Stats bar */}
      <div className="flex items-center gap-6 pb-4 mb-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div>
          <p className="text-2xl font-[510]" style={{ color: '#f7f8f8' }}>{items.length}</p>
          <p className="text-[11px]" style={{ color: '#62666d' }}>今日新闻</p>
        </div>
        <div className="text-right">
          <p className="text-lg font-[510]" style={{ color: '#10b981' }}>{positiveCount}</p>
          <p className="text-[11px]" style={{ color: '#62666d' }}>正面影响</p>
        </div>
        <div className="text-right">
          <p className="text-lg font-[510]" style={{ color: '#ff1744' }}>{negativeCount}</p>
          <p className="text-[11px]" style={{ color: '#62666d' }}>负面影响</p>
        </div>
        <div className="flex-1" />
        <select className="text-xs px-2 py-1.5 rounded-md outline-none cursor-pointer" style={{ background: 'rgba(255,255,255,0.05)', color: '#8a8f98', border: '1px solid rgba(255,255,255,0.08)' }}>
          <option>全部信源</option>
          <option>S 级</option>
          <option>A 级</option>
          <option>B 级</option>
        </select>
      </div>

      {/* Timeline */}
      <div className="relative">
        <div className="absolute left-[7px] top-2 bottom-0 w-px" style={{ background: 'rgba(255,255,255,0.06)' }} />

        {items.map((item, idx) => {
          const hasPositive = item.top_companies.some(c => c.score > 0)
          const hasNegative = item.top_companies.some(c => c.score < 0)
          const dotColor = hasNegative ? '#ff1744' : hasPositive ? '#10b981' : 'rgba(255,255,255,0.15)'
          const dotBg = hasNegative ? 'rgba(255,23,68,0.15)' : hasPositive ? 'rgba(16,185,129,0.15)' : 'rgba(255,255,255,0.05)'

          return (
            <div key={item.id} className="relative pl-8 pb-4">
              {/* Timeline dot */}
              <div className="absolute left-0 top-1.5 w-[15px] h-[15px] rounded-full z-10" style={{ background: dotBg, border: `2px solid ${dotColor}` }} />

              {/* Card */}
              <Card style={{ 
                borderLeft: `3px solid ${hasNegative ? '#ff1744' : hasPositive ? '#10b981' : 'rgba(255,255,255,0.15)'}`,
                animation: `slideUp 0.3s ease-out ${idx * 25}ms both`,
              }}>
                {/* Meta */}
                <div className="flex items-center gap-2 text-xs mb-2">
                  {item.impact_count > 0 && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ background: 'rgba(255,215,0,0.1)', color: '#cca300' }}>
                      波及 {item.impact_count} 家
                    </span>
                  )}
                  <span className={`font-bold text-xs ${
                    item.source.rank === 'S' ? 'text-yellow-500' :
                    item.source.rank === 'A' ? 'text-emerald-400' :
                    item.source.rank === 'B' ? 'text-[#5e6ad2]' : 'text-[#62666d]'
                  }`}>{item.source.rank}</span>
                  <span style={{ color: '#62666d' }}>{item.source.code}</span>
                  <span className="flex-1" />
                  {item.published_at && (
                    <span style={{ color: '#555' }}>
                      {new Date(item.published_at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                </div>

                {/* Title */}
                <p className="text-sm leading-relaxed" style={{ color: '#e8e8e8', fontFeatureSettings: '"cv01","ss03"' }}>
                  {item.title}
                </p>

                {/* Affected companies */}
                {item.top_companies.length > 0 && (
                  <div className="mt-3 pt-3" style={{ borderTop: '1px solid rgba(255,255,255,0.04)' }}>
                    <div className="flex flex-wrap gap-1.5">
                      {item.top_companies.slice(0, 5).map((c, i) => (
                        <Link key={i} to={`/company/${c.code}`} className="no-underline">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-[510] border transition-all hover:opacity-80"
                            style={{
                              background: c.score > 0 ? 'rgba(16,185,129,0.08)' : 'rgba(255,23,68,0.08)',
                              borderColor: c.score > 0 ? 'rgba(16,185,129,0.15)' : 'rgba(255,23,68,0.15)',
                              color: c.score > 0 ? '#10b981' : '#ff1744',
                            }}>
                            <span>{c.short_name}</span>
                            <span style={{ fontWeight: 600 }}>{c.score > 0 ? '+' : ''}{c.score.toFixed(1)}</span>
                          </span>
                        </Link>
                      ))}
                      {item.impact_count > 5 && (
                        <span className="text-xs py-1" style={{ color: '#555' }}>+{item.impact_count - 5}</span>
                      )}
                    </div>
                  </div>
                )}
              </Card>
            </div>
          )
        })}
      </div>

      <style>{`
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  )
}
