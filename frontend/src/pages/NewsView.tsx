import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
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
  cls_telegraph: '#e67e22',
  wallstreetcn: '#3498db',
  wallstreetcn_live: '#3498db',
  wallstreetcn_article: '#2ecc71',
  eastmoney_global: '#e74c3c',
  cninfo: '#9b59b6',
  sse_announcement: '#1abc9c',
  szse_announcement: '#f39c12',
  news_cctv: '#e91e63',
}

function getItemMaxScore(item: NewsItem): number {
  if (!item.top_companies || item.top_companies.length === 0) return 0
  return Math.max(...item.top_companies.map(c => Math.abs(c.score)))
}

const WALLSTREETCN_CODES = ['wallstreetcn_live', 'wallstreetcn_article']

function getSourceName(code: string): string {
  if (WALLSTREETCN_CODES.includes(code)) return '华尔街见闻'
  return SOURCE_OPTIONS.find(o => o.code === code)?.name || code
}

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

function formatTime(ts: string): { dateLabel: string; timeLabel: string; dayLabel: string } {
  const d = new Date(ts)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const yesterday = new Date(today.getTime() - 86400000)
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const mmdd = `${d.getMonth() + 1}月${d.getDate()}日`
  let dayLabel: string
  if (target.getTime() === today.getTime()) {
    dayLabel = '今天'
  } else if (target.getTime() === yesterday.getTime()) {
    dayLabel = '昨天'
  } else {
    dayLabel = mmdd
  }
  const pad2 = (n: number) => n.toString().padStart(2, '0')
  const timeLabel = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
  return { dateLabel: mmdd, timeLabel, dayLabel }
}

