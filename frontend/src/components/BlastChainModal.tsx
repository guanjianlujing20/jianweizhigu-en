import { PointerEvent, useEffect, useMemo, useRef, useState } from 'react'
import { CircleDot, Network, TrendingDown, TrendingUp, X } from 'lucide-react'
import type { CompanyImpact } from '@/api'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  companies: CompanyImpact[]
}

type ImpactTone = 'positive' | 'negative' | 'neutral'
type ImpactRing = 'direct' | 'indirect'

interface Point {
  x: number
  y: number
}

interface PositionedImpact extends CompanyImpact {
  magnitude: number
  tone: ImpactTone
  rank: number
  ring: ImpactRing
  x: number
  y: number
  radius: number
  angle: number
}

const MAP_WIDTH = 720
const MAP_HEIGHT = 560
const CENTER_X = 360
const CENTER_Y = 292
const POSITIVE = '#dc2626'
const NEGATIVE = '#059669'
const NEUTRAL = '#64748b'
const INDUSTRY = '#d97706'

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function normalizeScore(score?: number) {
  if (!Number.isFinite(score)) return 0
  return clamp(score ?? 0, -1, 1)
}

function getTone(score: number): ImpactTone {
  if (Math.abs(score) < 0.05) return 'neutral'
  return score > 0 ? 'positive' : 'negative'
}

function getToneColor(tone: ImpactTone) {
  if (tone === 'positive') return POSITIVE
  if (tone === 'negative') return NEGATIVE
  return NEUTRAL
}

function getToneLabel(tone: ImpactTone) {
  if (tone === 'positive') return '利好'
  if (tone === 'negative') return '利空'
  return '中性'
}

function formatScore(score: number) {
  const normalized = normalizeScore(score)
  return `${normalized > 0 ? '+' : ''}${normalized.toFixed(2)}`
}

function truncateText(value: string, maxLength: number) {
  if (value.length <= maxLength) return value
  return `${value.slice(0, maxLength - 1)}…`
}

function formatPercent(value?: number | null) {
  if (!Number.isFinite(value ?? NaN)) return '--'
  return `${Math.round(clamp(value ?? 0, 0, 1) * 100)}%`
}

function flowPath(company: PositionedImpact, hub: Point) {
  const dx = company.x - hub.x
  const dy = company.y - hub.y
  const distance = Math.hypot(dx, dy) || 1
  const normalX = -dy / distance
  const normalY = dx / distance
  const bend = (company.ring === 'direct' ? 18 : 30) * (company.angle >= 0 ? 1 : -1)
  const c1x = hub.x + dx * 0.34 + normalX * bend
  const c1y = hub.y + dy * 0.34 + normalY * bend
  const c2x = hub.x + dx * 0.72 + normalX * bend * 0.42
  const c2y = hub.y + dy * 0.72 + normalY * bend * 0.42

  return `M ${hub.x.toFixed(1)} ${hub.y.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${company.x.toFixed(1)} ${company.y.toFixed(1)}`
}

function peerPath(from: PositionedImpact, to: PositionedImpact) {
  const midX = (from.x + to.x) / 2
  const midY = (from.y + to.y) / 2
  const dx = to.x - from.x
  const dy = to.y - from.y
  const distance = Math.hypot(dx, dy) || 1
  const normalX = -dy / distance
  const normalY = dx / distance
  const centerBias = Math.sign((midX - CENTER_X) * normalX + (midY - CENTER_Y) * normalY) || 1
  const bend = clamp(distance * 0.12, 16, 38) * centerBias
  const cx = midX + normalX * bend
  const cy = midY + normalY * bend

  return `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`
}

function placeRing(
  items: Array<CompanyImpact & { magnitude: number; tone: ImpactTone; rank: number }>,
  ring: ImpactRing,
  angleOffset = 0,
): PositionedImpact[] {
  const total = items.length
  const radiusX = ring === 'direct' ? 154 : 260
  const radiusY = ring === 'direct' ? 108 : 188

  return items.map((item, index) => {
    const one = total <= 1
    const angle = one
      ? -Math.PI / 2 + angleOffset
      : -Math.PI / 2 + angleOffset + (Math.PI * 2 * index) / total
    const nodeRadius = clamp(15 + item.magnitude * 17, 16, 32)

    return {
      ...item,
      ring,
      angle,
      x: CENTER_X + Math.cos(angle) * radiusX,
      y: CENTER_Y + Math.sin(angle) * radiusY,
      radius: nodeRadius,
    }
  })
}

