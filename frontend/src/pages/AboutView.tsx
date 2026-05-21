import { Card } from '@/components/ui/card'

export default function AboutView() {
  return (
    <div className="max-w-3xl mx-auto px-4 md:px-6 py-4 md:py-6">
      <h2 className="text-lg font-[510] mb-1" style={{ color: '#f7f8f8' }}>关于</h2>
      <p className="text-xs mb-6" style={{ color: '#62666d' }}>见微知股 — 新闻冲击波量化系统</p>

      <Card className="mb-3">
        <p className="text-sm font-[510] mb-2" style={{ color: '#f7f8f8' }}>见微知股</p>
        <p className="text-xs leading-relaxed" style={{ color: '#8a8f98' }}>
          一条新闻，一颗炸弹；5000家公司，实时量化每一颗炸弹的冲击波。
        </p>
      </Card>

      <Card className="mb-3">
        <p className="text-sm font-[510] mb-2" style={{ color: '#f7f8f8' }}>核心能力</p>
        <div className="space-y-2 text-xs" style={{ color: '#8a8f98' }}>
          {[
            ['新闻冲击评分', 'AI 自动评估每条新闻对相关公司的影响（-1 ~ +1）'],
            ['全量公司覆盖', '沪深北 4596 家 A 股上市公司实时监控'],
            ['多信源接入', '财联社、华尔街见闻、东方财富、交易所公告等'],
            ['冲击衰减模型', '新闻影响随时间指数衰减，区分短期/中期/长期'],
            ['双维视图', '新闻视角（纵轴）和股票视角（横轴）自由切换'],
          ].map(([title, desc]) => (
            <div key={title}>
              <p className="font-[510]" style={{ color: '#ccc' }}>{title}</p>
              <p className="mt-0.5">{desc}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <p className="text-sm font-[510] mb-2" style={{ color: '#f7f8f8' }}>技术栈</p>
        <p className="text-xs leading-relaxed" style={{ color: '#62666d' }}>
          FastAPI + PostgreSQL + Redis / DeepSeek AI / Vite + React + Tailwind CSS / shadcn/ui
        </p>
      </Card>
    </div>
  )
}
