import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowUp,
  Clock3,
  ExternalLink,
  Filter,
  Network,
  Radio,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { api, NewsItem } from '@/api'
import { Card } from '@/components/ui/card'
import BlastChainModal from '@/components/BlastChainModal'

const PAGE_SIZE = 40

const SOURCE_OPTIONS: { code: string; name: string }[] = [
  { code: 'cls_telegraph', name: '财联社电报' },
  { code: 'wallstreetcn', name: '华尔街见闻' },
  { code: 'eastmoney_global', name: '东方财富' },
  { code: 'cninfo', name: '巨潮资讯网' },
  { code: 'sse_announcement', name: '上交所公告' },
  { code: 'szse_announcement', name: '深交所公告' },
  { code: 'news_cctv', name: '央视新闻' },
]

const SOURCE_COLORS: Record<string, string> = {
  cls_telegraph: '#b45309',
  wallstreetcn: '#2563eb',
  wallstreetcn_live: '#2563eb',
  wallstreetcn_article: '#0f766e',
  eastmoney_global: '#b91c1c',
  cninfo: '#6d28d9',
  sse_announcement: '#047857',
  szse_announcement: '#c2410c',
  news_cctv: '#be185d',
}

const WALLSTREETCN_CODES = ['wallstreetcn_live', 'wallstreetcn_article']

const NEWS_TYPES = [
  { key: '', label: '全部' },
  { key: 'policy', label: '政策' },
  { key: 'earnings', label: '财报' },
  { key: 'geopolitics', label: '地缘' },
  { key: 'lawsuit', label: '诉讼' },
  { key: 'announcement', label: '公告' },
  { key: 'industry', label: '行业' },
  { key: 'hr', label: '人事' },
]

const NEWS_TYPE_LABELS: Record<string, string> = {
  policy: '政策',
  earnings: '财报',
  geopolitics: '地缘',
  lawsuit: '诉讼',
  announcement: '公告',
  industry: '行业',
  hr: '人事',
}

type ImpactTone = 'positive' | 'negative' | 'neutral'

const THRESHOLD_PRESETS = [0, 0.05, 0.1, 0.3, 0.5]

function clampThreshold(value: number) {
  if (!Number.isFinite(value)) return 0
  return Math.min(1, Math.max(0, value))
}

function getSourceName(code: string): string {
  if (WALLSTREETCN_CODES.includes(code)) return '华尔街见闻'
  return SOURCE_OPTIONS.find(o => o.code === code)?.name || code
}

function formatTime(ts?: string | null): { dayLabel: string; timeLabel: string; fullLabel: string } {
  if (!ts) return { dayLabel: '未知', timeLabel: '--:--', fullLabel: '未知时间' }
  const d = new Date(ts)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const yesterday = new Date(today.getTime() - 86400000)
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const pad2 = (n: number) => n.toString().padStart(2, '0')
  const monthDay = `${d.getMonth() + 1}月${d.getDate()}日`
  const dayLabel = target.getTime() === today.getTime()
    ? '今天'
    : target.getTime() === yesterday.getTime()
      ? '昨天'
      : monthDay
  const timeLabel = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
  return { dayLabel, timeLabel, fullLabel: `${monthDay} ${timeLabel}` }
}

function getPrimaryImpact(item: NewsItem) {
  return item.top_companies.reduce((best, current) => (
    Math.abs(current.score) > Math.abs(best?.score ?? 0) ? current : best
  ), item.top_companies[0])
}

function getMaxScore(item: NewsItem): number {
  const primary = getPrimaryImpact(item)
  return Math.abs(primary?.score ?? 0)
}

function getTone(item: NewsItem): ImpactTone {
  const primary = getPrimaryImpact(item)
  if (!primary || Math.abs(primary.score) < 0.05) return 'neutral'
  return primary.score > 0 ? 'positive' : 'negative'
}

function getToneColor(tone: ImpactTone) {
  if (tone === 'positive') return '#dc2626'
  if (tone === 'negative') return '#059669'
  return '#6b7280'
}

function getToneLabel(tone: ImpactTone) {
  if (tone === 'positive') return '利好'
  if (tone === 'negative') return '利空'
  return '中性'
}

function truncateText(text: string, length: number) {
  return text.length > length ? `${text.slice(0, length)}...` : text
}

