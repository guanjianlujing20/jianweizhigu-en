const API_BASE = '/api/v1'

export interface NewsItem {
  id: number; title: string; summary: string | null
  source: { code: string; rank: string }
  news_type: string | null; published_at: string | null; url: string | null
  market_insight?: string
  top_companies: CompanyImpact[]
  impact_count: number
}

export interface CompanyImpact {
  code: string; short_name: string; industry: string
  score: number; raw_score: number | null
  reason: string; is_direct: boolean
  decay_rate: number; confidence: number
}

export interface CompanyBrief {
  code: string; short_name: string; name?: string
  industry?: string; market?: string; main_business?: string
}

export interface CompanyDetail {
  company: CompanyBrief & { intro?: string; website?: string; list_date?: string }
  dashboard: { total_news: number; total_score: number; positive_news: number; negative_news: number }
  related_news: Array<{ title: string; score: number; reason: string; is_direct: boolean; published_at: string | null; url: string | null }>
}

export interface DailySummary {
  date: string; total_news: number; total_scores: number; total_companies: number
  positive: number; negative: number; avg_score: number; sentiment_label: string
  top_news: Array<{ id: number; title: string; source_code: string; source_rank: string; published_at: string | null; url: string; market_insight?: string; impact_count: number; total_power: number }>
  top_companies: Array<{ code: string; short_name: string; industry: string; hit_count: number; total_impact: number; positive: number; negative: number }>
}

class ApiClient {
  private async get<T>(path: string, params?: Record<string, any>): Promise<T> {
    const query = params ? '?' + new URLSearchParams(
      Object.entries(params).filter(([_, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)])
    ).toString() : ''
    const res = await fetch(`${API_BASE}${path}${query}`)
    if (!res.ok) throw new Error(`API ${res.status}`)
    return res.json()
  }

  private async post<T>(path: string, body: any): Promise<T> {
    const res = await fetch(`${API_BASE}${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!res.ok) throw new Error(`API ${res.status}`)
    return res.json()
  }

  getTimeline(params?: { source?: string; news_type?: string; limit?: number; offset?: number }) {
    return this.get<{ items: NewsItem[]; total: number }>('/timeline', params)
  }
  getCompanies(params?: { keyword?: string; industry?: string; limit?: number; offset?: number }) {
    return this.get<{ items: CompanyBrief[]; total: number }>('/companies', params)
  }
  getCompany(code: string, days?: number) {
    return this.get<CompanyDetail>(`/companies/${code}`, { days })
  }
  search(q: string) {
    return this.get<{ companies: CompanyBrief[]; news: NewsItem[] }>('/search', { q })
  }
  submitFeedback(content: string, contact?: string) {
    return this.post<{ status: string; message: string }>('/feedback', { content, contact: contact || '' })
  }
  getDaily() {
    return this.get<DailySummary>('/daily')
  }
}

export const api = new ApiClient()