function buildMap(companies: CompanyImpact[]): PositionedImpact[] {
  const normalized = companies
    .map((company, index) => {
      const score = normalizeScore(company.score)
      return {
        ...company,
        score,
        magnitude: Math.abs(score),
        tone: getTone(score),
        rank: index + 1,
      }
    })
    .sort((a, b) => b.magnitude - a.magnitude)
    .map((company, index) => ({ ...company, rank: index + 1 }))

  const direct = normalized.filter(company => company.is_direct)
  const indirect = normalized.filter(company => !company.is_direct)

  return [
    ...placeRing(direct, 'direct'),
    ...placeRing(indirect, 'indirect', Math.PI / Math.max(indirect.length, 8)),
  ].sort((a, b) => a.rank - b.rank)
}

function ringLabel(ring: ImpactRing) {
  return ring === 'direct' ? '直接影响' : '间接影响'
}

export default function BlastChainModal({ open, onClose, title, companies }: Props) {
  const baseImpacts = useMemo(() => buildMap(companies), [companies])
  const svgRef = useRef<SVGSVGElement>(null)
  const [nodePositions, setNodePositions] = useState<Record<string, { x: number; y: number }>>({})
  const [hubPosition, setHubPosition] = useState<Point>({ x: CENTER_X, y: CENTER_Y })
  const [draggingCode, setDraggingCode] = useState<string | null>(null)
  const [draggingHub, setDraggingHub] = useState(false)
  const impacts = useMemo(() => (
    baseImpacts.map(company => {
      const position = nodePositions[company.code]
      return position ? { ...company, ...position } : company
    })
  ), [baseImpacts, nodePositions])
  const strongest = impacts[0]
  const [selectedCode, setSelectedCode] = useState<string | null>(null)
  const [hoveredCode, setHoveredCode] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setHoveredCode(null)
    setDraggingCode(null)
    setDraggingHub(false)
    setNodePositions({})
    setHubPosition({ x: CENTER_X, y: CENTER_Y })
    setSelectedCode(previous => (
      impacts.some(company => company.code === previous)
        ? previous
        : strongest?.code ?? null
    ))
  }, [open, baseImpacts, strongest?.code])

  useEffect(() => {
    if (!open) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  useEffect(() => {
    if (!draggingCode && !draggingHub) return

    const endDrag = () => {
      setDraggingCode(null)
      setDraggingHub(false)
    }
    window.addEventListener('pointerup', endDrag)
    window.addEventListener('pointercancel', endDrag)
    return () => {
      window.removeEventListener('pointerup', endDrag)
      window.removeEventListener('pointercancel', endDrag)
    }
  }, [draggingCode, draggingHub])

  const activeCode = hoveredCode ?? selectedCode
  const selectedImpact = impacts.find(company => company.code === selectedCode) ?? strongest
  const activeImpact = impacts.find(company => company.code === activeCode) ?? selectedImpact
  const industryPeers = useMemo(() => {
    if (!activeImpact?.industry) return []
    return impacts.filter(company => (
      company.code !== activeImpact.code && company.industry === activeImpact.industry
    ))
  }, [activeImpact, impacts])
  const peerCodes = useMemo(() => new Set(industryPeers.map(company => company.code)), [industryPeers])
  const directCount = impacts.filter(company => company.is_direct).length
  const positiveCount = impacts.filter(company => company.tone === 'positive').length
  const negativeCount = impacts.filter(company => company.tone === 'negative').length

  const updateNodePosition = (code: string, event: PointerEvent<SVGGElement>) => {
    const svgPoint = getSvgPoint(event)
    if (!svgPoint) return

    setNodePositions(previous => ({
      ...previous,
      [code]: {
        x: clamp(svgPoint.x, 70, MAP_WIDTH - 70),
        y: clamp(svgPoint.y, 76, MAP_HEIGHT - 64),
      },
    }))
  }

  const getSvgPoint = (event: PointerEvent<SVGGElement>): Point | null => {
    const svg = svgRef.current
    if (!svg) return null

    const point = svg.createSVGPoint()
    point.x = event.clientX
    point.y = event.clientY
    const screenCtm = svg.getScreenCTM()
    if (!screenCtm) return null

    return point.matrixTransform(screenCtm.inverse())
  }

  const updateHubPosition = (event: PointerEvent<SVGGElement>) => {
    const svgPoint = getSvgPoint(event)
    if (!svgPoint) return

    setHubPosition({
      x: clamp(svgPoint.x, 78, MAP_WIDTH - 78),
      y: clamp(svgPoint.y, 86, MAP_HEIGHT - 86),
    })
  }

  const startNodeDrag = (company: PositionedImpact, event: PointerEvent<SVGGElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setSelectedCode(company.code)
    setHoveredCode(company.code)
    setDraggingCode(company.code)
    updateNodePosition(company.code, event)
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const moveNodeDrag = (company: PositionedImpact, event: PointerEvent<SVGGElement>) => {
    if (draggingCode !== company.code) return
    event.preventDefault()
    updateNodePosition(company.code, event)
  }

  const endNodeDrag = (event: PointerEvent<SVGGElement>) => {
    if (draggingCode) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    setDraggingCode(null)
  }

  const startHubDrag = (event: PointerEvent<SVGGElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setDraggingHub(true)
    setHoveredCode(null)
    updateHubPosition(event)
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const moveHubDrag = (event: PointerEvent<SVGGElement>) => {
    if (!draggingHub) return
    event.preventDefault()
    updateHubPosition(event)
  }

  const endHubDrag = (event: PointerEvent<SVGGElement>) => {
    if (draggingHub) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    setDraggingHub(false)
  }

  if (!open) return null

  return (
    <div
      className="impact-map-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="冲击地图"
      onMouseLeave={() => setHoveredCode(null)}
      onClick={(event) => {
        if (event.currentTarget === event.target) onClose()
      }}
    >
      <section className="impact-map-modal" onClick={event => event.stopPropagation()}>
        <header className="impact-map-header">
          <div className="impact-map-title-block">
            <div className="impact-map-kicker">
              <Network size={16} />
              <span>冲击地图</span>
              <span className="impact-map-count">{impacts.length} 家公司</span>
            </div>
            <h2 title={title}>{title}</h2>
          </div>

          <div className="impact-map-summary" aria-label="冲击摘要">
            <span>
              <strong>{directCount}</strong>
              直接
            </span>
            <span>
              <strong>{positiveCount}</strong>
              利好
            </span>
            <span>
              <strong>{negativeCount}</strong>
              利空
            </span>
            {strongest && (
              <span className={`impact-map-direction impact-map-direction-${strongest.tone}`}>
                {strongest.tone === 'negative' ? <TrendingDown size={13} /> : <TrendingUp size={13} />}
                {getToneLabel(strongest.tone)} {formatScore(strongest.score)}
              </span>
            )}
          </div>

          <button type="button" className="impact-map-close" aria-label="关闭" onClick={onClose}>
            <X size={17} />
          </button>
        </header>

        {impacts.length === 0 ? (
          <div className="impact-map-empty">
            <CircleDot size={22} />
            <span>暂无可展示的公司影响数据</span>
          </div>
        ) : (
          <div className="impact-map-body">
            <div className="impact-map-stage" aria-label="公司冲击关系图">
              <svg ref={svgRef} className="impact-map-svg" viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} role="img">
                <defs>
                  {impacts.map(company => {
                    const color = getToneColor(company.tone)
                    return (
                      <linearGradient
                        key={`${company.code}-gradient`}
                        id={`impact-edge-${company.code}`}
                        x1={hubPosition.x}
                        y1={hubPosition.y}
                        x2={company.x}
                        y2={company.y}
                        gradientUnits="userSpaceOnUse"
                      >
                        <stop offset="0%" stopColor={color} stopOpacity="0.08" />
                        <stop offset="58%" stopColor={color} stopOpacity="0.32" />
                        <stop offset="100%" stopColor={color} stopOpacity="0.78" />
                      </linearGradient>
                    )
                  })}
                  <filter id="impact-map-node-shadow" x="-40%" y="-40%" width="180%" height="180%">
                    <feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#0f172a" floodOpacity="0.12" />
                  </filter>
                  <filter id="impact-map-hub-shadow" x="-40%" y="-40%" width="180%" height="180%">
                    <feDropShadow dx="0" dy="14" stdDeviation="12" floodColor="#0f172a" floodOpacity="0.18" />
                  </filter>
                  <filter id="impact-map-flow-blur" x="-18%" y="-18%" width="136%" height="136%">
                    <feGaussianBlur stdDeviation="3.5" />
                  </filter>
                </defs>

                <rect width={MAP_WIDTH} height={MAP_HEIGHT} rx="8" fill="#fbfcfd" />
                <g className="impact-map-rings">
                  <ellipse cx={hubPosition.x} cy={hubPosition.y} rx="154" ry="108" />
                  <ellipse cx={hubPosition.x} cy={hubPosition.y} rx="260" ry="188" />
                  <line x1={Math.max(76, hubPosition.x - 284)} y1={hubPosition.y} x2={Math.min(644, hubPosition.x + 284)} y2={hubPosition.y} />
                  <line x1={hubPosition.x} y1={Math.max(76, hubPosition.y - 216)} x2={hubPosition.x} y2={Math.min(508, hubPosition.y + 216)} />
                </g>
                <g className="impact-map-ring-labels">
                  <text x={Math.min(MAP_WIDTH - 104, hubPosition.x + 162)} y={Math.max(32, hubPosition.y - 102)}>直接影响</text>
                  <text x={Math.min(MAP_WIDTH - 104, hubPosition.x + 268)} y={Math.max(50, hubPosition.y - 184)}>间接影响</text>
                </g>

                {activeImpact && industryPeers.map(peer => (
                  <path
                    key={`${activeImpact.code}-${peer.code}`}
                    className="impact-map-industry-edge"
                    d={peerPath(activeImpact, peer)}
                    stroke={INDUSTRY}
                  />
                ))}

                {impacts.map((company, index) => {
                  const active = company.code === activeCode
                  const peer = peerCodes.has(company.code)
                  const focused = Boolean(activeCode)
                  const muted = focused && !active && !peer
                  const color = getToneColor(company.tone)
                  const edgeOpacity = active ? 0.78 : peer ? 0.42 : muted ? 0.08 : company.is_direct ? 0.34 : 0.22
                  const edgeWidth = (company.is_direct ? 1.05 : 0.82) + company.magnitude * 2 + (active ? 0.75 : 0)
                  const haloOpacity = active ? 0.2 : peer ? 0.1 : muted ? 0.025 : company.is_direct ? 0.075 : 0.05
                  const path = flowPath(company, hubPosition)

                  return (
                    <g key={`${company.code}-edge`} style={{ animationDelay: `${120 + index * 45}ms` }}>
                      <path
                        className="impact-map-edge-halo"
                        d={path}
                        stroke={color}
                        strokeWidth={edgeWidth + (company.is_direct ? 9 : 7)}
                        opacity={haloOpacity}
                        filter="url(#impact-map-flow-blur)"
                      />
                      <path
                        className={`impact-map-edge impact-map-edge-${company.ring}`}
                        d={path}
                        stroke={`url(#impact-edge-${company.code})`}
                        strokeWidth={edgeWidth}
                        opacity={edgeOpacity}
                      />
                    </g>
                  )
                })}

                <g
                  className={`impact-map-hub${draggingHub ? ' is-dragging' : ''}`}
                  filter="url(#impact-map-hub-shadow)"
                  role="button"
                  tabIndex={0}
                  aria-label="事件源，可拖动"
                  onPointerDown={startHubDrag}
                  onPointerMove={moveHubDrag}
                  onPointerUp={endHubDrag}
                  onPointerCancel={endHubDrag}
                >
                  <circle className="impact-map-hub-pulse" cx={hubPosition.x} cy={hubPosition.y} r="54" />
                  <circle className="impact-map-hub-pulse impact-map-hub-pulse-2" cx={hubPosition.x} cy={hubPosition.y} r="82" />
                  <circle cx={hubPosition.x} cy={hubPosition.y} r="38" fill="#111827" />
                  <circle cx={hubPosition.x} cy={hubPosition.y} r="26" fill="#1f2937" />
                  <path
                    d={`M${hubPosition.x} ${hubPosition.y - 18}v12m0 12v12m-18-18h12m12 0h12`}
                    fill="none"
                    stroke="rgba(255,255,255,0.82)"
                    strokeLinecap="round"
                    strokeWidth="2"
                  />
                  <text x={hubPosition.x} y={hubPosition.y + 59}>事件源</text>
                </g>

                {impacts.map((company, index) => {
                  const active = company.code === activeCode
                  const selected = company.code === selectedCode
                  const dragging = company.code === draggingCode
                  const peer = peerCodes.has(company.code)
                  const focused = Boolean(activeCode)
                  const muted = focused && !active && !peer
                  const color = getToneColor(company.tone)
                  const labelRight = company.x >= CENTER_X
                  const labelX = company.x + (labelRight ? company.radius + 10 : -company.radius - 10)
                  const textAnchor = labelRight ? 'start' : 'end'

                  return (
                    <g
                      key={company.code}
                      className={`impact-map-node${active ? ' is-active' : ''}${selected ? ' is-selected' : ''}${peer ? ' is-peer' : ''}${muted ? ' is-muted' : ''}${dragging ? ' is-dragging' : ''}`}
                      style={{ animationDelay: `${220 + index * 55}ms` }}
                      role="button"
                      tabIndex={0}
                      aria-label={`${company.short_name} ${getToneLabel(company.tone)} ${formatScore(company.score)}`}
                      onMouseEnter={() => setHoveredCode(company.code)}
                      onFocus={() => setHoveredCode(company.code)}
                      onMouseLeave={() => { if (!draggingCode) setHoveredCode(null) }}
                      onBlur={() => setHoveredCode(null)}
                      onPointerDown={event => startNodeDrag(company, event)}
                      onPointerMove={event => moveNodeDrag(company, event)}
                      onPointerUp={endNodeDrag}
                      onPointerCancel={endNodeDrag}
                      onClick={() => setSelectedCode(company.code)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          setSelectedCode(company.code)
                        }
                      }}
                    >
                      <circle
                        cx={company.x}
                        cy={company.y}
                        r={company.radius + 7}
                        fill={color}
                        opacity={dragging ? 0.16 : active ? 0.11 : peer ? 0.08 : 0.04}
                      />
                      <circle
                        cx={company.x}
                        cy={company.y}
                        r={company.radius}
                        fill="#fff"
                        stroke={color}
                        strokeWidth={dragging ? 3 : active ? 2.6 : selected ? 2.2 : 1.7}
                        filter="url(#impact-map-node-shadow)"
                      />
                      <circle
                        cx={company.x}
                        cy={company.y}
                        r={clamp(company.radius - 8, 7, 18)}
                        fill={color}
                        opacity={active || selected ? 0.96 : 0.86}
                      />
                      <text
                        className="impact-map-node-rank"
                        x={company.x}
                        y={company.y + 4}
                        textAnchor="middle"
                      >
                        {company.rank}
                      </text>
                      <text
                        className="impact-map-node-name"
                        x={labelX}
                        y={company.y - 4}
                        textAnchor={textAnchor}
                      >
                        {truncateText(company.short_name, 7)}
                      </text>
                      <text
                        className="impact-map-node-score"
                        x={labelX}
                        y={company.y + 14}
                        textAnchor={textAnchor}
                        fill={color}
                      >
                        {formatScore(company.score)}
                      </text>
                    </g>
                  )
                })}
              </svg>

              <div className="impact-map-legend" aria-hidden="true">
                <span><i className="positive" />利好</span>
                <span><i className="negative" />利空</span>
                <span><i className="direct" />直接</span>
                <span><i className="indirect" />间接</span>
                <span><i className="industry" />同业高亮</span>
              </div>
            </div>

            <aside className="impact-map-detail">
              {selectedImpact && (
                <>
                  <div className="impact-map-selected">
                    <div className="impact-map-selected-head">
                      <div>
                        <span className="impact-map-selected-label">当前选中</span>
                        <h3>{selectedImpact.short_name}</h3>
                      </div>
                      <span className={`impact-map-score impact-map-score-${selectedImpact.tone}`}>
                        {formatScore(selectedImpact.score)}
                      </span>
                    </div>

                    <div className="impact-map-tags">
                      <span>{ringLabel(selectedImpact.ring)}</span>
                      <span>{selectedImpact.industry || '未分类'}</span>
                      <span>{getToneLabel(selectedImpact.tone)}</span>
                    </div>

                    <p>{selectedImpact.reason || '暂无更详细的冲击原因。'}</p>

                    <dl className="impact-map-metrics">
                      <div>
                        <dt>置信度</dt>
                        <dd>{formatPercent(selectedImpact.confidence)}</dd>
                      </div>
                      <div>
                        <dt>衰减系数</dt>
                        <dd>{formatPercent(selectedImpact.decay_rate)}</dd>
                      </div>
                      <div>
                        <dt>同业关联</dt>
                        <dd>{industryPeers.length}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="impact-map-ranking">
                    <div className="impact-map-section-title">
                      <span>影响排序</span>
                      <small>按绝对冲击分</small>
                    </div>
                    <div className="impact-map-list">
                      {impacts.map(company => {
                        const color = getToneColor(company.tone)
                        return (
                          <button
                            key={company.code}
                            type="button"
                            className={`impact-map-row${company.code === selectedCode ? ' is-selected' : ''}`}
                            onClick={() => setSelectedCode(company.code)}
                            onMouseEnter={() => setHoveredCode(company.code)}
                            onMouseLeave={() => setHoveredCode(null)}
                          >
                            <span className="impact-map-row-rank">{company.rank}</span>
                            <span className="impact-map-row-main">
                              <strong>{company.short_name}</strong>
                              <small>{company.industry || '未分类'} · {ringLabel(company.ring)}</small>
                            </span>
                            <span className="impact-map-row-score" style={{ color }}>
                              {formatScore(company.score)}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </>
              )}
            </aside>
          </div>
        )}
      </section>

      <style>{`
        .impact-map-overlay {
          position: fixed;
          inset: 0;
          z-index: 9999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 14px;
          background: rgba(15, 23, 42, 0.54);
        }

        .impact-map-modal {
          width: min(1120px, calc(100vw - 28px));
          max-height: min(88dvh, 760px);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          border: 1px solid rgba(255, 255, 255, 0.76);
          border-radius: 8px;
          background: #ffffff;
          box-shadow: 0 30px 90px rgba(15, 23, 42, 0.34);
          color: #111827;
          font-family: var(--font-sans);
        }

        .impact-map-header {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto 34px;
          align-items: center;
          gap: 16px;
          padding: 15px 16px 14px 18px;
          border-bottom: 1px solid #e5e7eb;
          background: rgba(255, 255, 255, 0.96);
        }

        .impact-map-title-block {
          min-width: 0;
        }

        .impact-map-kicker {
          display: flex;
          align-items: center;
          gap: 8px;
          color: #0f766e;
          font-size: 12px;
          font-weight: 700;
        }

        .impact-map-count {
          height: 19px;
          display: inline-flex;
          align-items: center;
          padding: 0 7px;
          border: 1px solid #ccfbf1;
          border-radius: 6px;
          background: #f0fdfa;
          color: #0f766e;
          font-size: 11px;
        }

        .impact-map-title-block h2 {
          margin: 5px 0 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          color: #111827;
          font-size: 15px;
          font-weight: 650;
          line-height: 1.4;
        }

        .impact-map-summary {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 8px;
          color: #6b7280;
          font-size: 12px;
          white-space: nowrap;
        }

        .impact-map-summary > span {
          height: 28px;
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 0 9px;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          background: #f9fafb;
        }

        .impact-map-summary strong {
          color: #111827;
          font-weight: 750;
        }

        .impact-map-direction {
          font-weight: 650;
        }

        .impact-map-direction-positive {
          color: ${POSITIVE};
          border-color: rgba(220, 38, 38, 0.16) !important;
          background: rgba(254, 242, 242, 0.9) !important;
        }

        .impact-map-direction-negative {
          color: ${NEGATIVE};
          border-color: rgba(5, 150, 105, 0.16) !important;
          background: rgba(236, 253, 245, 0.9) !important;
        }

        .impact-map-direction-neutral {
          color: ${NEUTRAL};
        }

        .impact-map-close {
          width: 34px;
          height: 34px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          background: #ffffff;
          color: #6b7280;
          cursor: pointer;
          transition: border-color 0.16s ease, color 0.16s ease, background 0.16s ease;
        }

        .impact-map-close:hover {
          border-color: #d1d5db;
          background: #f9fafb;
          color: #111827;
        }

        .impact-map-body {
          min-height: 0;
          display: grid;
          grid-template-columns: minmax(0, 1fr) 318px;
          flex: 1;
        }

        .impact-map-stage {
          position: relative;
          min-width: 0;
          min-height: 520px;
          overflow: hidden;
          background:
            radial-gradient(circle at 50% 48%, rgba(15, 118, 110, 0.045), transparent 35%),
            linear-gradient(180deg, #fcfdfe 0%, #f8fafc 100%);
        }

        .impact-map-svg {
          width: 100%;
          height: 100%;
          min-height: 520px;
          display: block;
          touch-action: none;
        }

        .impact-map-rings ellipse,
        .impact-map-rings line {
          fill: none;
          stroke: #d8e2ea;
          stroke-width: 1;
          opacity: 0.42;
        }

        .impact-map-rings line {
          stroke-dasharray: 2 14;
          opacity: 0.16;
        }

        .impact-map-ring-labels text {
          fill: #94a3b8;
          font-size: 12px;
          font-weight: 650;
          letter-spacing: 0;
        }

        .impact-map-edge {
          stroke-linecap: round;
          fill: none;
          mix-blend-mode: multiply;
          animation: impactMapFade 0.42s ease both;
          transition: opacity 0.18s ease, stroke-width 0.18s ease;
        }

        .impact-map-edge-halo {
          fill: none;
          stroke-linecap: round;
          stroke-linejoin: round;
          pointer-events: none;
        }

        .impact-map-edge-direct {
          stroke-dasharray: none;
        }

        .impact-map-edge-indirect {
          stroke-dasharray: 1 7;
          stroke-linecap: round;
          stroke-linejoin: round;
        }

        .impact-map-industry-edge {
          fill: none;
          stroke-width: 1.15;
          stroke-dasharray: 1 9;
          stroke-linecap: round;
          opacity: 0;
          animation: impactMapPeer 0.24s ease both;
        }

        .impact-map-hub text {
          fill: #334155;
          font-size: 12px;
          font-weight: 700;
          text-anchor: middle;
        }

        .impact-map-hub {
          cursor: grab;
          outline: none;
          touch-action: none;
        }

        .impact-map-hub.is-dragging {
          cursor: grabbing;
        }

        .impact-map-hub-pulse {
          fill: none;
          stroke: rgba(15, 118, 110, 0.18);
          stroke-width: 1.7;
          animation: impactMapPulse 3.4s ease-out infinite;
        }

        .impact-map-hub-pulse-2 {
          stroke: rgba(15, 118, 110, 0.1);
          animation-delay: 0.6s;
        }

        .impact-map-node {
          cursor: grab;
          outline: none;
          touch-action: none;
          animation: impactMapFade 0.38s ease both;
          transition: opacity 0.16s ease;
        }

        .impact-map-node.is-dragging {
          cursor: grabbing;
          opacity: 1;
        }

        .impact-map-node.is-muted {
          opacity: 0.22;
        }

        .impact-map-node.is-peer {
          opacity: 0.7;
        }

        .impact-map-node text {
          pointer-events: none;
          user-select: none;
        }

        .impact-map-node-rank {
          fill: #ffffff;
          font-size: 11px;
          font-weight: 800;
        }

        .impact-map-node-name {
          fill: #111827;
          font-size: 13px;
          font-weight: 750;
        }

        .impact-map-node-score {
          font-size: 11px;
          font-weight: 750;
        }

        .impact-map-legend {
          position: absolute;
          left: 16px;
          bottom: 14px;
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          padding: 7px 8px;
          border: 1px solid rgba(226, 232, 240, 0.92);
          border-radius: 8px;
          background: rgba(255, 255, 255, 0.84);
          color: #64748b;
          font-size: 11px;
          backdrop-filter: blur(10px);
        }

        .impact-map-legend span {
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }

        .impact-map-legend i {
          display: inline-block;
          flex: 0 0 auto;
        }

        .impact-map-legend .positive,
        .impact-map-legend .negative {
          width: 8px;
          height: 8px;
          border-radius: 50%;
        }

        .impact-map-legend .positive {
          background: ${POSITIVE};
        }

        .impact-map-legend .negative {
          background: ${NEGATIVE};
        }

        .impact-map-legend .direct,
        .impact-map-legend .indirect,
        .impact-map-legend .industry {
          width: 18px;
          height: 0;
          border-top: 2px solid #94a3b8;
        }

        .impact-map-legend .indirect,
        .impact-map-legend .industry {
          border-top-style: dashed;
        }

        .impact-map-legend .industry {
          border-color: ${INDUSTRY};
        }

        .impact-map-detail {
          min-width: 0;
          display: flex;
          flex-direction: column;
          border-left: 1px solid #e5e7eb;
          background: #ffffff;
        }

        .impact-map-selected {
          padding: 17px 16px 15px;
          border-bottom: 1px solid #e5e7eb;
        }

        .impact-map-selected-head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
        }

        .impact-map-selected-label {
          display: block;
          margin-bottom: 4px;
          color: #94a3b8;
          font-size: 11px;
          font-weight: 650;
        }

        .impact-map-selected h3 {
          margin: 0;
          color: #111827;
          font-size: 19px;
          font-weight: 760;
          line-height: 1.25;
        }

        .impact-map-score {
          flex: 0 0 auto;
          min-width: 64px;
          height: 32px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 8px;
          font-size: 14px;
          font-weight: 800;
        }

        .impact-map-score-positive {
          background: #fef2f2;
          color: ${POSITIVE};
        }

        .impact-map-score-negative {
          background: #ecfdf5;
          color: ${NEGATIVE};
        }

        .impact-map-score-neutral {
          background: #f1f5f9;
          color: ${NEUTRAL};
        }

        .impact-map-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          margin-top: 11px;
        }

        .impact-map-tags span {
          max-width: 100%;
          min-height: 23px;
          display: inline-flex;
          align-items: center;
          padding: 0 8px;
          border: 1px solid #e5e7eb;
          border-radius: 7px;
          background: #f9fafb;
          color: #475569;
          font-size: 11px;
          font-weight: 650;
        }

        .impact-map-selected p {
          margin: 13px 0 0;
          color: #374151;
          font-size: 13px;
          line-height: 1.72;
        }

        .impact-map-metrics {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 8px;
          margin: 14px 0 0;
        }

        .impact-map-metrics div {
          min-width: 0;
          padding: 8px;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          background: #fbfcfd;
        }

        .impact-map-metrics dt {
          margin: 0 0 4px;
          color: #94a3b8;
          font-size: 10px;
          font-weight: 650;
        }

        .impact-map-metrics dd {
          margin: 0;
          color: #111827;
          font-size: 13px;
          font-weight: 750;
        }

        .impact-map-ranking {
          min-height: 0;
          display: flex;
          flex: 1;
          flex-direction: column;
          padding: 14px 10px 10px;
        }

        .impact-map-section-title {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 0 6px 9px;
          color: #111827;
          font-size: 13px;
          font-weight: 760;
        }

        .impact-map-section-title small {
          color: #94a3b8;
          font-size: 11px;
          font-weight: 600;
        }

        .impact-map-list {
          min-height: 0;
          display: flex;
          flex: 1;
          flex-direction: column;
          gap: 5px;
          overflow: auto;
          padding-right: 2px;
        }

        .impact-map-row {
          width: 100%;
          min-height: 50px;
          display: grid;
          grid-template-columns: 27px minmax(0, 1fr) auto;
          align-items: center;
          gap: 8px;
          padding: 7px 8px;
          border: 1px solid transparent;
          border-radius: 8px;
          background: transparent;
          color: #111827;
          text-align: left;
          cursor: pointer;
          transition: border-color 0.16s ease, background 0.16s ease;
        }

        .impact-map-row:hover,
        .impact-map-row.is-selected {
          border-color: #dbeafe;
          background: #f8fbff;
        }

        .impact-map-row-rank {
          width: 25px;
          height: 25px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 7px;
          background: #f1f5f9;
          color: #64748b;
          font-size: 11px;
          font-weight: 800;
        }

        .impact-map-row-main {
          min-width: 0;
          display: block;
        }

        .impact-map-row-main strong,
        .impact-map-row-main small {
          display: block;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .impact-map-row-main strong {
          color: #111827;
          font-size: 13px;
          font-weight: 720;
        }

        .impact-map-row-main small {
          margin-top: 3px;
          color: #94a3b8;
          font-size: 11px;
          font-weight: 600;
        }

        .impact-map-row-score {
          font-size: 12px;
          font-weight: 820;
          font-variant-numeric: tabular-nums;
        }

        .impact-map-empty {
          min-height: 360px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 10px;
          color: #94a3b8;
          font-size: 13px;
        }

        @keyframes impactMapFade {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes impactMapPeer {
          from { opacity: 0; }
          to { opacity: 0.58; }
        }

        @keyframes impactMapPulse {
          0% { stroke-width: 1.7; opacity: 0.52; }
          72% { stroke-width: 0.55; opacity: 0; }
          100% { stroke-width: 0.55; opacity: 0; }
        }

        @media (max-width: 900px) {
          .impact-map-modal {
            max-height: 92dvh;
          }

          .impact-map-header {
            grid-template-columns: minmax(0, 1fr) 34px;
          }

          .impact-map-summary {
            grid-column: 1 / -1;
            grid-row: 2;
            justify-content: flex-start;
            overflow-x: auto;
            padding-bottom: 1px;
          }

          .impact-map-body {
            display: block;
            overflow: auto;
          }

          .impact-map-stage {
            min-height: 430px;
            border-bottom: 1px solid #e5e7eb;
          }

          .impact-map-svg {
            min-height: 430px;
          }

          .impact-map-detail {
            border-left: 0;
          }

          .impact-map-list {
            max-height: 310px;
          }
        }

        @media (max-width: 520px) {
          .impact-map-overlay {
            padding: 8px;
            align-items: flex-start;
          }

          .impact-map-modal {
            width: calc(100vw - 16px);
            max-height: calc(100dvh - 16px);
          }

          .impact-map-header {
            gap: 10px;
            padding: 12px;
          }

          .impact-map-title-block h2 {
            font-size: 14px;
          }

          .impact-map-summary {
            gap: 6px;
            font-size: 11px;
          }

          .impact-map-summary > span {
            height: 26px;
            padding: 0 8px;
          }

          .impact-map-stage {
            min-height: 360px;
          }

          .impact-map-svg {
            min-height: 360px;
          }

          .impact-map-node-name {
            font-size: 12px;
          }

          .impact-map-node-score {
            font-size: 10px;
          }

          .impact-map-ring-labels,
          .impact-map-legend {
            display: none;
          }

          .impact-map-selected {
            padding: 14px 12px;
          }

          .impact-map-metrics {
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 6px;
          }

          .impact-map-ranking {
            padding: 12px 8px 8px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .impact-map-edge,
          .impact-map-node,
          .impact-map-industry-edge,
          .impact-map-hub-pulse {
            animation: none;
          }
        }
      `}</style>
    </div>
  )
}
