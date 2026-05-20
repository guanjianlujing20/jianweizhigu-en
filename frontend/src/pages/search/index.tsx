import { Component } from 'react'
import { View, Text, Input, ScrollView, Navigator } from '@tarojs/components'
import { api } from '../../api'
import './index.scss'

interface State {
  keyword: string
  results: { companies: any[]; news: any[] }
  searched: boolean
}

export default class Search extends Component<{}, State> {
  state: State = {
    keyword: '',
    results: { companies: [], news: [] },
    searched: false,
  }

  async onSearch() {
    const q = this.state.keyword.trim()
    if (!q) return
    try {
      const data = await api.search(q)
      this.setState({ results: data, searched: true })
    } catch (e) {
      console.error(e)
    }
  }

  render() {
    const { keyword, results, searched } = this.state

    return (
      <View className='search-page'>
        <View className='search-bar'>
          <Input
            className='search-input'
            placeholder='搜公司代码、名称...'
            value={keyword}
            onInput={(e) => this.setState({ keyword: e.detail.value })}
            onConfirm={() => this.onSearch()}
          />
          <Text className='search-btn' onClick={() => this.onSearch()}>搜索</Text>
        </View>

        <ScrollView className='results' scrollY>
          {!searched && (
            <Text className='hint'>输入公司名称或股票代码搜索</Text>
          )}

          {searched && results.companies.length > 0 && (
            <>
              <Text className='section-title'>公司 ({results.companies.length})</Text>
              {results.companies.map((c) => (
                <Navigator key={c.code} url={`/pages/company/index?code=${c.code}`} className='card company-item'>
                  <Text className='company-code'>{c.code}</Text>
                  <View className='company-info'>
                    <Text className='company-name'>{c.short_name}</Text>
                    <Text className='company-industry'>{c.industry}</Text>
                  </View>
                  <Text className={`market-tag ${c.market?.includes('创业板') ? 'gem' : ''}`}>
                    {c.market?.includes('创业板') ? '创业板' : c.market?.includes('科创板') ? '科创板' : '主板'}
                  </Text>
                </Navigator>
              ))}
            </>
          )}

          {searched && results.news.length > 0 && (
            <>
              <Text className='section-title'>新闻 ({results.news.length})</Text>
              {results.news.map((n) => (
                <View key={n.id} className='card news-item'>
                  <View className='news-header'>
                    <Text className={`rank-s`}>{n.source.rank}</Text>
                    <Text className='source-code'>{n.source.code}</Text>
                  </View>
                  <Text className='news-title'>{n.title}</Text>
                </View>
              ))}
            </>
          )}

          {searched && results.companies.length === 0 && results.news.length === 0 && (
            <Text className='no-result'>未找到 "{keyword}" 相关结果</Text>
          )}
        </ScrollView>
      </View>
    )
  }
}
