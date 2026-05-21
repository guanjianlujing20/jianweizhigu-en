import { useEffect, useState } from 'react'
import { api } from '@/api'
import { Card } from '@/components/ui/card'

export default function DailyView() {
  const [stats, setStats] = useState({ total: 0, scored: 0, companies: 4596 })

  useEffect(() => {
    api.getTimeline({ limit: 1 }).then(d => setStats(s => ({ ...s, total: d.total })))
    api.getCompanies({ limit: 1 }).then(d => setStats(s => ({ ...s, companies: d.total })))
  }, [])

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-6 py-4 md:py-6">
      <h2 className="text-lg font-[510] mb-1" style={{ color: '#f7f8f8' }}>日报</h2>
      <p className="text-xs mb-6" style={{ color: '#62666d' }}>每日市场新闻冲击波综述</p>

      <div className="grid grid-cols-3 gap-3 mb-6">
        {[
          { label: '监控公司', value: String(stats.companies) },
          { label: '今日新闻', value: String(stats.total) },
          { label: '已评分', value: String(stats.scored || '...') },
        ].map(s => (
          <div key={s.label} className="text-center py-4 rounded-lg" style={{ background: 'rgba(255,255,255,0.03)' }}>
            <p className="text-2xl font-[510]" style={{ color: '#f7f8f8' }}>{s.value}</p>
            <p className="text-[11px] mt-1" style={{ color: '#62666d' }}>{s.label}</p>
          </div>
        ))}
      </div>

      <Card>
        <p className="text-sm font-[510] mb-2" style={{ color: '#f7f8f8' }}>日报功能即将上线</p>
        <p className="text-xs leading-relaxed" style={{ color: '#62666d' }}>
          日报将每日自动生成市场新闻冲击波综述，包括：<br />
          最受关注的新闻 Top 10、受影响最大的公司排行、<br />
          行业冲击热度图、市场情绪指数等。
        </p>
      </Card>
    </div>
  )
}
