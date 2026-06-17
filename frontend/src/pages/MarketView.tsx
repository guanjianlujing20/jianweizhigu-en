import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Search } from 'lucide-react'
import { api, CompanyBrief } from '@/api'

const SEARCH_LIMIT = 50

function getBoard(code: string, market?: string): string {
  if (market?.includes('创业板') || code.startsWith('300')) return '创业板'
  if (market?.includes('科创板') || code.startsWith('688')) return '科创板'
  if (market?.includes('北交所') || /^[48]/.test(code)) return '北交所'
  return market || '主板'
}

function getExchange(code: string): string {
  if (/^6/.test(code)) return '上交所'
  if (/^0|^3/.test(code)) return '深交所'
  if (/^[48]/.test(code)) return '北交所'
  return '交易所'
}

export default function MarketView() {
  const [keyword, setKeyword] = useState('')
  const [companies, setCompanies] = useState<CompanyBrief[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const query = keyword.trim()

  useEffect(() => {
    let cancelled = false
    const params = query
      ? { keyword: query, limit: SEARCH_LIMIT, offset: 0 }
      : { limit: SEARCH_LIMIT, offset: 0 }

    const timer = window.setTimeout(async () => {
      setLoading(true)
      setError('')
      try {
        const result = await api.getCompanies(params)
        if (cancelled) return
        setCompanies(result.items)
        setTotal(result.total)
      } catch (e) {
        console.error(e)
        if (!cancelled) {
          setError('搜索失败，请稍后重试')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }, query ? 250 : 0)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query])

  return (
    <div className="mx-auto max-w-[880px] px-4 py-6 md:px-8">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" size={17} />
        <input
          className="h-12 w-full rounded-lg border border-[#e5e7eb] bg-white pl-10 pr-3 text-[15px] text-[#111827] outline-none transition-colors focus:border-[#99f6e4]"
          placeholder="搜索公司名称或股票代码"
          value={keyword}
          onChange={event => setKeyword(event.target.value)}
          autoFocus
        />
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-[#fed7aa] bg-[#fff7ed] px-4 py-3 text-sm text-[#c2410c]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-sm text-[#94a3b8]">
          <span
            className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2"
            style={{ borderColor: '#e5e7eb', borderTopColor: '#0f766e' }}
          />
          搜索中...
        </div>
      ) : query && companies.length === 0 ? (
        <div className="py-20 text-center text-sm text-[#94a3b8]">
          未找到“{query}”相关公司
        </div>
      ) : (
        <div className="mt-4 space-y-2">
          {companies.map(company => (
            <Link
              key={company.code}
              to={`/company/${company.code}`}
              className="group block rounded-lg border border-[#e5e7eb] bg-white px-4 py-3 no-underline transition-colors hover:border-[#d1d5db] hover:bg-[#fbfcfd]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="w-16 shrink-0 font-mono text-sm font-semibold text-[#0f766e]">{company.code}</span>

                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <h2 className="truncate text-sm font-semibold text-[#111827]">{company.short_name}</h2>
                    <ArrowUpRight className="shrink-0 text-[#cbd5e1] transition-colors group-hover:text-[#0f766e]" size={13} />
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[#94a3b8]">{company.industry || company.name || '上市公司'}</p>
                </div>

                <div className="hidden shrink-0 flex-wrap justify-end gap-1.5 sm:flex">
                  <span className="rounded-md bg-[#f1f5f9] px-2 py-1 text-[11px] font-[650] text-[#64748b]">{getExchange(company.code)}</span>
                  <span className="rounded-md bg-[#f1f5f9] px-2 py-1 text-[11px] font-[650] text-[#64748b]">{getBoard(company.code, company.market)}</span>
                </div>
              </div>
            </Link>
          ))}
          {total > companies.length && (
            <p className="pt-2 text-center text-xs text-[#94a3b8]">
              {query ? `最多显示前 ${SEARCH_LIMIT} 家，请继续输入缩小范围` : `默认显示前 ${SEARCH_LIMIT} 家`}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
