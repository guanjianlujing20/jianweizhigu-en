import { Card } from '@/components/ui/card'

const sources = [
  { name: '财联社电报', level: 'A', desc: '实时 A 股快讯，7x24 小时财经新闻', method: 'akshare stock_info_global_cls' },
  { name: '华尔街见闻', level: 'B', desc: '实时快讯 + 深度财经文章', method: 'REST API（公开）' },
  { name: '深交所公告', level: 'S', desc: '深交所上市公司官方公告', method: 'POST JSON API' },
  { name: '东方财富', level: 'B', desc: '全球财经新闻聚合', method: 'akshare stock_info_global_em' },
  { name: '央视新闻', level: 'B', desc: '央视新闻频道', method: 'akshare news_cctv' },
  { name: '上交所公告', level: 'S', desc: '上交所上市公司官方公告', method: 'JSONP API（调试中）' },
]

export default function SourcesView() {
  return (
    <div className="max-w-3xl mx-auto px-4 md:px-6 py-4 md:py-6">
      <h2 className="text-lg font-[510] mb-1" style={{ color: '#f7f8f8' }}>信源</h2>
      <p className="text-xs mb-6" style={{ color: '#62666d' }}>数据来源与接入方式</p>

      <div className="space-y-2">
        {sources.map(s => (
          <Card key={s.name}>
            <div className="flex items-center gap-2 mb-1">
              <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${
                s.level === 'S' ? 'text-yellow-500' : s.level === 'A' ? 'text-emerald-400' : 'text-[#5e6ad2]'
              }`} style={{ background: s.level === 'S' ? 'rgba(255,215,0,0.1)' : s.level === 'A' ? 'rgba(16,185,129,0.1)' : 'rgba(94,106,210,0.1)' }}>
                {s.level}
              </span>
              <p className="text-sm font-[510]" style={{ color: '#e8e8e8' }}>{s.name}</p>
            </div>
            <p className="text-xs mb-1" style={{ color: '#8a8f98' }}>{s.desc}</p>
            <p className="text-[10px]" style={{ color: '#555' }}>接入: {s.method}</p>
          </Card>
        ))}
      </div>
    </div>
  )
}
