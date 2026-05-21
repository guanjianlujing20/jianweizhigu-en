import { Card } from '@/components/ui/card'

export default function FeedbackView() {
  return (
    <div className="max-w-3xl mx-auto px-4 md:px-6 py-4 md:py-6">
      <h2 className="text-lg font-[510] mb-1" style={{ color: '#f7f8f8' }}>反馈</h2>
      <p className="text-xs mb-6" style={{ color: '#62666d' }}>意见与建议</p>

      <Card>
        <p className="text-sm font-[510] mb-3" style={{ color: '#f7f8f8' }}>告诉我们你的想法</p>
        <textarea
          className="w-full h-32 px-4 py-3 text-sm rounded-lg outline-none resize-none mb-3"
          placeholder="请输入你的反馈意见..."
          style={{ background: 'rgba(255,255,255,0.04)', color: '#f7f8f8', border: '1px solid rgba(255,255,255,0.08)' }}
        />
        <button className="px-5 py-2 text-sm font-[510] rounded-lg cursor-pointer transition-opacity hover:opacity-90"
          style={{ background: '#5e6ad2', color: '#fff' }}
          onClick={() => alert('反馈功能即将上线')}
        >
          提交反馈
        </button>
        <p className="text-[11px] mt-3" style={{ color: '#62666d' }}>
          或者通过 GitHub Issues 提交：
          <br />
          https://gitee.com/guanjianlujing/jianwei/issues
        </p>
      </Card>
    </div>
  )
}
