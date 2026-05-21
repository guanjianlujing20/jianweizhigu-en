import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, CompanyBrief } from '@/api'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export default function Search() {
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
    <div>
      <h2 className="text-xl font-[510] px-5 pt-4 pb-1" style={{ color: '#f7f8f8' }}>
        🔍 搜索
      </h2>

      {/* Search Bar */}
      <div className="flex gap-2 px-4 pb-4">
        <input
          className="flex-1 h-10 px-4 text-sm rounded-full outline-none transition-shadow"
          placeholder="搜公司名称、股票代码..."
          value={keyword}
          onChange={e => setKeyword(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && doSearch()}
          style={{
            background: 'rgba(255,255,255,0.04)',
            color: '#f7f8f8',
            border: '1px solid rgba(255,255,255,0.08)',
          }}
          autoFocus
        />
        <button
          className="px-5 text-sm font-[510] rounded-full cursor-pointer transition-colors"
          style={{ background: '#5e6ad2', color: '#fff' }}
          onClick={doSearch}
        >
          搜索
        </button>
      </div>

      {!searched && (
        <p className="text-center py-20 text-sm" style={{ color: '#62666d' }}>
          输入公司名称或股票代码，搜索相关新闻和影响评分
        </p>
      )}

      {searched && companies.length > 0 && (
        <>
          <p className="text-[11px] font-[510] px-5 pb-1 uppercase tracking-wider" style={{ color: '#8a8f98' }}>
            公司 ({companies.length})
          </p>
          {companies.map(c => (
            <Link key={c.code} to={`/company/${c.code}`} className="no-underline">
              <Card className="mx-4 mb-2 flex items-center gap-3 cursor-pointer hover:bg-[#28282c] transition-colors">
                <span className="text-base font-bold min-w-[4rem]" style={{ color: '#5e6ad2' }}>{c.code}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-[510] truncate" style={{ color: '#f7f8f8' }}>{c.short_name}</p>
                  <p className="text-[11px] truncate" style={{ color: '#8a8f98' }}>{c.industry}</p>
                </div>
                <Badge variant="outline" className="shrink-0">
                  {c.market?.includes('创业板') ? '创业板' : c.market?.includes('科创板') ? '科创板' : '主板'}
                </Badge>
              </Card>
            </Link>
          ))}
        </>
      )}

      {searched && companies.length === 0 && (
        <p className="text-center py-20 text-sm" style={{ color: '#62666d' }}>
          未找到 "<span className="text-[#f7f8f8]">{keyword}</span>" 相关结果
        </p>
      )}
    </div>
  )
}
