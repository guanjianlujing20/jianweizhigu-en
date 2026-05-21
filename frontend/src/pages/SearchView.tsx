import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, CompanyBrief } from '@/api'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export default function SearchView() {
  const [keyword, setKeyword] = useState('')
  const [companies, setCompanies] = useState<CompanyBrief[]>([])
  const [searched, setSearched] = useState(false)

  const doSearch = async () => {
    if (!keyword.trim()) return
    setSearched(true)
    try {
      const d = await api.search(keyword)
      setCompanies(d.companies)
    } catch (e) { console.error(e) }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-6 py-4 md:py-6">
      <h2 className="text-lg font-[510] mb-1" style={{ color: '#f7f8f8' }}>搜索</h2>
      <p className="text-xs mb-4" style={{ color: '#62666d' }}>搜索公司名称或股票代码</p>

      <div className="flex gap-2 mb-6">
        <input
          className="flex-1 h-10 px-4 text-sm rounded-lg outline-none"
          placeholder="输入公司名称、代码..."
          value={keyword}
          onChange={e => setKeyword(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && doSearch()}
          style={{ background: 'rgba(255,255,255,0.04)', color: '#f7f8f8', border: '1px solid rgba(255,255,255,0.08)' }}
          autoFocus
        />
        <button
          className="px-5 text-sm font-[510] rounded-lg cursor-pointer transition-opacity hover:opacity-90"
          style={{ background: '#5e6ad2', color: '#fff' }}
          onClick={doSearch}
        >
          搜索
        </button>
      </div>

      {!searched && (
        <p className="text-center py-20 text-sm" style={{ color: '#444' }}>
          输入公司名称或股票代码，查看相关新闻影响评分
        </p>
      )}

      {searched && companies.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-[510] mb-2" style={{ color: '#62666d' }}>搜索结果 / {companies.length} 家公司</p>
          {companies.map(c => (
            <Link key={c.code} to={`/company/${c.code}`} className="no-underline">
              <Card className="flex items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity">
                <span className="text-sm font-bold w-16 shrink-0" style={{ color: '#5e6ad2' }}>{c.code}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-[510] truncate" style={{ color: '#e8e8e8' }}>{c.short_name}</p>
                  <p className="text-[11px] truncate mt-0.5" style={{ color: '#62666d' }}>{c.industry}</p>
                </div>
                <Badge variant="outline" className="text-[10px] shrink-0">
                  {c.market?.includes('创业板') ? '创业板' : c.market?.includes('科创板') ? '科创板' : '主板'}
                </Badge>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {searched && companies.length === 0 && (
        <p className="text-center py-20 text-sm" style={{ color: '#555' }}>
          未找到 &ldquo;{keyword}&rdquo; 相关结果
        </p>
      )}
    </div>
  )
}