export default function NewsView() {
  const [items, setItems] = useState<NewsItem[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [sourceCode, setSourceCode] = useState('')
  const [typeKey, setTypeKey] = useState('')
  const [threshold, setThreshold] = useState(0.05)
  const [offset, setOffset] = useState(0)
  const [blastItem, setBlastItem] = useState<NewsItem | null>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const handleRef = useRef<HTMLDivElement>(null)
  const fillRef = useRef<HTMLDivElement>(null)
  const topRef = useRef<HTMLDivElement>(null)

  const fetchNews = useCallback(async (src: string, type: string, off: number, append: boolean) => {
    if (!append) setLoading(true)
    else setLoadingMore(true)
    try {
      const res = await api.getTimeline({
        source: src && src !== 'wallstreetcn' ? src : undefined,
        news_type: type || undefined,
        limit: PAGE_SIZE,
        offset: off,
      })
      if (append) {
        setItems(prev => [...prev, ...res.items])
      } else {
        setItems(res.items)
      }
      setTotal(res.total)
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }, [])

  // Initial load
  useEffect(() => {
    setOffset(0)
    fetchNews(sourceCode, typeKey, 0, false)
  }, [sourceCode, typeKey, fetchNews])

  const handleLoadMore = () => {
    const newOffset = offset + PAGE_SIZE
    setOffset(newOffset)
    fetchNews(sourceCode, typeKey, newOffset, true)
    if (typeof pendo !== 'undefined') {
      pendo.track('news_load_more', {
        currentOffset: newOffset,
        totalItems: total,
        loadedItems: items.length,
        sourceFilter: sourceCode || 'all',
        typeFilter: typeKey || 'all',
      })
    }
  }

  const handleScrollToTop = () => {
    topRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault()
    const track = trackRef.current
    const handle = handleRef.current
    const fill = fillRef.current
    if (!track || !handle || !fill) return
    track.setPointerCapture(e.pointerId)
    moveSlider(e.clientX, track, handle, fill)
    const onMove = (ev: PointerEvent) => moveSlider(ev.clientX, track, handle, fill)
    const onUp = () => {
      track.removeEventListener('pointermove', onMove)
      track.removeEventListener('pointerup', onUp)
      track.removeEventListener('pointercancel', onUp)
      if (typeof pendo !== 'undefined') {
        const currentThreshold = Math.round(parseFloat(fill.style.transform?.match(/scaleX\(([^)]+)\)/)?.[1] || '0') * 100) / 100
        pendo.track('score_threshold_applied', {
          threshold: currentThreshold,
        })
      }
    }
    track.addEventListener('pointermove', onMove)
    track.addEventListener('pointerup', onUp)
    track.addEventListener('pointercancel', onUp)
  }

  function moveSlider(clientX: number, track: HTMLDivElement, handle: HTMLDivElement, fill: HTMLDivElement) {
    const rect = track.getBoundingClientRect()
    const x = Math.max(0, Math.min(clientX - rect.left, rect.width))
    const ratio = Math.round((x / rect.width) * 100) / 100
    handle.style.transform = `translateX(${x}px)`
    fill.style.transform = `scaleX(${ratio})`
    fill.style.transformOrigin = 'left center'
    setThreshold(ratio)
  }

  // Client-side score threshold filter
  const sourceFiltered = !sourceCode
    ? items
    : sourceCode === 'wallstreetcn'
      ? items.filter(item => item.source.code === 'wallstreetcn_live' || item.source.code === 'wallstreetcn_article')
      : items.filter(item => item.source.code === sourceCode)
  const filteredItems = sourceFiltered.filter(item => getItemMaxScore(item) >= threshold)
  const hiddenCount = sourceFiltered.length - filteredItems.length

  // Group by day
  const grouped = filteredItems.reduce<Record<string, NewsItem[]>>((acc, item) => {
    const key = item.published_at
      ? new Date(item.published_at).toDateString()
      : 'unknown'
    if (!acc[key]) acc[key] = []
    acc[key].push(item)
    return acc
  }, {})

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm" style={{ color: '#999' }}>
        <span className="inline-block w-4 h-4 mr-2 rounded-full border-2 animate-spin" 
          style={{ borderColor: '#e5e7eb', borderTopColor: '#111' }} />
        加载中...
      </div>
    )
  }

  return (
    <div ref={topRef} style={{ margin: '0 auto', padding: '24px 28px', maxWidth: 'none' }}>
      {/* === Filters row === */}
      <div className="flex flex-wrap items-center gap-3 pb-3 mb-2">
        {/* Source filter */}
        <select
          className="text-sm px-3 py-1.5 rounded-full outline-none cursor-pointer border-none"
          style={{ background: '#f0f0f0', color: '#666' }}
          value={sourceCode}
          onChange={e => {
            const newSource = e.target.value
            setSourceCode(newSource)
            setOffset(0)
            if (typeof pendo !== 'undefined') {
              pendo.track('news_feed_filtered', {
                filterType: 'source',
                sourceCode: newSource || 'all',
                newsType: typeKey || 'all',
              })
            }
          }}
        >
          <option value="">全部信源</option>
          {SOURCE_OPTIONS.map(opt => (
            <option key={opt.code} value={opt.code}>{opt.name}</option>
          ))}
        </select>

        {/* News type filter */}
        <div className="flex gap-2 flex-wrap ml-16">
          {NEWS_TYPES.map(t => (
            <button
              key={t.key}
              className="text-sm px-3 py-1 rounded-full border-none outline-none cursor-pointer transition-all"
              style={{
                background: typeKey === t.key ? '#111' : '#f0f0f0',
                color: typeKey === t.key ? '#fff' : '#888',
              }}
              onClick={() => {
                setTypeKey(t.key)
                setOffset(0)
                if (typeof pendo !== 'undefined') {
                  pendo.track('news_feed_filtered', {
                    filterType: 'news_type',
                    sourceCode: sourceCode || 'all',
                    newsType: t.key || 'all',
                  })
                }
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Score threshold slider */}
        <div className="flex items-center gap-2 ml-18">
          <div
            ref={trackRef}
            className="relative w-36 h-5 cursor-pointer select-none"
            style={{ touchAction: 'none' }}
            onPointerDown={handlePointerDown}
          >
            <div className="absolute top-1/2 left-0 right-0 h-[2px] -translate-y-1/2 rounded-full" style={{ background: '#e0e0e0' }} />
            <div ref={fillRef} className="absolute top-1/2 left-0 h-[2px] -translate-y-1/2 rounded-full" style={{ background: '#111', width: '100%', transformOrigin: 'left center', transform: threshold > 0 ? `scaleX(${threshold})` : 'scaleX(0)' }} />
            <div
              ref={handleRef}
              className="absolute top-1/2 left-0 -translate-y-1/2 w-4 h-4 rounded-full pointer-events-none z-10"
              style={{ background: '#111', boxShadow: '0 1px 4px rgba(0,0,0,0.2)', transform: `translateX(${threshold * 144}px)` }}
            />
          </div>
          <span className="text-xs tabular-nums" style={{ color: '#888', minWidth: '2.2em' }}>
            ≥{threshold.toFixed(2)}
          </span>
          {hiddenCount > 0 && (
            <span className="text-xs" style={{ color: '#bbb' }}>
              隐藏 {hiddenCount} 条
            </span>
          )}
        </div>
      </div>

      {/* === Timeline === */}
      {Object.entries(grouped).map(([dateKey, dayItems]) => {
        if (dayItems.length === 0) return null
        const firstItem = dayItems[0]
        const { dayLabel } = firstItem.published_at
          ? formatTime(firstItem.published_at)
          : { dayLabel: dateKey }

        return (
          <div key={dateKey} className="mb-8">
            <div className="flex items-center mb-5">
              <span className="text-base font-bold tracking-tight" style={{ color: '#444', letterSpacing: '-0.01em' }}>{dayLabel}</span>
              <span className="text-xs ml-2" style={{ color: '#bbb' }}>{dayItems.length} 条</span>
            </div>

            <div className="space-y-3">
              {dayItems.map((item, idx) => {
                const hasPositive = item.top_companies.some(c => c.score > 0)
                const hasNegative = item.top_companies.some(c => c.score < 0)
                const impactColor = hasPositive ? '#dc2626' : hasNegative ? '#059669' : '#d1d5db'
                const sourceDot = SOURCE_COLORS[item.source.code] || '#999'
                const { timeLabel } = item.published_at ? formatTime(item.published_at) : { timeLabel: '' }
                const delayClass = `delay-${Math.min(idx % 10 + 1, 10)}`

                return (
                  <div key={item.id} className={`flex gap-4 animate-fade-in ${delayClass}`}>
                    <div className="w-14 shrink-0 pt-3 text-right relative">
                      <span className="text-sm font-semibold tabular-nums leading-none" style={{ color: '#888', fontFamily: 'SF Mono, ui-monospace, monospace' }}>{timeLabel}</span>
                    </div>

                    <div className="relative shrink-0 flex flex-col items-center" style={{ width: '12px' }}>
                      <div className="absolute top-0 bottom-0" style={{ width: '1px', background: '#e8e8e8' }} />
                      <div className="w-2 h-2 rounded-full z-10 mt-3.5" style={{ background: impactColor, opacity: impactColor === '#d1d5db' ? 0.3 : 0.7 }} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <Card style={{ padding: '14px 18px' }}>
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ background: sourceDot }} />
                          <span className="text-sm" style={{ color: sourceDot, fontWeight: 500 }}>
                            {getSourceName(item.source.code)}
                          </span>
                          {item.impact_count > 0 && (
                            <span className="text-sm px-1.5 py-0.5 rounded" style={{ background: '#f0f0f0', color: '#888' }}>
                              波及 {item.impact_count} 家
                            </span>
                          )}
                          {item.top_companies.length > 0 && (
                            <button
                              className="text-sm px-1.5 py-0.5 rounded border-none outline-none cursor-pointer transition-all"
                              style={{ background: '#e8f4f8', color: '#5e6ad2' }}
                              onClick={() => {
                                setBlastItem(item)
                                if (typeof pendo !== 'undefined') {
                                  pendo.track('blast_chain_viewed', {
                                    newsId: String(item.id),
                                    newsTitle: item.title?.substring(0, 100),
                                    newsType: item.news_type || 'unknown',
                                    sourceCode: item.source?.code || 'unknown',
                                    impactedCompanyCount: item.top_companies?.length || 0,
                                  })
                                }
                              }}
                              title="查看波及链"
                            >
                              🌊 波及链
                            </button>
                          )}
                          <span className="flex-1" />
                          {item.url && item.url.startsWith('http') && (
                            <a href={item.url} target="_blank" rel="noopener noreferrer" className="no-underline" title="查看原文">
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#bbb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                                <polyline points="15 3 21 3 21 9" />
                                <line x1="10" y1="14" x2="21" y2="3" />
                              </svg>
                            </a>
                          )}
                        </div>

                        <p className="text-base leading-relaxed font-medium" style={{ color: '#1f2937', lineHeight: 1.5 }}>
                          {item.url && item.url.startsWith('http') ? (
                            <a href={item.url} target="_blank" rel="noopener noreferrer"
                              className="no-underline hover:opacity-60 transition-opacity" style={{ color: '#1f2937' }}>
                              {item.title}
                            </a>
                          ) : item.title}
                        </p>

                        {item.summary && (
                          <p className="text-sm mt-1.5 leading-relaxed" style={{ color: '#666', lineHeight: 1.6 }}>
                            {item.summary.length > 200 ? item.summary.slice(0, 200) + '...' : item.summary}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          {item.news_type && (
                            <span className="text-sm px-2 py-0.5 rounded-full" style={{ background: '#f0f0f0', color: '#888' }}>
                              {NEWS_TYPE_LABELS[item.news_type] || item.news_type}
                            </span>
                          )}
                          {item.top_companies.length > 0 && (
                            <span className="text-sm" style={{ color: '#bbb' }}>
                              推荐理由：{item.top_companies[0].reason.length > 60
                                ? item.top_companies[0].reason.slice(0, 60) + '...'
                                : item.top_companies[0].reason}
                            </span>
                          )}
                        </div>

                        {item.market_insight && (
                          <div className="mt-2.5 flex items-start gap-1.5">
                            <span className="text-[10px] px-1.5 py-0.5 rounded shrink-0" style={{ background: '#e8f4f8', color: '#5e6ad2', fontWeight: 600 }}>市场</span>
                            <span className="text-sm leading-relaxed" style={{ color: '#666', lineHeight: 1.6 }}>{item.market_insight}</span>
                          </div>
                        )}

                        {item.top_companies.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {item.top_companies.slice(0, 6).map((c, i) => (
                              <Link key={i} to={`/company/${c.code}`} className="no-underline">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-sm border transition-all hover:opacity-70"
                                  style={{
                                    background: c.score > 0 ? 'rgba(220,38,38,0.06)' : 'rgba(5,150,105,0.06)',
                                    borderColor: c.score > 0 ? 'rgba(220,38,38,0.15)' : 'rgba(5,150,105,0.15)',
                                    color: c.score > 0 ? '#dc2626' : '#059669',
                                  }}>
                                  <span>{c.short_name}</span>
                                  <span style={{ fontWeight: 600 }}>{c.score > 0 ? '+' : ''}{c.score.toFixed(1)}</span>
                                </span>
                              </Link>
                            ))}
                            {item.impact_count > 6 && (
                              <span className="text-sm py-0.5" style={{ color: '#bbb' }}>+{item.impact_count - 6}</span>
                            )}
                          </div>
                        )}
                      </Card>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}

      {filteredItems.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-sm animate-fade-in">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#ddd" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mb-3">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 8v4" /><path d="M12 16h.01" />
          </svg>
          <p style={{ color: '#bbb' }}>
            {threshold > 0
              ? `暂无冲击力 ≥ ${threshold.toFixed(2)} 的新闻`
              : sourceCode
                ? `「${getSourceName(sourceCode)}」暂无评分新闻`
                : '暂无评分新闻'}
          </p>
        </div>
      )}

      {/* Load more & summary */}
      {items.length > 0 && (
        <div className="flex items-center justify-center gap-4 mt-6 pb-8">
          {items.length < total && (
            <button
              className="text-sm px-5 py-2 rounded-full border-none outline-none cursor-pointer transition-all hover:opacity-70"
              style={{ background: '#f0f0f0', color: '#666' }}
              onClick={handleLoadMore}
              disabled={loadingMore}
            >
              {loadingMore ? '加载中...' : `加载更多（${items.length}/${total}）`}
            </button>
          )}
          {items.length >= total && items.length > 0 && (
            <span className="text-xs" style={{ color: '#bbb' }}>已全部加载（共 {total} 条）</span>
          )}
          {hiddenCount > 0 && (
            <button
              className="text-xs px-3 py-1 rounded-full border-none outline-none cursor-pointer transition-all hover:opacity-70"
              style={{ background: '#f5f5f5', color: '#bbb' }}
              onClick={() => setThreshold(0)}
            >
              显示隐藏的 {hiddenCount} 条
            </button>
          )}
          {offset >= PAGE_SIZE && (
            <button
              className="text-xs px-3 py-1 rounded-full border-none outline-none cursor-pointer transition-all hover:opacity-70"
              style={{ background: '#f5f5f5', color: '#bbb' }}
              onClick={handleScrollToTop}
            >
              回到顶部
            </button>
          )}
        </div>
      )}
      <BlastChainModal
        open={blastItem !== null}
        onClose={() => setBlastItem(null)}
        title={blastItem?.title || ''}
        companies={blastItem?.top_companies || []}
      />
    </div>
  )
}
