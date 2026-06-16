import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowUp,
  ExternalLink,
  Filter,
  Network,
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

const BRAND = '#0f766e'
const BRAND_SOFT = '#ccfbf1'
const BRAND_BORDER = '#99f6e4'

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

function getPrimaryScore(item: NewsItem): number {
  return getPrimaryImpact(item)?.score ?? 0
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

function cleanNewsText(text?: string | null) {
  return (text || '')
    .replace(/【[^】]+】/g, '')
    .replace(/^(财联社|央视新闻|新华社|上证报|证券时报)?\s*\d{1,2}月\d{1,2}日电[，,]?\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function compactSentences(text?: string | null, maxLength = 180) {
  const cleaned = cleanNewsText(text)
  if (!cleaned) return ''
  const sentences = cleaned.match(/[^。！？!?]+[。！？!?]?/g) || [cleaned]
  const compact = sentences.slice(0, 3).join('').trim()
  return truncateText(compact, maxLength)
}

function getNewsBrief(item: NewsItem) {
  const summary = compactSentences(item.summary, 180)
  const title = cleanNewsText(item.title)
  if (!summary || summary === title || title.includes(summary)) return ''
  return summary
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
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

function CompanyLinkedText({ text, companies }: { text: string; companies: NewsItem['top_companies'] }) {
  const companyMap = new Map<string, NewsItem['top_companies'][number]>()
  companies.forEach(company => {
    if (company.short_name && company.short_name.length >= 2) {
      companyMap.set(company.short_name, company)
    }
  })
  const names = Array.from(companyMap.keys()).sort((a, b) => b.length - a.length)
  if (!names.length) return <>{text}</>

  const pattern = new RegExp(`(${names.map(escapeRegExp).join('|')})`, 'g')
  return (
    <>
      {text.split(pattern).map((part, index) => {
        const company = companyMap.get(part)
        if (!company) return <span key={`${part}-${index}`}>{part}</span>
        const companyColor = company.score > 0 ? '#dc2626' : company.score < 0 ? '#059669' : '#2563eb'
        return (
          <Link
            key={`${company.code}-${index}`}
            to={`/company/${company.code}`}
            className="rounded px-0.5 font-semibold no-underline transition-colors hover:bg-[#eff6ff] hover:text-[#1d4ed8]"
            style={{ color: companyColor }}
          >
            {part}
          </Link>
        )
      })}
    </>
  )
}

function CompanyImpactLinks({ item }: { item: NewsItem }) {
  const notable = item.top_companies.filter(company => Math.abs(company.score) >= 0.05)
  const companies = (notable.length ? notable : item.top_companies).slice(0, 4)
  if (!companies.length) return null

  const hasPositive = companies.some(company => company.score > 0.05)
  const hasNegative = companies.some(company => company.score < -0.05)
  const label = hasPositive && !hasNegative
    ? '利好公司'
    : hasNegative && !hasPositive
      ? '利空公司'
      : notable.length
        ? '重点公司'
        : '相关公司'

  return (
    <div className="mt-2 flex min-w-0 flex-wrap items-center gap-1.5">
      <span className="mr-0.5 text-xs font-[510] text-[#6b7280]">{label}</span>
      {companies.map(company => (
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
      {item.impact_count > companies.length && (
        <span className="text-xs text-[#9ca3af]">+{item.impact_count - companies.length}</span>
      )}
    </div>
  )
}

function CompanyImpactReasons({ companies }: { companies: NewsItem['top_companies'] }) {
  const impacts = companies
    .filter(company => Math.abs(company.score) >= 0.05 && company.reason)
    .slice(0, 3)
  if (!impacts.length) return null

  return (
    <div className="mt-2 space-y-1">
      {impacts.map(company => (
        <p key={company.code} className="break-words text-xs leading-5 text-[#4b5563]">
          <Link
            to={`/company/${company.code}`}
            className="rounded px-0.5 font-semibold no-underline transition-colors hover:bg-[#eff6ff] hover:text-[#1d4ed8]"
            style={{ color: company.score > 0 ? '#dc2626' : '#059669' }}
          >
            {company.short_name}
          </Link>
          <span className="mx-1 text-[#9ca3af]">/</span>
          <span>{company.reason}</span>
        </p>
      ))}
    </div>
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

function FilterPanel({
  sourceCode,
  setSourceCode,
  typeKey,
  setTypeKey,
  threshold,
  setThreshold,
}: {
  sourceCode: string
  setSourceCode: (value: string) => void
  typeKey: string
  setTypeKey: (value: string) => void
  threshold: number
  setThreshold: (value: number) => void
}) {
  return (
    <section className="mb-5 rounded-lg border border-[#dbeafe] bg-white p-4 shadow-sm shadow-sky-100/40">
      <div className="mb-4 flex items-center gap-2">
        <Filter size={16} color={BRAND} />
        <h2 className="text-sm font-semibold text-[#0f172a]">新闻筛选</h2>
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
                  background: typeKey === t.key ? BRAND_SOFT : '#fff',
                  borderColor: typeKey === t.key ? BRAND_BORDER : '#e5e7eb',
                  color: typeKey === t.key ? BRAND : '#4b5563',
                }}
                onClick={() => setTypeKey(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2">
            <label className="text-xs font-[510] text-[#6b7280]">影响强度</label>
          </div>
          <input
            className="w-full accent-[#0f766e]"
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={threshold}
            onChange={e => setThreshold(clampThreshold(Number(e.target.value)))}
          />
          <div className="mt-1 flex justify-between text-[10px] text-[#9ca3af]">
            <span>0</span>
            <span>0.5</span>
            <span>1</span>
          </div>
        </div>
      </div>
    </section>
  )
}

function NewsRow({
  item,
  onOpenMap,
}: {
  item: NewsItem
  onOpenMap: (item: NewsItem) => void
}) {
  const tone = getTone(item)
  const color = getToneColor(tone)
  const primary = getPrimaryImpact(item)
  const { timeLabel } = formatTime(item.published_at)
  const brief = getNewsBrief(item)
  const insight = compactSentences(item.market_insight, 240)
  const hasImpactReasons = item.top_companies.some(company => Math.abs(company.score) >= 0.05 && company.reason)
  const canOpenMap = item.top_companies.length > 0

  return (
    <article
      className="grid w-full min-w-0 grid-cols-[52px_minmax(0,1fr)] gap-2 rounded-lg border bg-white p-0 text-left transition-colors hover:border-[#d1d5db] sm:grid-cols-[68px_minmax(0,1fr)] md:grid-cols-[72px_minmax(0,1fr)_164px]"
      style={{ borderColor: '#e5e7eb' }}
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
          {canOpenMap && (
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-md border border-[#dbeafe] bg-[#f8fbff] px-1.5 py-0.5 text-[11px] font-[510] text-[#0f766e] transition-colors hover:bg-[#ecfeff]"
              onClick={() => onOpenMap(item)}
            >
              <Network size={11} />
              冲击地图
            </button>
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
        {brief && (
          <p className="mt-1.5 break-words text-sm leading-6 text-[#374151]">
            <CompanyLinkedText text={brief} companies={item.top_companies} />
          </p>
        )}
        {(insight || hasImpactReasons) && (
          <div className="mt-2 rounded-md border border-[#dbeafe] bg-[#f8fbff] px-3 py-2">
            {insight && (
              <p className="break-words text-sm leading-6 text-[#374151]">
                <CompanyLinkedText text={insight} companies={item.top_companies} />
              </p>
            )}
            <CompanyImpactReasons companies={item.top_companies} />
          </div>
        )}
        <CompanyImpactLinks item={item} />
        {primary && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md bg-[#f9fafb] px-2.5 py-2 md:hidden">
            <span className="min-w-0 truncate text-xs font-[510] text-[#6b7280]">关联 {item.impact_count} 家</span>
            <span className="shrink-0 text-xs font-semibold tabular-nums" style={{ color }}>
              {getToneLabel(tone)} {primary.score > 0 ? '+' : ''}{primary.score.toFixed(1)}
            </span>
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
              <Link
                to={`/company/${company.code}`}
                className="min-w-0 truncate rounded border border-transparent px-1 py-0.5 font-[510] text-[#374151] no-underline transition-colors hover:border-[#bfdbfe] hover:bg-[#eff6ff] hover:text-[#1d4ed8]"
              >
                {company.short_name}
              </Link>
              <span className="font-semibold tabular-nums" style={{ color: company.score > 0 ? '#dc2626' : '#059669' }}>
                {company.score > 0 ? '+' : ''}{company.score.toFixed(1)}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-2 text-xs text-[#9ca3af]">关联 {item.impact_count} 家</div>
      </div>
    </article>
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
  const [threshold, setThreshold] = useState(0.01)
  const [offset, setOffset] = useState(0)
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
  }

  const setTypeKey = (value: string) => {
    setTypeKeyState(value)
  }

  const filteredItems = useMemo(
    () => items.filter(item => Math.abs(getPrimaryScore(item)) >= threshold),
    [items, threshold]
  )
  const grouped = useMemo(() => groupByDay(filteredItems), [filteredItems])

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
    <>
    <div className="mx-auto w-full max-w-[1180px] overflow-x-hidden px-3 py-4 sm:px-4 md:px-6 md:py-5 xl:px-8">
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
      />

      <div className="min-w-0">
        <main className="min-w-0">
          {filteredItems.length === 0 ? (
            <Card className="flex min-h-[260px] flex-col items-center justify-center border-[#e5e7eb] bg-white text-sm text-[#9ca3af]">
              <Activity size={30} color="#d1d5db" className="mb-3" />
              <p>
                {threshold > 0
                  ? `暂无影响强度 ≥ ${threshold.toFixed(2)} 的新闻`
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
                            onOpenMap={setBlastItem}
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
      </div>
    </div>
    <BlastChainModal
      open={!!blastItem}
      onClose={() => setBlastItem(null)}
      title={blastItem?.title || ''}
      companies={blastItem?.top_companies || []}
    />
    </>
  )
}
