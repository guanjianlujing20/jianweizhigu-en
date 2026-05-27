import { Card } from '@/components/ui/card'
import Logo from '@/components/Logo'

export default function AboutView() {
  return (
    <div className="max-w-none mx-auto px-6 md:px-8 py-5">
      <h2 className="text-lg font-[510] mb-1" style={{ color: '#111' }}>关于</h2>
      <p className="text-xs mb-6" style={{ color: '#9ca3af' }}>
        <Logo /> — 新闻冲击波量化系统
      </p>

      <Card className="mb-3">
        <p className="text-sm font-[510] mb-2" style={{ color: '#111' }}>
          <Logo />
        </p>
        <p className="text-xs leading-relaxed" style={{ color: '#6b7280' }}>
          一条新闻，一颗炸弹；5000家公司，实时量化每一颗炸弹的冲击波。
        </p>
      </Card>

      <Card className="mb-3">
        <p className="text-sm font-[510] mb-2" style={{ color: '#111' }}>核心能力</p>
        <div className="space-y-2 text-xs" style={{ color: '#6b7280' }}>
          {[
            ['新闻冲击评分', 'AI 自动评估每条新闻对相关公司的影响（-1 ~ +1）'],
            ['全量公司覆盖', '沪深北 4596 家 A 股上市公司实时监控'],
            ['多信源接入', '财联社、华尔街见闻、东方财富、交易所公告等'],
            ['冲击衰减模型', '新闻影响随时间指数衰减，区分短期/中期/长期'],
            ['双维视图', '新闻视角和公司视角自由切换'],
          ].map(([title, desc]) => (
            <div key={title}>
              <p className="font-[510]" style={{ color: '#374151' }}>{title}</p>
              <p className="mt-0.5">{desc}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
