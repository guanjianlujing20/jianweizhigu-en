import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, CompanyBrief } from '@/api'
import { Card } from '@/components/ui/card'

export default function MarketView() {
  const [companies, setCompanies] = useState<CompanyBrief[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getCompanies({ limit: 50 }).then(d => setCompanies(d.items)).finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm" style={{ color: '#62666d' }}>
        <span className="inline-block w-4 h-4 mr-2 rounded-full border-2 animate-spin" 
          style={{ borderColor: 'rgba(255,255,255,0.08)', borderTopColor: '#5e6ad2' }} />
        加载中...
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-6 py-4 md:py-6">
      <h2 className="text-lg font-[510] mb-1" style={{ color: '#f7f8f8' }}>市场</h2>
      <p className="text-xs mb-4" style={{ color: '#62666d' }}>A 股上市公司列表，点击查看详细影响分析</p>

      <input
        className="w-full h-10 px-4 text-sm rounded-lg outline-none mb-4"
        placeholder="搜索公司名称、代码..."
        style={{ background: 'rgba(255,255,255,0.04)', color: '#f7f8f8', border: '1px solid rgba(255,255,255,0.08)' }}
        onChange={e => {
          const val = e.target.value
          if (val.length >= 2) {
            api.getCompanies({ keyword: val, limit: 20 }).then(d => setCompanies(d.items))
          } else if (val.length === 0) {
            api.getCompanies({ limit: 50 }).then(d => setCompanies(d.items))
          }
        }}
      />

      <div className="space-y-2">
        {companies.map(c => (
          <Link key={c.code} to={`/company/${c.code}`} className="no-underline">
            <Card className="flex items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity">
              <span className="text-sm font-bold w-16 shrink-0" style={{ color: '#5e6ad2' }}>{c.code}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-[510] truncate" style={{ color: '#e8e8e8' }}>{c.short_name}</p>
                <p className="text-[11px] truncate mt-0.5" style={{ color: '#62666d' }}>{c.industry}</p>
              </div>
              <span className="text-[10px] px-2 py-1 rounded shrink-0" style={{ background: 'rgba(255,255,255,0.04)', color: '#555' }}>
                {c.market?.includes('创业板') ? '创业板' : c.market?.includes('科创板') ? '科创板' : c.market?.includes('北交所') ? '北交所' : '主板'}
              </span>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
