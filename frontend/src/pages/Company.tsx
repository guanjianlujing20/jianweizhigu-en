import { useEffect, useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CalendarDays,
  ExternalLink,
  Newspaper,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { api, CompanyDetail } from '@/api'

type RelatedNews = CompanyDetail['related_news'][number]

function getExchangeUrl(code: string): string {
  if (/^6/.test(code)) return `https://www.sse.com.cn/assortment/stock/list/info/company/index.shtml?COMPANY_CODE=${code}`
  if (/^0|^3/.test(code)) return `https://www.szse.cn/certificate/individual/index.html?code=${code}`
  return ''
}

function getExchange(code: string): string {
  if (/^6/.test(code)) return '上交所'
  if (/^0|^3/.test(code)) return '深交所'
  if (/^[48]/.test(code)) return '北交所'
  return '交易所'
}

function getBoard(code: string, market?: string): string {
  if (market?.includes('创业板') || code.startsWith('300')) return '创业板'
  if (market?.includes('科创板') || code.startsWith('688')) return '科创板'
  if (market?.includes('北交所') || /^[48]/.test(code)) return '北交所'
  return market || '主板'
}

function formatScore(score: number) {
  return `${score > 0 ? '+' : ''}${score.toFixed(2)}`
}

function formatTime(ts?: string | null) {
  if (!ts) return '未知时间'
  const date = new Date(ts)
  return date.toLocaleString('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function toneColor(score: number) {
  if (score > 0) return '#dc2626'
  if (score < 0) return '#059669'
  return '#64748b'
}

function toneBg(score: number) {
  if (score > 0) return '#fef2f2'
  if (score < 0) return '#ecfdf5'
  return '#f1f5f9'
}

function compactText(value?: string | null, max = 180) {
  if (!value) return ''
  return value.length > max ? `${value.slice(0, max - 1)}…` : value
}

function ImpactAxis({ items }: { items: RelatedNews[] }) {
  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-[#dbe3ea] bg-[#fbfcfd] py-12 text-center text-sm text-[#94a3b8]">
        暂无近 30 天影响轨迹
      </div>
    )
  }

  const recent = [...items]
    .sort((a, b) => {
      if (!a.published_at) return 1
      if (!b.published_at) return -1
      return new Date(a.published_at).getTime() - new Date(b.published_at).getTime()
    })
    .slice(-18)
  const maxAbs = Math.max(0.1, ...recent.map(item => Math.abs(item.score)))

  return (
    <div className="rounded-lg border border-[#e5e7eb] bg-white p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#111827]">影响轨迹</h2>
          <p className="mt-0.5 text-xs text-[#94a3b8]">按发布时间排列，柱高代表冲击强度</p>
        </div>
        <span className="rounded-md bg-[#f8fafc] px-2 py-1 text-xs font-[650] text-[#64748b]">近 {recent.length} 条</span>
      </div>

      <div className="relative h-36 overflow-hidden rounded-lg bg-[#fbfcfd] px-3 py-5">
        <div className="absolute left-3 right-3 top-1/2 h-px bg-[#e5e7eb]" />
        <div className="relative grid h-full items-center gap-1" style={{ gridTemplateColumns: `repeat(${recent.length}, minmax(12px, 1fr))` }}>
          {recent.map((item, index) => {
            const height = Math.max(12, (Math.abs(item.score) / maxAbs) * 52)
            const positive = item.score >= 0
            return (
              <a
                key={`${item.title}-${index}`}
                href={item.url && item.url.startsWith('http') ? item.url : undefined}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative flex h-full items-center justify-center"
                title={`${formatTime(item.published_at)} ${formatScore(item.score)} ${item.title}`}
              >
                <span
                  className="absolute left-1/2 w-2 -translate-x-1/2 rounded-full transition-all group-hover:w-3"
                  style={{
                    height,
                    bottom: positive ? '50%' : undefined,
                    top: positive ? undefined : '50%',
                    background: toneColor(item.score),
                    opacity: 0.82,
                  }}
                />
                <span
                  className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white"
                  style={{ background: toneColor(item.score), boxShadow: '0 1px 4px rgba(15,23,42,0.14)' }}
                />
              </a>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function StatTile({ label, value, tone }: { label: string; value: string | number; tone?: 'positive' | 'negative' }) {
  const color = tone === 'positive' ? '#dc2626' : tone === 'negative' ? '#059669' : '#111827'
  return (
    <div className="rounded-lg border border-[#e5e7eb] bg-white px-4 py-3">
      <div className="text-[11px] font-[650] text-[#94a3b8]">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums" style={{ color }}>{value}</div>
    </div>
  )
}

export default function Company() {
  const { code } = useParams()
  const [data, setData] = useState<CompanyDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!code) return
    setLoading(true)
    setError('')
    api.getCompany(code, 30)
      .then(setData)
      .catch(e => {
        console.error(e)
        setError('公司详情加载失败，请稍后重试')
      })
      .finally(() => setLoading(false))
  }, [code])

  const sortedNews = useMemo(() => {
    if (!data) return []
    return [...data.related_news].sort((a, b) => {
      if (!a.published_at) return 1
      if (!b.published_at) return -1
      return new Date(b.published_at).getTime() - new Date(a.published_at).getTime()
    })
  }, [data])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm" style={{ color: '#9ca3af' }}>
        <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2"
          style={{ borderColor: '#e5e7eb', borderTopColor: '#0f766e' }} />
        加载中...
      </div>
    )
  }

  if (error) return <p className="py-20 text-center text-sm text-[#c2410c]">{error}</p>
  if (!data) return <p className="py-20 text-center text-sm text-[#9ca3af]">未找到该公司</p>

  const { company, dashboard } = data
  const strongest = sortedNews.reduce<RelatedNews | null>((best, item) => (
    Math.abs(item.score) > Math.abs(best?.score ?? 0) ? item : best
  ), sortedNews[0] || null)
  const directCount = sortedNews.filter(item => item.is_direct).length
  const indirectCount = sortedNews.length - directCount
  const positiveRatio = dashboard.total_news ? Math.round((dashboard.positive_news / dashboard.total_news) * 100) : 0
  const exchangeUrl = getExchangeUrl(company.code)
  const totalTone = dashboard.total_score > 0 ? 'positive' : dashboard.total_score < 0 ? 'negative' : undefined

  return (
    <div className="mx-auto max-w-none px-4 py-5 md:px-8">
      <Link to="/market" className="mb-4 inline-flex items-center gap-1.5 text-xs font-[650] text-[#64748b] no-underline transition-colors hover:text-[#0f766e]">
        <ArrowLeft size={14} />
        返回公司索引
      </Link>

      <section className="mb-5 overflow-hidden rounded-lg border border-[#e5e7eb] bg-white">
        <div className="border-b border-[#e5e7eb] bg-[#fbfcfd] px-5 py-5">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#ccfbf1] bg-[#f0fdfa] px-2.5 py-1 text-xs font-[650] text-[#0f766e]">
                  <Building2 size={13} />
                  公司档案
                </span>
                <span className="rounded-md bg-white px-2.5 py-1 text-xs font-[650] text-[#64748b] ring-1 ring-[#e5e7eb]">{getExchange(company.code)}</span>
                <span className="rounded-md bg-white px-2.5 py-1 text-xs font-[650] text-[#64748b] ring-1 ring-[#e5e7eb]">{getBoard(company.code, company.market)}</span>
              </div>

              <div className="flex min-w-0 flex-wrap items-end gap-3">
                <h1 className="text-3xl font-semibold leading-tight text-[#111827]">{company.short_name}</h1>
                <span className="pb-1 font-mono text-sm text-[#64748b]">{company.code}</span>
                {exchangeUrl && (
                  <a href={exchangeUrl} target="_blank" rel="noopener noreferrer" className="mb-1 inline-flex items-center gap-1 text-xs font-[650] text-[#0f766e] no-underline">
                    交易所资料
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-[#475569]">
                {compactText(company.intro || company.main_business || company.name, 220) || '暂无公司简介。'}
              </p>
            </div>

            <div className="min-w-[220px] rounded-lg border border-[#e5e7eb] bg-white p-4">
              <div className="text-xs font-[650] text-[#94a3b8]">30 日累计影响</div>
              <div className="mt-2 flex items-center gap-2">
                {dashboard.total_score >= 0 ? <TrendingUp size={22} color="#dc2626" /> : <TrendingDown size={22} color="#059669" />}
                <span className="text-3xl font-semibold tabular-nums" style={{ color: toneColor(dashboard.total_score) }}>
                  {formatScore(dashboard.total_score)}
                </span>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#f1f5f9]">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.min(100, Math.abs(dashboard.total_score) * 18)}%`, background: toneColor(dashboard.total_score) }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-px bg-[#e5e7eb] md:grid-cols-4">
          <StatTile label="相关新闻" value={dashboard.total_news} />
          <StatTile label="正向新闻" value={dashboard.positive_news} tone="positive" />
          <StatTile label="负向新闻" value={dashboard.negative_news} tone="negative" />
          <StatTile label="直接影响" value={directCount} />
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <main className="min-w-0 space-y-4">
          <ImpactAxis items={sortedNews} />

          <section className="rounded-lg border border-[#e5e7eb] bg-white">
            <div className="flex items-center justify-between gap-3 border-b border-[#e5e7eb] px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-[#111827]">影响叙事流</h2>
                <p className="mt-0.5 text-xs text-[#94a3b8]">近 30 天 / {sortedNews.length} 条</p>
              </div>
              <Newspaper size={17} className="text-[#94a3b8]" />
            </div>

            {sortedNews.length === 0 ? (
              <div className="py-16 text-center text-sm text-[#94a3b8]">暂无相关新闻影响记录</div>
            ) : (
              <div className="divide-y divide-[#f1f5f9]">
                {sortedNews.map((item, index) => {
                  const color = toneColor(item.score)
                  return (
                    <article key={`${item.title}-${index}`} className="grid gap-3 px-4 py-4 md:grid-cols-[112px_minmax(0,1fr)]">
                      <div className="text-xs text-[#94a3b8]">
                        <div className="inline-flex items-center gap-1.5 rounded-md bg-[#f8fafc] px-2 py-1 font-[650] text-[#64748b]">
                          <CalendarDays size={12} />
                          {formatTime(item.published_at)}
                        </div>
                      </div>

                      <div className="min-w-0">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <span className="rounded-md px-2 py-1 text-xs font-[750]" style={{ color, background: toneBg(item.score) }}>
                            {formatScore(item.score)}
                          </span>
                          <span className="rounded-md bg-[#f8fafc] px-2 py-1 text-[11px] font-[650] text-[#64748b]">
                            {item.is_direct ? '直接影响' : '间接影响'}
                          </span>
                        </div>

                        <h3 className="text-[15px] font-semibold leading-6 text-[#111827]">
                          {item.url && item.url.startsWith('http') ? (
                            <a href={item.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1 text-[#111827] no-underline transition-colors hover:text-[#0f766e]">
                              <span>{item.title}</span>
                              <ArrowUpRight size={13} className="mt-1 shrink-0" />
                            </a>
                          ) : item.title}
                        </h3>

                        {item.reason && (
                          <p className="mt-2 text-sm leading-6 text-[#475569]">{item.reason}</p>
                        )}

                        <div className="mt-3 flex items-center gap-2">
                          <span className="text-[11px] font-[650] text-[#94a3b8]">力度</span>
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#f1f5f9]">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(100, Math.max(4, Math.abs(item.score) * 100))}%`,
                                background: color,
                              }}
                            />
                          </div>
                          <span className="font-mono text-xs font-semibold tabular-nums" style={{ color }}>{formatScore(item.score)}</span>
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </main>

        <aside className="space-y-4">
          <section className="rounded-lg border border-[#e5e7eb] bg-white p-4">
            <h2 className="text-sm font-semibold text-[#111827]">公司画像</h2>
            <div className="mt-4 space-y-3">
              <div>
                <div className="mb-1 flex items-center justify-between text-xs font-[650] text-[#64748b]">
                  <span>正向占比</span>
                  <span>{positiveRatio}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#ecfdf5]">
                  <div className="h-full rounded-full bg-[#dc2626]" style={{ width: `${positiveRatio}%` }} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-[#f8fafc] p-3">
                  <div className="text-[11px] font-[650] text-[#94a3b8]">直接</div>
                  <div className="mt-1 text-lg font-semibold text-[#111827]">{directCount}</div>
                </div>
                <div className="rounded-lg bg-[#f8fafc] p-3">
                  <div className="text-[11px] font-[650] text-[#94a3b8]">间接</div>
                  <div className="mt-1 text-lg font-semibold text-[#111827]">{indirectCount}</div>
                </div>
              </div>

              <div className="rounded-lg bg-[#f8fafc] p-3">
                <div className="text-[11px] font-[650] text-[#94a3b8]">所属行业</div>
                <div className="mt-1 text-sm font-semibold text-[#111827]">{company.industry || '未分类'}</div>
              </div>
            </div>
          </section>

          {strongest && (
            <section className="rounded-lg border border-[#e5e7eb] bg-white p-4">
              <h2 className="text-sm font-semibold text-[#111827]">最强事件</h2>
              <div className="mt-3 rounded-lg p-3" style={{ background: toneBg(strongest.score) }}>
                <div className="mb-2 inline-flex rounded-md bg-white px-2 py-1 text-xs font-[750]" style={{ color: toneColor(strongest.score) }}>
                  {formatScore(strongest.score)}
                </div>
                <p className="text-sm font-semibold leading-6 text-[#111827]">{strongest.title}</p>
                <p className="mt-2 text-xs leading-5 text-[#64748b]">{compactText(strongest.reason, 140)}</p>
              </div>
            </section>
          )}

          <section className="rounded-lg border border-[#e5e7eb] bg-white p-4">
            <h2 className="text-sm font-semibold text-[#111827]">基础资料</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-[#94a3b8]">公司全称</dt>
                <dd className="text-right text-[#334155]">{company.name || company.short_name}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#94a3b8]">上市日期</dt>
                <dd className="text-right text-[#334155]">{company.list_date || '--'}</dd>
              </div>
              {company.website && (
                <div className="flex justify-between gap-3">
                  <dt className="text-[#94a3b8]">官网</dt>
                  <dd className="text-right">
                    <a href={company.website} target="_blank" rel="noopener noreferrer" className="text-[#0f766e] no-underline">打开</a>
                  </dd>
                </div>
              )}
            </dl>
          </section>
        </aside>
      </div>
    </div>
  )
}
