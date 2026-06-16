import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { Network, X } from 'lucide-react'
import type { CompanyImpact } from '@/api'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  companies: CompanyImpact[]
}

const CX = 350, CY = 280

export default function BlastChainModal({ open, onClose, title, companies }: Props) {
const overlayRef = useRef<HTMLDivElement>(null)
const svgRef = useRef<SVGSVGElement>(null)
const centerRef = useRef<HTMLDivElement>(null)
const tipRef = useRef<HTMLDivElement>(null)
const innerRef = useRef<HTMLDivElement>(null)
const tlRef = useRef<gsap.core.Timeline | null>(null)
const posRef = useRef<any[]>([])
const drawRef = useRef<{ line: SVGLineElement; x2: number; y2: number }[]>([])
const elblRef = useRef<HTMLDivElement[]>([])
const nodeElsRef = useRef<HTMLDivElement[]>([])
const relsRef = useRef<{ from: number; to: number }[]>([])
const rllnRef = useRef<SVGLineElement[]>([])
const rllbRef = useRef<HTMLDivElement[]>([])
const centerPosRef = useRef<{ x: number; y: number }>({ x: CX, y: CY })

  useEffect(() => {
    if (!open || !svgRef.current || !innerRef.current) return

    const inner = innerRef.current
    const w = inner.clientWidth
    const h = inner.clientHeight
    const CX = w / 2
    const CY = h / 2
    const compactMap = w < 520
    const maxR = Math.max(compactMap ? 64 : 120, Math.min(w, h) / 2 - (compactMap ? 56 : 80))
    const innerR = maxR * (compactMap ? 0.46 : 0.5)
    const outerR = maxR * (compactMap ? 0.68 : 0.75)

    const svg = svgRef.current!
    const tip = tipRef.current!
    const box = inner
    const cleanupFns: Array<() => void> = []
    let timeline: gsap.core.Timeline | null = null

    const removeDynamicElements = () => {
      svg.innerHTML = ''
      box.querySelectorAll('.blast-node, .blast-eline, .blast-rlabel, .blast-rline').forEach((el: Element) => el.remove())
    }

    const cleanup = () => {
      if (timeline) timeline.kill()
      if (tlRef.current === timeline) tlRef.current = null
      cleanupFns.forEach(fn => fn())
      removeDynamicElements()
      tip.style.opacity = '0'
      tip.textContent = ''
      posRef.current = []
      drawRef.current = []
      elblRef.current = []
      nodeElsRef.current = []
      relsRef.current = []
      rllnRef.current = []
      rllbRef.current = []
      centerRef.current?.querySelectorAll('.blast-ripple').forEach((el: Element) => el.classList.remove('animating'))
    }

    // clear previous
    removeDynamicElements()
    if (centerRef.current) centerRef.current.style.opacity = '0'
    box.querySelectorAll('.blast-sw').forEach((el: Element) => (el as HTMLElement).style.opacity = '0.5')

    // ── data ──
    const N = companies.length
    if (N === 0) return cleanup

    const innerCos = companies.filter(c => c.is_direct)
    const outerCos = companies.filter(c => !c.is_direct)
    const sorted = [...innerCos, ...outerCos]

    let innerIdx = 0, outerIdx = 0
    const positioned = companies.map(c => {
      const isIn = c.is_direct
      const idx = isIn ? innerIdx++ : outerIdx++
      const total = isIn ? innerCos.length : outerCos.length
      const angle = -Math.PI / 2 + (2 * Math.PI * idx) / Math.max(total, 1)
      const r = isIn ? innerR : outerR
      return { ...c, x: CX + r * Math.cos(angle), y: CY + r * Math.sin(angle), angle }
    })

    const byId: Record<string, typeof positioned[0]> = {}
    positioned.forEach(c => { byId[c.code] = c })

    // ── SVG lines ──
    const ns = 'http://www.w3.org/2000/svg'

    // relation edges (company → company same industry)
    const rels: { from: number; to: number; label: string; color: string }[] = []
    for (let i = 0; i < positioned.length; i++) {
      for (let j = i + 1; j < positioned.length; j++) {
        if (positioned[i].industry === positioned[j].industry) {
          rels.push({ from: i, to: j, label: '同业', color: '#e67e22' })
        }
      }
    }

    const drawnLines: { line: SVGLineElement; x2: number; y2: number }[] = []
    const edgeLabels: HTMLDivElement[] = []
    const relLineEls: SVGLineElement[] = []
    const relLabels: HTMLDivElement[] = []

    // main lines (center → company)
    positioned.forEach(c => {
      const line = document.createElementNS(ns, 'line')
      const score = c.score ?? 0
      const color = score > 0 ? '#dc2626' : '#059669'
      line.setAttribute('x1', String(CX))
      line.setAttribute('y1', String(CY))
      line.setAttribute('x2', String(CX))
      line.setAttribute('y2', String(CY))
      line.setAttribute('stroke', color)
      line.setAttribute('stroke-width', c.is_direct ? '2.5' : '1.5')
      line.setAttribute('stroke-linecap', 'round')
      line.setAttribute('opacity', '0')
      svg.appendChild(line)

      drawnLines.push({ line, x2: c.x, y2: c.y })

      // edge label
      const lbl = document.createElement('div')
      lbl.className = 'blast-eline'
      lbl.textContent = c.is_direct ? '直接' : '间接'
      lbl.style.cssText = `position:absolute;z-index:15;font-size:10px;font-weight:600;color:${color};background:#fff;border:1px solid ${color}22;border-radius:6px;padding:1px 5px;white-space:nowrap;pointer-events:none;opacity:0;left:${(CX + c.x) / 2}px;top:${(CY + c.y) / 2}px;box-shadow:0 1px 4px rgba(15,23,42,0.05);`
      box.appendChild(lbl)
      edgeLabels.push(lbl)

      // tooltip
      const onLineEnter = () => {
        tip.textContent = c.reason || ''
        tip.style.opacity = '1'
      }
      const onLineMove = (e: MouseEvent) => {
        const rect = box.getBoundingClientRect()
        tip.style.left = (e.clientX - rect.left + 12) + 'px'
        tip.style.top = (e.clientY - rect.top - 10) + 'px'
      }
      const onLineLeave = () => { tip.style.opacity = '0' }
      line.addEventListener('mouseenter', onLineEnter)
      line.addEventListener('mousemove', onLineMove)
      line.addEventListener('mouseleave', onLineLeave)
      cleanupFns.push(() => {
        line.removeEventListener('mouseenter', onLineEnter)
        line.removeEventListener('mousemove', onLineMove)
        line.removeEventListener('mouseleave', onLineLeave)
      })
    })

    // relation lines
    rels.forEach(r => {
      const a = positioned[r.from]
      const b = positioned[r.to]
      const line = document.createElementNS(ns, 'line')
      line.setAttribute('class', 'blast-rline')
      line.setAttribute('x1', String(a.x))
      line.setAttribute('y1', String(a.y))
      line.setAttribute('x2', String(b.x))
      line.setAttribute('y2', String(b.y))
      line.setAttribute('stroke', r.color)
      line.setAttribute('stroke-width', '1')
      line.setAttribute('stroke-dasharray', '4,3')
      line.setAttribute('opacity', '0')
      svg.appendChild(line)
      relLineEls.push(line)

      const lbl = document.createElement('div')
      lbl.className = 'blast-rlabel'
      lbl.textContent = r.label
      lbl.style.cssText = `position:absolute;z-index:15;font-size:9px;font-weight:600;color:${r.color};background:#fff;border:1px solid rgba(234,88,12,0.18);border-radius:6px;padding:1px 5px;pointer-events:none;opacity:0;left:${(a.x + b.x) / 2}px;top:${(a.y + b.y) / 2}px;`
      box.appendChild(lbl)
      relLabels.push(lbl)
    })

    // ── company nodes ──
    const nodeEls: HTMLDivElement[] = []
    positioned.forEach(c => {
      const score = c.score ?? 0
      const color = score > 0 ? '#dc2626' : '#059669'
      const el = document.createElement('div')
      el.className = 'blast-node'
      el.style.cssText = `position:absolute;z-index:10;opacity:0;cursor:grab;left:${c.x - 28}px;top:${c.y - 28}px;`
      const sign = score > 0 ? '+' : ''
      const shell = document.createElement('div')
      shell.style.cssText = `display:flex;align-items:center;gap:${compactMap ? 6 : 8}px;min-width:${compactMap ? 104 : 126}px;max-width:${compactMap ? 132 : 172}px;padding:${compactMap ? '7px 8px' : '8px 10px'};background:#fff;border:1px solid ${color}22;border-radius:8px;box-shadow:0 10px 24px rgba(15,23,42,0.08);`
      const badge = document.createElement('div')
      const badgeSize = Math.max(compactMap ? 28 : 30, Math.min(compactMap ? 34 : 42, 30 + Math.abs(score) * 10))
      badge.style.cssText = `width:${badgeSize}px;height:${badgeSize}px;border-radius:50%;background:${color};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:${compactMap ? 10 : 11}px;color:#fff;flex-shrink:0;box-shadow:0 0 0 4px ${color}12;`
      badge.textContent = `${sign}${score.toFixed(1)}`
      const labelWrap = document.createElement('div')
      labelWrap.style.cssText = 'min-width:0;'
      const label = document.createElement('div')
      label.style.cssText = `font-size:${compactMap ? 11 : 12}px;font-weight:700;color:#111827;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`
      label.textContent = c.short_name
      const meta = document.createElement('div')
      meta.style.cssText = `margin-top:2px;font-size:${compactMap ? 9 : 10}px;color:#9ca3af;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`
      meta.textContent = `${c.is_direct ? '直接影响' : '间接影响'} · ${c.industry || '未分类'}`
      labelWrap.appendChild(label)
      labelWrap.appendChild(meta)
      shell.appendChild(badge)
      shell.appendChild(labelWrap)
      el.appendChild(shell)
      const nodeIdx = nodeEls.length
      const onNodePointerDown = (ev: PointerEvent) => {
        ev.preventDefault()
        ev.stopPropagation()
        const boxEl = innerRef.current
        if (!boxEl) return
        const startX = ev.clientX
        const startY = ev.clientY
        const idx = nodeIdx
        const orig = posRef.current[idx]
        if (!orig) return
        const origX = orig.x
        const origY = orig.y
        let moved = false
        const onMove = (me: PointerEvent) => {
          moved = true
          const dx = me.clientX - startX
          const dy = me.clientY - startY
          const nx = origX + dx
          const ny = origY + dy
          posRef.current[idx].x = nx
          posRef.current[idx].y = ny
          el.style.left = (nx - 28) + 'px'
          el.style.top = (ny - 28) + 'px'
          // update main line
          const d = drawRef.current[idx]
          if (d) {
            d.line.setAttribute('x2', String(nx))
            d.line.setAttribute('y2', String(ny))
            d.x2 = nx; d.y2 = ny
          }
          // update edge label (midpoint of center→node)
          const lbl = elblRef.current[idx]
          if (lbl) {
            const cx = boxEl.clientWidth / 2
            const cy = boxEl.clientHeight / 2
            lbl.style.left = ((cx + nx) / 2) + 'px'
            lbl.style.top = ((cy + ny) / 2) + 'px'
          }
          // update relation lines connected to this node
          relsRef.current.forEach((r, ri) => {
            if (r.from === idx || r.to === idx) {
              const a = posRef.current[r.from]
              const b = posRef.current[r.to]
              const rl = rllnRef.current[ri]
              if (rl) {
                rl.setAttribute('x1', String(a.x))
                rl.setAttribute('y1', String(a.y))
                rl.setAttribute('x2', String(b.x))
                rl.setAttribute('y2', String(b.y))
              }
              const rlb = rllbRef.current[ri]
              if (rlb) {
                rlb.style.left = ((a.x + b.x) / 2) + 'px'
                rlb.style.top = ((a.y + b.y) / 2) + 'px'
              }
            }
          })
        }
        const removeDocumentListeners = () => {
          document.removeEventListener('pointermove', onMove)
          document.removeEventListener('pointerup', onUp)
        }
        const onUp = () => {
          removeDocumentListeners()
        }
        document.addEventListener('pointermove', onMove)
        document.addEventListener('pointerup', onUp, { once: true })
        cleanupFns.push(removeDocumentListeners)
      }
      el.addEventListener('pointerdown', onNodePointerDown)
      cleanupFns.push(() => el.removeEventListener('pointerdown', onNodePointerDown))
      box.appendChild(el)
      nodeEls.push(el)
    })

    // store references for drag
    posRef.current = positioned
    drawRef.current = drawnLines
    elblRef.current = edgeLabels
    nodeElsRef.current = nodeEls
    relsRef.current = rels
    rllnRef.current = relLineEls
    rllbRef.current = relLabels

    // ── center node ──
    if (centerRef.current) {
      centerPosRef.current.x = CX
      centerPosRef.current.y = CY
      centerRef.current.style.left = (CX - 28) + 'px'
      centerRef.current.style.top = (CY - 28) + 'px'
      centerRef.current.querySelector('.blast-ripple')?.classList.remove('animating')

      // center node drag
      const centerDragEl = centerRef.current
      const onCenterPointerDown = (ev: PointerEvent) => {
        ev.preventDefault()
        ev.stopPropagation()
        const boxEl = innerRef.current
        if (!boxEl) return
        const startX = ev.clientX
        const startY = ev.clientY
        const origX = centerPosRef.current.x
        const origY = centerPosRef.current.y
        const swEls = boxEl.querySelectorAll('.blast-sw')
        const onMove = (me: PointerEvent) => {
          const dx = me.clientX - startX
          const dy = me.clientY - startY
          const nx = origX + dx
          const ny = origY + dy
          centerPosRef.current.x = nx
          centerPosRef.current.y = ny
          centerDragEl.style.left = (nx - 28) + 'px'
          centerDragEl.style.top = (ny - 28) + 'px'
          // update all main lines x1/y1
          drawRef.current.forEach(d => {
            d.line.setAttribute('x1', String(nx))
            d.line.setAttribute('y1', String(ny))
          })
          // update all edge labels
          elblRef.current.forEach((lbl, i) => {
            const c = posRef.current[i]
            if (c && lbl) {
              lbl.style.left = ((nx + c.x) / 2) + 'px'
              lbl.style.top = ((ny + c.y) / 2) + 'px'
            }
          })
          // update shockwave rings
          swEls.forEach((sw: Element) => {
            const swEl = sw as HTMLElement
            swEl.style.transform = 'none'
            swEl.style.left = (nx - swEl.offsetWidth / 2) + 'px'
            swEl.style.top = (ny - swEl.offsetHeight / 2) + 'px'
          })
        }
        const removeDocumentListeners = () => {
          document.removeEventListener('pointermove', onMove)
          document.removeEventListener('pointerup', onUp)
        }
        const onUp = () => {
          removeDocumentListeners()
        }
        document.addEventListener('pointermove', onMove)
        document.addEventListener('pointerup', onUp, { once: true })
        cleanupFns.push(removeDocumentListeners)
      }
      centerDragEl.addEventListener('pointerdown', onCenterPointerDown)
      cleanupFns.push(() => centerDragEl.removeEventListener('pointerdown', onCenterPointerDown))
    }

    // ── GSAP animation ──
    if (tlRef.current) tlRef.current.kill()

    const tl = gsap.timeline({ paused: true })
    timeline = tl
    tlRef.current = tl

    // reset
    gsap.set(nodeEls, { opacity: 0, scale: 0.8 })
    gsap.set(edgeLabels, { opacity: 0 })
    gsap.set(relLabels, { opacity: 0 })
    gsap.set(relLineEls, { opacity: 0 })
    drawnLines.forEach(d => { gsap.set(d.line, { attr: { x2: CX, y2: CY }, opacity: 0 }) })
    box.querySelectorAll('.blast-sw').forEach((el: Element) => {
      gsap.set(el, { scale: 0.3, opacity: 0.5 })
    })
    if (centerRef.current) gsap.set(centerRef.current, { scale: 0, opacity: 0 })

    // shockwaves
    const sw = box.querySelectorAll('.blast-sw')
    if (sw[0]) tl.to(sw[0], { scale: 1, opacity: 0, duration: 0.6, ease: 'power2.out' }, 0)
    if (sw[1]) tl.to(sw[1], { scale: 1, opacity: 0, duration: 0.8, ease: 'power2.out' }, 0.05)
    if (sw[2]) tl.to(sw[2], { scale: 1, opacity: 0, duration: 1.0, ease: 'power2.out' }, 0.1)

    // center
    if (centerRef.current) {
      tl.fromTo(centerRef.current, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(2.5)' }, 0.2)
      tl.add('ripple')
      tl.add(() => {
        const ripple = centerRef.current?.querySelector('.blast-ripple')
        if (ripple) ripple.classList.add('animating')
      }, 'ripple+=0.1')
    }

    // main lines draw
    const perDelay = 0.12
    positioned.forEach((c, i) => {
      const delay = 0.4 + i * perDelay
      const d = drawnLines[i]
      if (d) {
        tl.to(d.line, { attr: { x2: d.x2, y2: d.y2 }, duration: 0.3, ease: 'power2.out', opacity: c.is_direct ? 0.7 : 0.4 }, delay)
      }
      tl.to(nodeEls[i], { opacity: 1, scale: 1, duration: 0.35, ease: 'power3.out' }, delay + 0.05)
      tl.to(edgeLabels[i], { opacity: 1, duration: 0.2, ease: 'power2.out' }, delay + 0.15)
    })

    // relation edges
    const relStart = 0.4 + positioned.length * perDelay + 0.3
    rels.forEach((_, i) => {
      tl.to(relLineEls[i], { opacity: 0.4, duration: 0.25, ease: 'power2.out' }, relStart + i * 0.15)
      tl.to(relLabels[i], { opacity: 1, duration: 0.2 }, relStart + i * 0.15 + 0.1)
    })

    tl.play()
    return cleanup
  }, [open, companies, title])

  return (
    <div
      ref={overlayRef}
      className="blast-overlay"
      style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        background: 'rgba(15,23,42,0.58)', display: open ? 'flex' : 'none',
        alignItems: 'center', justifyContent: 'center',
        padding: 14,
      }}
      onClick={(e) => { if (e.target === overlayRef.current) onClose() }}
      onKeyDown={(e) => { if (e.key === 'Escape') onClose() }}
      tabIndex={0}
    >
      <div ref={innerRef} style={{
        position: 'relative', width: '100%', maxWidth: 1040,
        height: 'min(88dvh, 720px)',
        background: '#f8fafc',
        backgroundImage: 'linear-gradient(#e5e7eb 1px, transparent 1px), linear-gradient(90deg, #e5e7eb 1px, transparent 1px)',
        backgroundSize: '28px 28px',
        borderRadius: 12,
        border: '1px solid rgba(255,255,255,0.7)',
        boxShadow: '0 24px 80px rgba(15,23,42,0.35)',
        overflow: 'hidden',
      }}>
        {/* info bar */}
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0,
          zIndex: 30, background: 'rgba(255,255,255,0.94)', padding: '14px 18px',
          borderBottom: '1px solid #e5e7eb',
          display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 16, alignItems: 'center',
          backdropFilter: 'blur(10px)',
        }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <Network size={16} color="#111827" />
              <span style={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>影响地图</span>
              <span style={{ height: 18, padding: '0 7px', borderRadius: 6, background: '#f3f4f6', color: '#6b7280', fontSize: 11, lineHeight: '18px' }}>
                {companies.length} 家
              </span>
            </div>
            <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13, color: '#4b5563' }}>
              {title}
            </div>
          </div>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10, paddingRight: 40, flexWrap: 'wrap',
            fontSize: 11, color: '#6b7280',
          }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#dc2626' }} />利好
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#059669' }} />利空
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 14, height: 0, borderTop: '1px dashed #ea580c' }} />同业
            </span>
          </div>
        </div>

        {/* close button */}
        <button
          type="button"
          aria-label="关闭"
          onClick={onClose}
          style={{
            position: 'absolute', top: 12, right: 14, zIndex: 40,
            width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, color: '#6b7280',
            cursor: 'pointer', padding: 0,
          }}
        >
          <X size={16} />
        </button>

        <svg ref={svgRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />

        {/* shockwave rings */}
        <div className="blast-sw" style={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
          width: 200, height: 200, borderRadius: '50%', border: '1px solid rgba(37,99,235,0.12)',
          pointerEvents: 'none', zIndex: 1,
        }}></div>
        <div className="blast-sw" style={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
          width: 360, height: 360, borderRadius: '50%', border: '1px solid rgba(37,99,235,0.09)',
          pointerEvents: 'none', zIndex: 1,
        }}></div>
        <div className="blast-sw" style={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
          width: 540, height: 540, borderRadius: '50%', border: '1px solid rgba(37,99,235,0.06)',
          pointerEvents: 'none', zIndex: 1,
        }}></div>

        {/* center node */}
        <div
          ref={centerRef}
          style={{
            position: 'absolute', zIndex: 20, cursor: 'grab',
            textAlign: 'center', opacity: 0,
          }}
        >
          <div style={{
            width: 56, height: 56, borderRadius: 14,
            background: '#111827',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto', position: 'relative',
            boxShadow: '0 14px 34px rgba(15,23,42,0.28), inset 0 1px 0 rgba(255,255,255,0.12)',
          }}>
            <div className="blast-ripple" style={{
              position: 'absolute', inset: -8, borderRadius: 18,
              border: '2px solid rgba(37,99,235,0.16)', pointerEvents: 'none',
            }}></div>
            <div className="blast-ripple" style={{
              position: 'absolute', inset: -18, borderRadius: 24,
              border: '1.5px solid rgba(37,99,235,0.14)', pointerEvents: 'none',
            }}></div>
            <div className="blast-ripple" style={{
              position: 'absolute', inset: -30, borderRadius: 32,
              border: '1px solid rgba(37,99,235,0.12)', pointerEvents: 'none',
            }}></div>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.82)" strokeWidth="1.7">
              <circle cx="12" cy="12" r="4" fill="rgba(255,255,255,0.08)"/>
              <path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>
            </svg>
          </div>
        </div>

        {/* tooltip */}
        <div ref={tipRef} style={{
          position: 'absolute', zIndex: 50, background: '#111827',
          color: '#fff', padding: '7px 11px', borderRadius: 8, fontSize: 11,
          maxWidth: 280, lineHeight: 1.5,
          pointerEvents: 'none', opacity: 0, transition: 'opacity 0.15s',
          boxShadow: '0 12px 28px rgba(15,23,42,0.24)',
        }}></div>
      </div>

      <style>{`
        .blast-ripple.animating {
          animation: blastExpand 1.2s ease-out infinite;
        }
        .blast-ripple.animating:nth-child(2) { animation-delay: 0.15s; }
        .blast-ripple.animating:nth-child(3) { animation-delay: 0.35s; }
        @keyframes blastExpand {
          0%   { transform: scale(0.5); opacity: 0.5; }
          100% { transform: scale(1); opacity: 0; }
        }
      `}</style>
    </div>
  )
}
