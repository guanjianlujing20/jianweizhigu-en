import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, NewsItem } from '@/api'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

/**
 * 炸弹时间线 — 新闻视角
 * 
 * 每条新闻是一颗炸弹，从上方坠落，撞击到相关公司产生涟漪。
 * 纵轴：时间（新闻从新到旧）
 * 横轴：受影响的公司（冲击波扩散）
 */

export default function Timeline() {
  const [items, setItems] = useState<NewsItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getTimeline({ limit: 50 }).then(d => setItems(d.items)).finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm" style={{ color: '#8a8f98' }}>
        <span className="inline-block w-4 h-4 mr-2 rounded-full border-2 animate-spin" 
          style={{ borderColor: 'rgba(255,255,255,0.08)', borderTopColor: '#5e6ad2' }} />
        加载炸弹中...
      </div>
    )
  }

  return (
    <div>
      {/* 爆炸统计 */}
      <div className="flex items-center gap-4 px-5 py-3">
        <div>
          <p className="text-2xl font-[510]" style={{ color: '#ffd700' }}>{items.length}</p>
          <p className="text-[10px] font-[510] uppercase tracking-wider" style={{ color: '#8a8f98' }}>今日炸弹</p>
        </div>
        <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.08)' }} />
        <div className="text-right">
          <p className="text-lg font-[510]" style={{ color: '#10b981' }}>
            {items.filter(i => i.top_companies.some(c => c.score > 0)).length}
          </p>
          <p className="text-[10px] font-[510] uppercase tracking-wider" style={{ color: '#8a8f98' }}>利好冲击</p>
        </div>
        <div className="text-right">
          <p className="text-lg font-[510]" style={{ color: '#ff1744' }}>
            {items.filter(i => i.top_companies.some(c => c.score < 0)).length}
          </p>
          <p className="text-[10px] font-[510] uppercase tracking-wider" style={{ color: '#8a8f98' }}>利空冲击</p>
        </div>
      </div>

      {/* 炸弹时间线 */}
      <div className="relative">
        {/* 时间轴线 */}
        <div className="absolute left-[18px] top-0 bottom-0 w-px" style={{ background: 'rgba(255,255,255,0.06)' }} />

        {items.map((item, idx) => (
          <div key={item.id} className="relative pl-11 pr-4 pb-3 animate-fadeIn" style={{ animationDelay: `${idx * 30}ms`, animationFillMode: 'both' }}>
            
            {/* 炸弹落点 */}
            <div className="absolute left-[11px] top-1.5 w-3.5 h-3.5 rounded-full flex items-center justify-center z-10"
              style={{ 
                background: item.top_companies.some(c => c.score < 0) 
                  ? 'rgba(255,23,68,0.2)' 
                  : item.top_companies.some(c => c.score > 0) 
                    ? 'rgba(16,185,129,0.2)' 
                    : 'rgba(255,255,255,0.08)',
                border: `2px solid ${
                  item.top_companies.some(c => c.score < 0) 
                    ? '#ff1744' 
                    : item.top_companies.some(c => c.score > 0) 
                      ? '#10b981' 
                      : 'rgba(255,255,255,0.15)'
                }`,
              }}>
              <span className="text-[6px]">💥</span>
            </div>

            {/* 炸弹卡片 */}
            <Card className="animate-slideUp" style={{ 
              borderLeft: `3px solid ${
                item.top_companies.some(c => c.score < 0) 
                  ? '#ff1744' 
                  : item.top_companies.some(c => c.score > 0) 
                    ? '#10b981' 
                    : 'rgba(255,255,255,0.15)'
              }`,
              animationDelay: `${idx * 30}ms`, 
              animationFillMode: 'both' 
            }}>
              {/* 信源标签 */}
              <div className="flex items-center gap-2 text-[11px] mb-2">
                {/* 冲击波强度 */}
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded"
                  style={{ 
                    background: item.impact_count > 0 ? 'rgba(255,215,0,0.15)' : 'rgba(255,255,255,0.05)',
                    color: item.impact_count > 0 ? '#ffd700' : '#62666d'
                  }}>
                  冲击波 ×{item.impact_count || '—'}
                </span>
                <span className={`font-bold text-xs ${
                  item.source.rank === 'S' ? 'text-yellow-400' :
                  item.source.rank === 'A' ? 'text-emerald-400' :
                  item.source.rank === 'B' ? 'text-[#5e6ad2]' : 'text-[#62666d]'
                }`}>{item.source.rank}</span>
                <span style={{ color: '#8a8f98' }}>{item.source.code}</span>
                <span className="flex-1" />
                {item.published_at && (
                  <span style={{ color: '#62666d' }}>
                    {new Date(item.published_at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
              </div>

              {/* 新闻标题 — 炸弹命名 */}
              <p className="text-[14px] font-[510] leading-relaxed" style={{ color: '#f0f0f0', fontFeatureSettings: '"cv01","ss03"' }}>
                {item.title}
              </p>

              {/* 冲击波 — 受影响公司 */}
              {item.top_companies.length > 0 && (
                <div className="mt-3 pt-3" style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                  <p className="text-[10px] font-[510] uppercase tracking-wider mb-2" style={{ color: '#8a8f98' }}>冲击波及</p>
                  <div className="flex flex-wrap gap-1.5">
                    {item.top_companies.map((c, i) => (
                      <Link key={i} to={`/company/${c.code}`} className="no-underline group">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-[510] border transition-all hover:scale-105"
                          style={{
                            background: c.score > 0 ? 'rgba(16,185,129,0.1)' : 'rgba(255,23,68,0.1)',
                            borderColor: c.score > 0 ? 'rgba(16,185,129,0.2)' : 'rgba(255,23,68,0.2)',
                            color: c.score > 0 ? '#10b981' : '#ff1744',
                          }}>
                          <span>{c.short_name}</span>
                          <span className="font-bold">{c.score > 0 ? '+' : ''}{c.score.toFixed(1)}</span>
                        </div>
                      </Link>
                    ))}
                    {item.impact_count > 4 && (
                      <span className="text-[11px] py-1" style={{ color: '#62666d' }}>+{item.impact_count - 4} 更多</span>
                    )}
                  </div>
                </div>
              )}
            </Card>
          </div>
        ))}
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn { animation: fadeIn 0.4s ease-out; }
        .animate-slideUp { animation: slideUp 0.4s ease-out; }
      `}</style>
    </div>
  )
}
