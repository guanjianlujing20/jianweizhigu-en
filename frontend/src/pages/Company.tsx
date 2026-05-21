import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { api, CompanyDetail } from '@/api'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useStore } from '@/store'

/**
 * 股票视角 — 单只股票受影响的新闻聚合
 * 
 * 纵轴：时间（新闻从新到旧）
 * 横轴：评分强度（利好→利空）
 * 每一条新闻都是一颗击中该股票的炸弹
 */

function ImpactBar({ score }: { score: number }) {
  const width = Math.abs(score) * 50
  return (
    <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.05)' }}>
      <div className="h-full rounded-full transition-all" style={{
        width: `${width}%`,
        marginLeft: score < 0 ? 'auto' : '0',
        background: score > 0 ? '#10b981' : '#ff1744',
      }} />
    </div>
  )
}

export default function Company() {
  const { code } = useParams()
  const setFocusStock = useStore(s => s.setFocusStock)
  const [data, setData] = useState<CompanyDetail | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!code) return
    setFocusStock(code)
    api.getCompany(code, 30).then(setData).finally(() => setLoading(false))
    return () => setFocusStock(null)
  }, [code])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm" style={{ color: '#8a8f98' }}>
        <span className="inline-block w-4 h-4 mr-2 rounded-full border-2 animate-spin"
          style={{ borderColor: 'rgba(255,255,255,0.08)', borderTopColor: '#5e6ad2' }} />
        加载股票数据中...
      </div>
    )
  }

  if (!data) {
    return <p className="text-center py-20 text-sm" style={{ color: '#62666d' }}>未找到该股票</p>
  }

  const { company, dashboard, related_news } = data

  // 按时间排序
  const sortedNews = [...related_news].sort((a, b) => {
    if (!a.published_at) return 1
    if (!b.published_at) return -1
    return new Date(b.published_at).getTime() - new Date(a.published_at).getTime()
  })

  return (
    <div>
      {/* 返回 + 股票头 */}
      <Link to="/" className="inline-flex items-center gap-1 px-5 pt-3 pb-1 text-xs no-underline" style={{ color: '#5e6ad2' }}>
        ← 返回爆炸时间线
      </Link>

      {/* 股票铭牌 — 靶心 */}
      <Card className="mx-4 mb-3 text-center py-5 relative overflow-hidden">
        {/* 靶心背景 */}
        <div className="absolute inset-0 opacity-5" style={{
          background: `radial-gradient(circle at 50% 50%, 
            ${dashboard.total_score >= 0 ? '#10b981' : '#ff1744'} 0%, 
            transparent 70%)`,
        }} />
        
        <div className="relative">
          <div className="text-3xl mb-1">🎯</div>
          <h1 className="text-2xl font-[510]" style={{ color: '#f7f8f8' }}>{company.short_name}</h1>
          <div className="flex items-center justify-center gap-2 mt-1">
            <Badge variant="outline" className="text-[10px]">{company.code}</Badge>
            <span className="text-[11px]" style={{ color: '#8a8f98' }}>{company.industry}</span>
          </div>

          {/* 综合评分 — 炸弹当量 */}
          <div className="mt-4 inline-flex items-center gap-2 px-5 py-2 rounded-full" style={{
            background: dashboard.total_score >= 0 
              ? 'rgba(16,185,129,0.1)' 
              : 'rgba(255,23,68,0.1)',
            border: `1px solid ${dashboard.total_score >= 0 ? 'rgba(16,185,129,0.2)' : 'rgba(255,23,68,0.2)'}`,
          }}>
            <span className="text-lg">💥</span>
            <div>
              <p className="text-2xl font-bold" style={{
                color: dashboard.total_score >= 0 ? '#10b981' : '#ff1744'
              }}>
                {dashboard.total_score >= 0 ? '+' : ''}{dashboard.total_score.toFixed(2)}
              </p>
              <p className="text-[10px] font-[510] uppercase tracking-wider" style={{ color: '#8a8f98' }}>累计冲击当量</p>
            </div>
          </div>
        </div>
      </Card>

      {/* 命中统计 */}
      <div className="grid grid-cols-3 gap-2 px-4 mb-3">
        {[
          { label: '利好命中', value: String(dashboard.positive_news), color: '#10b981', icon: '🟢' },
          { label: '利空命中', value: String(dashboard.negative_news), color: '#ff1744', icon: '🔴' },
          { label: '总命中数', value: String(dashboard.total_news), color: '#f7f8f8', icon: '💣' },
        ].map(m => (
          <div key={m.label} className="text-center py-3 rounded-lg" style={{ background: 'rgba(255,255,255,0.03)' }}>
            <p className="text-lg">{m.icon}</p>
            <p className="text-xl font-[510] mt-0.5" style={{ color: m.color }}>{m.value}</p>
            <p className="text-[10px] mt-0.5 font-[510]" style={{ color: '#8a8f98' }}>{m.label}</p>
          </div>
        ))}
      </div>

      {/* 命中的新闻 — 炸弹列表 */}
      {sortedNews.length > 0 && (
        <>
          <div className="flex items-center gap-2 px-5 py-2">
            <span className="text-sm font-[510]" style={{ color: '#f7f8f8' }}>💣 命中记录</span>
            <span className="text-[11px]" style={{ color: '#62666d' }}>近30天 · {sortedNews.length} 条</span>
          </div>

          {sortedNews.map((n, i) => (
            <Card key={i} className="mx-4 mb-2" style={{
              borderLeft: `3px solid ${n.score > 0 ? '#10b981' : '#ff1744'}`,
            }}>
              {/* 评分 + 时间 */}
              <div className="flex items-center gap-2 mb-1.5">
                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold"
                  style={{
                    background: n.score > 0 ? 'rgba(16,185,129,0.1)' : 'rgba(255,23,68,0.1)',
                    color: n.score > 0 ? '#10b981' : '#ff1744',
                  }}>
                  <span>{n.score > 0 ? '💥+' : '💥'}{n.score.toFixed(1)}</span>
                </div>
                <span className="text-[11px]" style={{ color: '#8a8f98' }}>
                  {n.published_at ? new Date(n.published_at).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
                </span>
                <span className="flex-1" />
                <span className="text-[10px] font-[510]" style={{ color: n.is_direct ? '#ffd700' : '#62666d' }}>
                  {n.is_direct ? '直接命中' : '波及'}
                </span>
              </div>

              {/* 标题 */}
              <p className="text-[13px] leading-relaxed" style={{ color: '#f0f0f0' }}>{n.title}</p>

              {/* 评分理由 */}
              <p className="text-[11px] mt-1.5 leading-relaxed" style={{ color: '#8a8f98' }}>{n.reason}</p>

              {/* 冲击力度 */}
              <div className="flex items-center gap-2 mt-2">
                <span className="text-[10px] font-[510]" style={{ color: '#62666d' }}>冲击力</span>
                <ImpactBar score={n.score} />
                <span className="text-[11px] font-bold" style={{ color: n.score > 0 ? '#10b981' : '#ff1744' }}>
                  {n.score > 0 ? '+' : ''}{n.score.toFixed(2)}
                </span>
              </div>
            </Card>
          ))}
        </>
      )}
    </div>
  )
}
