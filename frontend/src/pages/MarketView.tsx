import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, CompanyBrief } from '@/api'
import { Card } from '@/components/ui/card'

function getExchange(code: string): string {
  if (/^6/.test(code)) return '上交所'
  if (/^0|^3/.test(code)) return '深交所'
  if (/^[48]/.test(code)) return '北交所'
  return ''
}

function getBoard(code: string, market?: string): string {
  if (market?.includes('创业板') || code.startsWith('300')) return '创业板'
  if (market?.includes('科创板') || code.startsWith('688')) return '科创板'
  if (market?.includes('北交所') || /^[48]/.test(code)) return '北交所'
  return '主板'
}

export default function MarketView() {
  const [companies, setCompanies] = useState<CompanyBrief[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api.getCompanies({ limit: 50 })
      .then(d => {
        setCompanies(d.items)
        setError('')
      })
      .catch(e => {
        console.error(e)
        setError('市场数据加载失败，请稍后重试')
      })
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm" style={{ color: '#9ca3af' }}>
        <span className="inline-block w-4 h-4 mr-2 rounded-full border-2 animate-spin" 
          style={{ borderColor: '#e5e7eb', borderTopColor: '#5e6ad2' }} />
        加载中...
      </div>
    )
  }

  return (
    <div className="max-w-none mx-auto px-6 md:px-8 py-5">
      <h2 className="text-lg font-[510] mb-1" style={{ color: '#111' }}>市场</h2>
      <p className="text-xs mb-4" style={{ color: '#9ca3af' }}>A 股上市公司列表，点击查看详细影响分析</p>
      {error && (
        <div className="mb-4 px-3 py-2 rounded-lg text-sm" style={{ background: '#fff7ed', color: '#c2410c' }}>
          {error}
        </div>
      )}

      <input
        className="w-full h-10 px-4 text-sm rounded-lg outline-none mb-4"
        placeholder="搜索公司名称、代码..."
        style={{ background: '#f9fafb', color: '#111', border: '1px solid #e5e7eb' }}
        onChange={e => {
          const val = e.target.value
          if (val.length >= 2) {
            api.getCompanies({ keyword: val, limit: 20 })
              .then(d => {
                setCompanies(d.items)
                setError('')
              })
              .catch(e => {
                console.error(e)
                setError('搜索失败，请稍后重试')
              })
          } else if (val.length === 0) {
            api.getCompanies({ limit: 50 })
              .then(d => {
                setCompanies(d.items)
                setError('')
              })
              .catch(e => {
                console.error(e)
                setError('市场数据加载失败，请稍后重试')
              })
          }
        }}
      />

      <div className="space-y-2">
        {companies.map(c => (
          <Link key={c.code} to={`/company/${c.code}`} className="no-underline">
            <Card className="flex items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity" style={{ background: '#fff' }}>
              <span className="text-sm font-bold w-16 shrink-0" style={{ color: '#5e6ad2' }}>{c.code}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-[510] truncate" style={{ color: '#1f2937' }}>{c.short_name}</p>
                <p className="text-[11px] truncate mt-0.5" style={{ color: '#9ca3af' }}>{c.industry}</p>
              </div>
              <span className="text-[10px] px-2 py-1 rounded shrink-0" style={{ background: '#f3f4f6', color: '#6b7280' }}>
                {getExchange(c.code)} {getBoard(c.code, c.market)}
              </span>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
