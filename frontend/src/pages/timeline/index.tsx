import { Component } from 'react'
import { View, Text, ScrollView, Image } from '@tarojs/components'
import { api } from '../../api'
import './index.scss'

interface State {
  newsList: any[]
  loading: boolean
  total: number
}

export default class Timeline extends Component<{}, State> {
  state: State = {
    newsList: [],
    loading: true,
    total: 0,
  }

  componentDidMount() {
    this.fetchTimeline()
  }

  async fetchTimeline() {
    this.setState({ loading: true })
    try {
      const data = await api.getTimeline({ limit: 20 })
      this.setState({ newsList: data.items, total: data.total })
    } catch (e) {
      console.error('加载失败', e)
    } finally {
      this.setState({ loading: false })
    }
  }

  onPullDownRefresh() {
    this.fetchTimeline()
  }

  getScoreClass(score: number): string {
    return score > 0 ? 'score-positive' : 'score-negative'
  }

  render() {
    const { newsList, loading, total } = this.state

    return (
      <View className='timeline-page'>
        <View className='header'>
          <Text className='title'>炸弹时间线</Text>
          <Text className='subtitle'>共 {total} 条爆炸新闻</Text>
        </View>

        <ScrollView className='news-list' scrollY>
          {loading && <Text className='loading'>加载中...</Text>}

          {newsList.map((item) => (
            <View key={item.id} className='card news-card'>
              <View className='news-header'>
                <Text className={`source-rank rank-${item.source.rank}`}>
                  {item.source.rank}
                </Text>
                <Text className='source-name'>{item.source.code}</Text>
                <Text className='news-time'>
                  {item.published_at ? new Date(item.published_at).toLocaleTimeString() : ''}
                </Text>
              </View>

              <Text className='news-title'>{item.title}</Text>

              {item.top_companies.length > 0 && (
                <View className='impacts'>
                  {item.top_companies.slice(0, 3).map((c, i) => (
                    <View key={i} className={`score-badge ${this.getScoreClass(c.score)}`}>
                      <Text className='company-name'>{c.short_name}</Text>
                      <Text className='score-val'>
                        {c.score > 0 ? '+' : ''}{c.score.toFixed(2)}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {item.top_companies.length === 0 && (
                <Text className='no-impact'>暂无公司影响评分</Text>
              )}
            </View>
          ))}
        </ScrollView>
      </View>
    )
  }
}