function groupByDay(items: NewsItem[]) {
  return items.reduce<Record<string, NewsItem[]>>((acc, item) => {
    const key = item.published_at ? new Date(item.published_at).toDateString() : 'unknown'
    if (!acc[key]) acc[key] = []
    acc[key].push(item)
    return acc
  }, {})
}

function SourceMark({ code }: { code: string }) {
  const color = SOURCE_COLORS[code] || '#6b7280'
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-[510]" style={{ color }}>
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
      <span className="truncate">{getSourceName(code)}</span>
    </span>
  )
}

function ImpactPill({ item }: { item: NewsItem }) {
  const tone = getTone(item)
  const color = getToneColor(tone)
  const primary = getPrimaryImpact(item)
  return (
    <span
      className="inline-flex h-7 min-w-[72px] items-center justify-center rounded-md px-2 text-xs font-semibold tabular-nums"
      style={{ color, background: tone === 'neutral' ? '#f3f4f6' : `${color}12`, border: `1px solid ${tone === 'neutral' ? '#e5e7eb' : `${color}24`}` }}
    >
      {primary ? `${primary.score > 0 ? '+' : ''}${primary.score.toFixed(1)}` : '0.0'}
    </span>
  )
}

function ImpactOverview({
  items,
  selectedId,
  onSelect,
}: {
  items: NewsItem[]
  selectedId: number | null
  onSelect: (id: number) => void
}) {
  const rankedItems = [...items]
    .sort((a, b) => getMaxScore(b) - getMaxScore(a))
    .slice(0, 5)
  const positiveCount = items.filter(item => getTone(item) === 'positive').length
  const negativeCount = items.filter(item => getTone(item) === 'negative').length
  const neutralCount = Math.max(0, items.length - positiveCount - negativeCount)
  const impactedCompanies = items.reduce((sum, item) => sum + item.impact_count, 0)

  return (
    <section className="mb-4 overflow-hidden rounded-lg border border-[#e5e7eb] bg-white">
      <div className="flex flex-col gap-3 border-b border-[#f0f0f0] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Activity size={16} color="#111827" />
          <span className="text-sm font-semibold text-[#111827]">重点冲击</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6b7280]">
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#dc2626]" />利好 {positiveCount}</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#059669]" />利空 {negativeCount}</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#6b7280]" />中性 {neutralCount}</span>
        </div>
      </div>
      <div className="grid gap-4 px-4 py-4 lg:grid-cols-[180px_minmax(0,1fr)]">
        <div className="grid grid-cols-3 gap-2 lg:grid-cols-1">
          <div className="rounded-md bg-[#f9fafb] px-3 py-2">
            <p className="text-xs text-[#9ca3af]">新闻</p>
            <p className="text-lg font-semibold tabular-nums text-[#111827]">{items.length}</p>
          </div>
          <div className="rounded-md bg-[#f9fafb] px-3 py-2">
            <p className="text-xs text-[#9ca3af]">波及</p>
            <p className="text-lg font-semibold tabular-nums text-[#111827]">{impactedCompanies}</p>
          </div>
          <div className="rounded-md bg-[#f9fafb] px-3 py-2">
            <p className="text-xs text-[#9ca3af]">最高</p>
            <p className="text-lg font-semibold tabular-nums text-[#111827]">
              {rankedItems[0] ? getMaxScore(rankedItems[0]).toFixed(2) : '0.00'}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          {rankedItems.length === 0 ? (
            <p className="rounded-md bg-[#f9fafb] px-3 py-4 text-sm text-[#9ca3af]">当前筛选下暂无可排序新闻</p>
          ) : rankedItems.map(item => {
            const tone = getTone(item)
            const color = getToneColor(tone)
            const selected = selectedId === item.id
            const { timeLabel } = formatTime(item.published_at)
            const primary = getPrimaryImpact(item)
            return (
              <button
                key={item.id}
                type="button"
                className="grid w-full min-w-0 grid-cols-[46px_minmax(0,1fr)_auto] items-center gap-3 rounded-md border px-3 py-2 text-left transition-colors hover:bg-[#f9fafb]"
                style={{ borderColor: selected ? color : '#f0f0f0', boxShadow: selected ? `inset 3px 0 0 ${color}` : 'none' }}
                onClick={() => onSelect(item.id)}
                title={item.title}
              >
                <span className="font-mono text-xs font-semibold tabular-nums text-[#6b7280]">{timeLabel}</span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-[510] text-[#111827]">{item.title}</span>
                  <span className="mt-0.5 block truncate text-xs text-[#9ca3af]">
                    {primary ? `${primary.short_name} ${primary.score > 0 ? '+' : ''}${primary.score.toFixed(1)}` : '暂无公司评分'} · 波及 {item.impact_count} 家
                  </span>
                </span>
                <span className="rounded-md px-2 py-1 text-xs font-semibold tabular-nums" style={{ color, background: `${color}12` }}>
                  {getToneLabel(tone)}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function FilterPanel({
  sourceCode,
  setSourceCode,
  typeKey,
  setTypeKey,
  threshold,
  setThreshold,
  total,
  visible,
  hidden,
}: {
  sourceCode: string
  setSourceCode: (value: string) => void
  typeKey: string
  setTypeKey: (value: string) => void
  threshold: number
  setThreshold: (value: number) => void
  total: number
  visible: number
  hidden: number
}) {
  return (
    <section className="mb-5 rounded-lg border border-[#e5e7eb] bg-white p-4">
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <Filter size={16} color="#111827" />
          <h2 className="text-sm font-semibold text-[#111827]">筛选</h2>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center sm:w-[320px]">
          <div className="rounded-md bg-[#f9fafb] px-2 py-1.5">
            <p className="text-sm font-semibold tabular-nums text-[#111827]">{visible}</p>
            <p className="text-[11px] text-[#9ca3af]">显示</p>
          </div>
          <div className="rounded-md bg-[#f9fafb] px-2 py-1.5">
            <p className="text-sm font-semibold tabular-nums text-[#111827]">{hidden}</p>
            <p className="text-[11px] text-[#9ca3af]">隐藏</p>
          </div>
          <div className="rounded-md bg-[#f9fafb] px-2 py-1.5">
            <p className="text-sm font-semibold tabular-nums text-[#111827]">{total}</p>
            <p className="text-[11px] text-[#9ca3af]">总量</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[220px_minmax(0,1fr)_360px]">
        <div>
          <label className="mb-1 block text-xs font-[510] text-[#6b7280]">信源</label>
          <select
            className="h-9 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 text-sm text-[#111827] outline-none"
            value={sourceCode}
            onChange={e => setSourceCode(e.target.value)}
          >
            <option value="">全部信源</option>
            {SOURCE_OPTIONS.map(opt => (
              <option key={opt.code} value={opt.code}>{opt.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-[510] text-[#6b7280]">类型</label>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
            {NEWS_TYPES.map(t => (
              <button
                key={t.key}
                type="button"
                className="h-9 min-w-0 truncate rounded-md border px-2 text-xs font-[510] transition-colors"
                style={{
                  background: typeKey === t.key ? '#111827' : '#fff',
                  borderColor: typeKey === t.key ? '#111827' : '#e5e7eb',
                  color: typeKey === t.key ? '#fff' : '#4b5563',
                }}
                onClick={() => setTypeKey(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between gap-3">
            <label className="text-xs font-[510] text-[#6b7280]">冲击阈值</label>
            <div className="flex items-center gap-1">
              <span className="text-xs text-[#9ca3af]">≥</span>
              <input
                type="number"
                min={0}
                max={1}
                step={0.01}
                value={threshold.toFixed(2)}
                onChange={e => setThreshold(clampThreshold(Number(e.target.value)))}
                className="h-7 w-16 rounded-md border border-[#e5e7eb] bg-white px-2 text-right text-xs font-semibold tabular-nums text-[#111827] outline-none"
              />
            </div>
          </div>
          <div className="mb-2 grid grid-cols-5 gap-1.5">
            {THRESHOLD_PRESETS.map(value => (
              <button
                key={value}
                type="button"
                className="h-7 rounded-md border text-[11px] font-[510] tabular-nums transition-colors"
                style={{
                  background: Math.abs(threshold - value) < 0.001 ? '#111827' : '#fff',
                  borderColor: Math.abs(threshold - value) < 0.001 ? '#111827' : '#e5e7eb',
                  color: Math.abs(threshold - value) < 0.001 ? '#fff' : '#6b7280',
                }}
                onClick={() => setThreshold(value)}
              >
                {value.toFixed(2)}
              </button>
            ))}
          </div>
          <input
            className="w-full accent-[#111827]"
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={threshold}
            onChange={e => setThreshold(clampThreshold(Number(e.target.value)))}
          />
        </div>
      </div>

      {hidden > 0 && (
        <button
          type="button"
          className="mt-3 h-8 rounded-md border border-[#e5e7eb] px-3 text-xs font-[510] text-[#4b5563] transition-colors hover:bg-[#f9fafb]"
          onClick={() => setThreshold(0)}
        >
          显示隐藏的 {hidden} 条
        </button>
      )}
    </section>
  )
}

function NewsRow({
  item,
  selected,
  onSelect,
}: {
  item: NewsItem
  selected: boolean
  onSelect: () => void
}) {
  const tone = getTone(item)
  const color = getToneColor(tone)
  const primary = getPrimaryImpact(item)
  const { timeLabel } = formatTime(item.published_at)

  return (
    <article
      className="grid w-full min-w-0 grid-cols-[52px_minmax(0,1fr)] gap-2 rounded-lg border bg-white p-0 text-left transition-colors hover:border-[#d1d5db] sm:grid-cols-[68px_minmax(0,1fr)] md:grid-cols-[72px_minmax(0,1fr)_164px]"
      style={{ borderColor: selected ? color : '#e5e7eb', boxShadow: selected ? `inset 3px 0 0 ${color}` : 'none' }}
    >
      <div className="flex flex-col items-end gap-2 border-r border-[#f0f0f0] px-2 py-3 sm:px-3 sm:py-4">
        <span className="font-mono text-xs font-semibold tabular-nums text-[#111827] sm:text-sm">{timeLabel}</span>
        <span className="h-2 w-2 rounded-full" style={{ background: color }} />
      </div>

      <div className="min-w-0 px-1 py-3 pr-3 sm:py-4">
        <div className="mb-2 flex min-w-0 flex-wrap items-center gap-2">
          <SourceMark code={item.source.code} />
          {item.news_type && (
            <span className="rounded-md bg-[#f3f4f6] px-1.5 py-0.5 text-[11px] font-[510] text-[#6b7280]">
              {NEWS_TYPE_LABELS[item.news_type] || item.news_type}
            </span>
          )}
          {item.url && item.url.startsWith('http') && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-[#e5e7eb] px-1.5 py-0.5 text-[11px] font-[510] text-[#6b7280] no-underline transition-colors hover:bg-[#f9fafb]"
            >
              原文
              <ExternalLink size={11} />
            </a>
          )}
        </div>
        <h3 className="break-words text-[15px] font-semibold leading-[1.45] text-[#111827]">
          {item.url && item.url.startsWith('http') ? (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#111827] no-underline transition-colors hover:text-[#2563eb]"
            >
              {truncateText(item.title, 96)}
            </a>
          ) : truncateText(item.title, 96)}
        </h3>
        {item.market_insight && (
          <p className="mt-1.5 line-clamp-2 break-words text-sm leading-6 text-[#4b5563]">
            {item.market_insight}
          </p>
        )}
        {primary && (
          <div className="mt-2 flex min-w-0 flex-wrap items-center gap-1.5">
            {item.top_companies.slice(0, 4).map(company => (
              <Link
                key={company.code}
                to={`/company/${company.code}`}
                className="inline-flex max-w-full items-center gap-1 rounded-md border px-2 py-0.5 text-xs no-underline transition-colors hover:bg-[#f9fafb]"
                style={{
                  color: company.score > 0 ? '#dc2626' : company.score < 0 ? '#059669' : '#6b7280',
                  borderColor: company.score > 0 ? 'rgba(220,38,38,0.18)' : company.score < 0 ? 'rgba(5,150,105,0.18)' : '#e5e7eb',
                  background: company.score > 0 ? 'rgba(220,38,38,0.04)' : company.score < 0 ? 'rgba(5,150,105,0.04)' : '#fff',
                }}
              >
                <span className="truncate">{company.short_name}</span>
                <span className="shrink-0 font-semibold tabular-nums">{company.score > 0 ? '+' : ''}{company.score.toFixed(1)}</span>
              </Link>
            ))}
            {item.impact_count > 4 && (
              <span className="text-xs text-[#9ca3af]">+{item.impact_count - 4}</span>
            )}
          </div>
        )}
        {primary && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md bg-[#f9fafb] px-2.5 py-2 md:hidden">
            <span className="min-w-0 truncate text-xs font-[510] text-[#6b7280]">波及 {item.impact_count} 家</span>
            <span className="shrink-0 text-xs font-semibold tabular-nums" style={{ color }}>
              {getToneLabel(tone)} {primary.score > 0 ? '+' : ''}{primary.score.toFixed(1)}
            </span>
            <button
              type="button"
              className="h-7 rounded-md border border-[#e5e7eb] bg-white px-2 text-xs font-[510] text-[#4b5563]"
              onClick={onSelect}
            >
              分析
            </button>
          </div>
        )}
      </div>

      <div className="hidden border-l border-[#f0f0f0] px-3 py-4 md:block">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-[510]" style={{ color }}>{getToneLabel(tone)}</span>
          <ImpactPill item={item} />
        </div>
        <div className="space-y-1.5">
          {item.top_companies.slice(0, 2).map(company => (
            <div key={company.code} className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate text-[#4b5563]">{company.short_name}</span>
              <span className="font-semibold tabular-nums" style={{ color: company.score > 0 ? '#dc2626' : '#059669' }}>
                {company.score > 0 ? '+' : ''}{company.score.toFixed(1)}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-2 text-xs text-[#9ca3af]">波及 {item.impact_count} 家</div>
        <button
          type="button"
          className="mt-3 h-8 w-full rounded-md border border-[#e5e7eb] text-xs font-[510] text-[#4b5563] transition-colors hover:bg-[#f9fafb]"
          onClick={onSelect}
        >
          {selected ? '正在分析' : '查看分析'}
        </button>
      </div>
    </article>
  )
}

function ImpactInspector({
  item,
  onOpenMap,
}: {
  item: NewsItem | undefined
  onOpenMap: (item: NewsItem) => void
}) {
  if (!item) {
    return (
      <aside className="min-w-0 xl:sticky xl:top-5 xl:self-start">
        <Card className="border-[#e5e7eb] bg-white p-5">
          <p className="text-sm text-[#9ca3af]">暂无可分析新闻</p>
        </Card>
      </aside>
    )
  }

  const tone = getTone(item)
  const color = getToneColor(tone)
  const primary = getPrimaryImpact(item)
  const { fullLabel } = formatTime(item.published_at)

  return (
    <aside className="min-w-0 xl:sticky xl:top-5 xl:self-start">
      <Card className="overflow-hidden border-[#e5e7eb] bg-white p-0">
        <div className="border-b border-[#f0f0f0] p-5">
          <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-2">
            <SourceMark code={item.source.code} />
            <span className="inline-flex shrink-0 items-center gap-1 text-xs text-[#9ca3af]">
              <Clock3 size={13} />
              {fullLabel}
            </span>
          </div>
          <h2 className="break-words text-base font-semibold leading-[1.55] text-[#111827]">{item.title}</h2>
          <div className="mt-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md" style={{ background: `${color}12`, color }}>
              {tone === 'positive' ? <TrendingUp size={20} /> : tone === 'negative' ? <TrendingDown size={20} /> : <Radio size={20} />}
            </div>
            <div>
              <p className="text-xs text-[#9ca3af]">最大冲击</p>
              <p className="text-lg font-semibold tabular-nums" style={{ color }}>
                {primary ? `${primary.score > 0 ? '+' : ''}${primary.score.toFixed(2)}` : '0.00'}
                <span className="ml-2 text-xs font-[510]">{getToneLabel(tone)}</span>
              </p>
            </div>
          </div>
        </div>

        {item.market_insight && (
          <div className="border-b border-[#f0f0f0] p-5">
            <p className="mb-2 text-xs font-semibold text-[#6b7280]">市场解读</p>
            <p className="break-words text-sm leading-6 text-[#374151]">{item.market_insight}</p>
          </div>
        )}

        <div className="border-b border-[#f0f0f0] p-5">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-semibold text-[#6b7280]">影响公司</p>
            <span className="text-xs text-[#9ca3af]">{item.impact_count} 家</span>
          </div>
          <div className="space-y-2">
            {item.top_companies.slice(0, 6).map(company => {
              const companyColor = company.score > 0 ? '#dc2626' : '#059669'
              return (
                <Link
                  key={company.code}
                  to={`/company/${company.code}`}
                  className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 rounded-md border border-[#f0f0f0] px-3 py-2 no-underline transition-colors hover:border-[#d1d5db]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-[510] text-[#111827]">{company.short_name}</p>
                    <p className="truncate text-xs text-[#9ca3af]">{company.industry}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold tabular-nums" style={{ color: companyColor }}>
                      {company.score > 0 ? '+' : ''}{company.score.toFixed(1)}
                    </p>
                    <p className="text-[11px] text-[#9ca3af]">{company.is_direct ? '直接' : '间接'}</p>
                  </div>
                </Link>
              )
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 p-5">
          {item.top_companies.length > 0 && (
            <button
              type="button"
              className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-md bg-[#111827] px-3 text-sm font-[510] text-white transition-colors hover:bg-[#1f2937]"
              onClick={() => onOpenMap(item)}
            >
              <Network size={16} />
              冲击地图
            </button>
          )}
          {item.url && item.url.startsWith('http') && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center justify-center rounded-md border border-[#e5e7eb] px-3 text-sm font-[510] text-[#4b5563] no-underline transition-colors hover:bg-[#f9fafb]"
            >
              <ExternalLink size={16} />
            </a>
          )}
        </div>
      </Card>
    </aside>
  )
}

export default function NewsView() {
  const [items, setItems] = useState<NewsItem[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [sourceCode, setSourceCodeState] = useState('')
  const [typeKey, setTypeKeyState] = useState('')
  const [threshold, setThreshold] = useState(0.05)
  const [offset, setOffset] = useState(0)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [blastItem, setBlastItem] = useState<NewsItem | null>(null)

  const fetchNews = useCallback(async (src: string, type: string, off: number, append: boolean) => {
    if (!append) setLoading(true)
    else setLoadingMore(true)
    setError('')
    try {
      const res = await api.getTimeline({
        source: src || undefined,
        news_type: type || undefined,
        limit: PAGE_SIZE,
        offset: off,
      })
      setItems(prev => append ? [...prev, ...res.items] : res.items)
      setTotal(res.total)
    } catch (e) {
      console.error(e)
      setError('新闻数据加载失败，请稍后重试')
      if (!append) {
        setItems([])
        setTotal(0)
      }
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }, [])

  useEffect(() => {
    setOffset(0)
    fetchNews(sourceCode, typeKey, 0, false)
  }, [sourceCode, typeKey, fetchNews])

  const setSourceCode = (value: string) => {
    setSourceCodeState(value)
    setSelectedId(null)
  }

  const setTypeKey = (value: string) => {
    setTypeKeyState(value)
    setSelectedId(null)
  }

  const filteredItems = useMemo(
    () => items.filter(item => getMaxScore(item) >= threshold),
    [items, threshold]
  )
  const hiddenCount = items.length - filteredItems.length
  const grouped = useMemo(() => groupByDay(filteredItems), [filteredItems])
  const selectedItem = filteredItems.find(item => item.id === selectedId) || filteredItems[0]

  useEffect(() => {
    if (!filteredItems.length) {
      setSelectedId(null)
      return
    }
    if (!selectedId || !filteredItems.some(item => item.id === selectedId)) {
      setSelectedId(filteredItems[0].id)
    }
  }, [filteredItems, selectedId])

  const handleLoadMore = () => {
    const newOffset = offset + PAGE_SIZE
    setOffset(newOffset)
    fetchNews(sourceCode, typeKey, newOffset, true)
  }

  const handleScrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-[#6b7280]">
        <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-[#e5e7eb] border-t-[#111827]" />
        加载中...
      </div>
    )
  }

  if (error && items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-sm text-[#9ca3af]">
        <p className="mb-3">{error}</p>
        <button
          className="rounded-md bg-[#111827] px-4 py-2 text-white"
          onClick={() => fetchNews(sourceCode, typeKey, 0, false)}
        >
          重试
        </button>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-[1480px] overflow-x-hidden px-3 py-4 sm:px-4 md:px-6 md:py-5 xl:px-8">
      <div className="mb-4 flex min-w-0 flex-col gap-3 border-b border-[#e5e7eb] pb-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-2 text-xs font-[510] text-[#6b7280]">
            <Radio size={14} />
            实时新闻
          </div>
          <h1 className="text-2xl font-semibold tracking-normal text-[#111827]">新闻影响流</h1>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-[#6b7280]">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#e5e7eb] px-2 py-1">
            <SlidersHorizontal size={13} />
            阈值 {threshold.toFixed(2)}
          </span>
          <span className="shrink-0 rounded-md border border-[#e5e7eb] px-2 py-1">显示 {filteredItems.length}</span>
          <span className="shrink-0 rounded-md border border-[#e5e7eb] px-2 py-1">总计 {total}</span>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-[#fed7aa] bg-[#fff7ed] px-3 py-2 text-sm text-[#c2410c]">
          {error}
        </div>
      )}

      <FilterPanel
        sourceCode={sourceCode}
        setSourceCode={setSourceCode}
        typeKey={typeKey}
        setTypeKey={setTypeKey}
        threshold={threshold}
        setThreshold={setThreshold}
        total={total}
        visible={filteredItems.length}
        hidden={hiddenCount}
      />

      <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <main className="min-w-0">
          <ImpactOverview items={filteredItems} selectedId={selectedItem?.id ?? null} onSelect={setSelectedId} />

          {filteredItems.length === 0 ? (
            <Card className="flex min-h-[260px] flex-col items-center justify-center border-[#e5e7eb] bg-white text-sm text-[#9ca3af]">
              <Activity size={30} color="#d1d5db" className="mb-3" />
              <p>
                {threshold > 0
                  ? `暂无冲击力 ≥ ${threshold.toFixed(2)} 的新闻`
                  : sourceCode
                    ? `「${getSourceName(sourceCode)}」暂无评分新闻`
                    : '暂无评分新闻'}
              </p>
            </Card>
          ) : (
            <div className="space-y-6">
              {Object.entries(grouped).map(([dateKey, dayItems]) => {
                const { dayLabel } = formatTime(dayItems[0]?.published_at)
                return (
                  <section key={dateKey}>
                    <div className="mb-3 flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#111827]">{dayLabel}</span>
                      <span className="text-xs text-[#9ca3af]">{dayItems.length} 条</span>
                      <span className="h-px flex-1 bg-[#e5e7eb]" />
                    </div>
                    <div className="space-y-2">
                      {dayItems.map((item, idx) => (
                        <div key={item.id} className={`animate-fade-in delay-${Math.min(idx % 10 + 1, 10)}`}>
                          <NewsRow
                            item={item}
                            selected={selectedItem?.id === item.id}
                            onSelect={() => setSelectedId(item.id)}
                          />
                        </div>
                      ))}
                    </div>
                  </section>
                )
              })}
            </div>
          )}

          {items.length > 0 && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 pb-8">
              {items.length < total && (
                <button
                  className="inline-flex h-9 items-center justify-center rounded-md border border-[#e5e7eb] bg-white px-4 text-sm font-[510] text-[#4b5563] transition-colors hover:bg-[#f9fafb]"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                >
                  {loadingMore ? '加载中...' : `加载更多 ${items.length}/${total}`}
                </button>
              )}
              {items.length >= total && items.length > 0 && (
                <span className="text-xs text-[#9ca3af]">已全部加载，共 {total} 条</span>
              )}
              {offset >= PAGE_SIZE && (
                <button
                  className="inline-flex h-9 items-center gap-2 rounded-md border border-[#e5e7eb] bg-white px-3 text-xs font-[510] text-[#6b7280] transition-colors hover:bg-[#f9fafb]"
                  onClick={handleScrollToTop}
                >
                  <ArrowUp size={14} />
                  回到顶部
                </button>
              )}
            </div>
          )}
        </main>

        <div className="hidden xl:block">
          <ImpactInspector item={selectedItem} onOpenMap={setBlastItem} />
        </div>
      </div>

      <BlastChainModal
        open={blastItem !== null}
        onClose={() => setBlastItem(null)}
        title={blastItem?.title || ''}
        companies={blastItem?.top_companies || []}
      />
    </div>
  )
}
