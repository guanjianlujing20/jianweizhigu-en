import { useState } from 'react'
import { Card } from '@/components/ui/card'
import { api } from '@/api'

export default function FeedbackView() {
  const [content, setContent] = useState('')
  const [contact, setContact] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [sending, setSending] = useState(false)

  const handleSubmit = async () => {
    if (!content.trim()) return
    setSending(true)
    try {
      await api.submitFeedback(content, contact)
      if (typeof pendo !== 'undefined') {
        pendo.track('feedback_submitted', {
          contentLength: content.trim().length,
          hasContact: contact.trim().length > 0,
          contactType: contact.includes('@') ? 'email' : contact.trim() ? 'wechat' : 'none',
        })
      }
      setSubmitted(true)
      setContent('')
      setContact('')
    } catch (e) {
      alert('提交失败，请稍后再试')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="max-w-none mx-auto px-6 md:px-8 py-5">
      <h2 className="text-lg font-[510] mb-1" style={{ color: '#111' }}>反馈</h2>
      <p className="text-xs mb-6" style={{ color: '#9ca3af' }}>意见与建议</p>

      <Card>
        {submitted ? (
          <div className="text-center py-8">
            <p className="text-sm font-[510] mb-2" style={{ color: '#059669' }}>感谢你的反馈！</p>
            <p className="text-xs mb-4" style={{ color: '#9ca3af' }}>我们会认真阅读每一条反馈。</p>
            <button className="px-4 py-2 text-xs font-[510] rounded-lg cursor-pointer"
              style={{ background: '#f3f4f6', color: '#374151', border: '1px solid #e5e7eb' }}
              onClick={() => setSubmitted(false)}
            >
              继续提交
            </button>
          </div>
        ) : (
          <>
            <p className="text-sm font-[510] mb-3" style={{ color: '#111' }}>告诉我们你的想法</p>
            <textarea
              className="w-full h-32 px-4 py-3 text-sm rounded-lg outline-none resize-none mb-3"
              placeholder="请输入你的反馈意见..."
              value={content}
              onChange={e => setContent(e.target.value)}
              style={{ background: '#f9fafb', color: '#111', border: '1px solid #e5e7eb' }}
            />
            <input
              className="w-full h-10 px-4 text-sm rounded-lg outline-none mb-3"
              placeholder="联系方式（选填，邮箱或微信号）"
              value={contact}
              onChange={e => setContact(e.target.value)}
              style={{ background: '#f9fafb', color: '#111', border: '1px solid #e5e7eb' }}
            />
            <button
              className="px-5 py-2 text-sm font-[510] rounded-lg cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-50"
              style={{ background: content.trim() ? '#5e6ad2' : '#d1d5db', color: content.trim() ? '#fff' : '#9ca3af' }}
              disabled={!content.trim() || sending}
              onClick={handleSubmit}
            >
              {sending ? '提交中...' : '提交反馈'}
            </button>
          </>
        )}
      </Card>

      <p className="text-xs mt-4" style={{ color: '#9ca3af' }}>
        你也可以通过 Gitee Issues 提交：
        <br />
        https://gitee.com/guanjianlujing/jianwei/issues
      </p>
    </div>
  )
}
