import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, CompanyBrief, NewsItem } from '@/api'
import './Search.scss'

export default function Search() {
  const [keyword, setKeyword] = useState('')
  const [companies, setCompanies] = useState<CompanyBrief[]>([])
  const [news, setNews] = useState<NewsItem[]>([])
  const [searched, setSearched] = useState(false)

  const doSearch = async () => {
    if (!keyword.trim()) return
    setSearched(true)
    try {
      const d = await api.search(keyword)
      setCompanies(d.companies)
      setNews(d.news)
    } catch (e) { console.error(e) }
  }

  return (
    <div className="search-page">
      <h2 className="page-title">🔍 搜索</h2>
      <div className="search-bar">
        <input
          className="search-input"
          placeholder="搜公司名称、代码..."
          value={keyword}
          onChange={e => setKeyword(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && doSearch()}
        />
        <button className="search-btn" onClick={doSearch}>搜索</button>
      </div>

      {!searched && <p className="hint">输入公司名称或股票代码，搜索相关新闻和影响评分</p>}

      {searched && companies.length > 0 && (
        <>
          <p className="section-title">公司 ({companies.length})</p>
          {companies.map(c => (
            <Link key={c.code} to={`/company/${c.code}`} className="card company-item">
              <span className="code">{c.code}</span>
              <div className="info">
                <span className="name">{c.short_name}</span>
                <span className="industry">{c.industry}</span>
              </div>
              <span className={`tag ${c.market?.includes('创业板') ? 'gem' : c.market?.includes('科创板') ? 'star' : ''}`}>
                {c.market?.includes('创业板') ? '创业板' : c.market?.includes('科创板') ? '科创板' : '主板'}
              </span>
            </Link>
          ))}
        </>
      )}

      {searched && news.length > 0 && (
        <>
          <p className="section-title">相关新闻 ({news.length})</p>
          {news.map(n => (
            <div key={n.id} className="card news-item">
              <span className={`badge rank-${n.source.rank}`}>{n.source.rank}</span>
              <p className="n-title">{n.title}</p>
            </div>
          ))}
        </>
      )}

      {searched && companies.length === 0 && news.length === 0 && (
        <p className="no-result">未找到 "{keyword}" 相关结果</p>
      )}
    </div>
  )
}
