import { Card } from '@/components/ui/card'

export default function DailyView() {
  return (
    <div className="max-w-3xl mx-auto px-4 md:px-6 py-4 md:py-6">
      <h2 className="text-lg font-[510] mb-1" style={{ color: '#111' }}>日报</h2>
      <p className="text-xs mb-6" style={{ color: '#9ca3af' }}>每日市场新闻冲击波综述</p>

      <div className="grid grid-cols-3 gap-3 mb-6">
        {[
          { label: '监控公司', value: '4,596' },
          { label: '今日新闻', value: '--' },
          { label: '已评分', value: '--' },
        ].map(s => (
          <div key={s.label} className="text-center py-4 rounded-lg" style={{ background: '#f9fafb' }}>
            <p className="text-2xl font-[510]" style={{ color: '#111' }}>{s.value}</p>
            <p className="text-xs mt-1" style={{ color: '#9ca3af' }}>{s.label}</p>
          </div>
        ))}
      </div>

      <Card>
        <p className="text-sm font-[510] mb-2" style={{ color: '#111' }}>日报功能即将上线</p>
        <p className="text-xs leading-relaxed" style={{ color: '#6b7280' }}>
          日报将每日自动生成市场新闻冲击波综述，包括：<br />
          最受关注的新闻 Top 10、受影响最大的公司排行、<br />
          行业冲击热度图、市场情绪指数等。
        </p>
      </Card>
    </div>
  )
}
