import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, NewsItem } from '@/api'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export default function Timeline() {
  const [items, setItems] = useState<NewsItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getTimeline({ limit: 30 }).then(d => setItems(d.items)).finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm" style={{ color: '#8a8f98' }}>
        <span className="inline-block w-4 h-4 mr-2 rounded-full border-2 animate-spin" 
          style={{ borderColor: 'rgba(255,255,255,0.08)', borderTopColor: '#5e6ad2' }} />
        加载中...
      </div>
    )
  }

  return (
    <div>
      <h2 className="text-xl font-[510] px-5 pt-4 pb-1" style={{ color: '#f7f8f8', fontFeatureSettings: '"cv01","ss03"' }}>
        ⚡ 炸弹时间线
      </h2>
      <p className="text-[13px] px-5 pb-3" style={{ color: '#8a8f98' }}>
        实时量化每条新闻对A股公司的冲击
      </p>

      {items.map(item => (
        <Card key={item.id} className="mx-4 mb-2.5">
          {/* Source & Time */}
          <div className="flex items-center gap-2 text-xs mb-2">
            <span className={`font-bold text-sm ${
              item.source.rank === 'S' ? 'text-yellow-400' :
              item.source.rank === 'A' ? 'text-emerald-400' :
              item.source.rank === 'B' ? 'text-[#5e6ad2]' : 'text-[#62666d]'
            }`}>{item.source.rank}</span>
            <span style={{ color: '#8a8f98' }}>{item.source.code}</span>
            <span className="flex-1" />
            {item.published_at && (
              <span style={{ color: '#62666d' }}>{new Date(item.published_at).toLocaleString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
            )}
          </div>

          {/* Title */}
          <p className="text-[15px] leading-relaxed" style={{ color: '#f0f0f0', fontFeatureSettings: '"cv01","ss03"' }}>
            {item.title}
          </p>

          {/* Company Scores */}
          {item.top_companies.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {item.top_companies.slice(0, 4).map((c, i) => (
                <Link key={i} to={`/company/${c.code}`} className="no-underline">
                  <Badge variant={c.score > 0 ? 'positive' : 'negative'}>
                    <span>{c.short_name}</span>
                    <span className="font-bold">{c.score > 0 ? '+' : ''}{c.score.toFixed(2)}</span>
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>
      ))}
    </div>
  )
}
