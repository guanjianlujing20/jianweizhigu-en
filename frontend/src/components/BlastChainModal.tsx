import { useEffect, useRef } from 'react'
import gsap from 'gsap'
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
    const maxR = Math.min(w, h) / 2 - 80
    const innerR = maxR * 0.5
    const outerR = maxR * 0.75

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
      const reason = c.reason?.slice(0, 4) || ''
      lbl.textContent = reason
      lbl.style.cssText = `position:absolute;z-index:15;font-size:10px;color:${color};white-space:nowrap;pointer-events:none;opacity:0;left:${(CX + c.x) / 2}px;top:${(CY + c.y) / 2}px;`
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
      lbl.style.cssText = `position:absolute;z-index:15;font-size:9px;color:${r.color};pointer-events:none;opacity:0;left:${(a.x + b.x) / 2}px;top:${(a.y + b.y) / 2}px;`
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
      shell.style.cssText = 'display:flex;align-items:center;gap:8px;padding:6px 10px;background:#fff;border-radius:0;'
      const badge = document.createElement('div')
      badge.style.cssText = `width:32px;height:32px;border-radius:50%;background:${color};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;color:#fff;flex-shrink:0;`
      badge.textContent = `${sign}${Math.abs(score).toFixed(1)}`
      const labelWrap = document.createElement('div')
      const label = document.createElement('div')
      label.style.cssText = 'font-size:12px;font-weight:600;color:#1f2937;'
      label.textContent = c.short_name
      labelWrap.appendChild(label)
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
      centerRef.current.style.left = (CX - 24) + 'px'
      centerRef.current.style.top = (CY - 24) + 'px'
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
          centerDragEl.style.left = (nx - 24) + 'px'
          centerDragEl.style.top = (ny - 24) + 'px'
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
        background: 'rgba(0,0,0,0.5)', display: open ? 'flex' : 'none',
        alignItems: 'center', justifyContent: 'center',
      }}
      onClick={(e) => { if (e.target === overlayRef.current) onClose() }}
      onKeyDown={(e) => { if (e.key === 'Escape') onClose() }}
      tabIndex={0}
    >
      <div ref={innerRef} style={{
        position: 'relative', width: '90vw', maxWidth: 780,
        height: '90vh', maxHeight: 620,
        background: '#fff', borderRadius: 16, overflow: 'hidden',
      }}>
        {/* info bar */}
        <div style={{
          position: 'absolute', top: 14, left: '50%', transform: 'translateX(-50%)',
          zIndex: 30, background: '#fff', padding: '6px 14px', borderRadius: 20,
          border: '1px solid #eee', fontSize: 13, color: '#888', whiteSpace: 'nowrap',
          display: 'flex', gap: 8, alignItems: 'center', maxWidth: '85%',
        }}>
          <span style={{ background: '#f0f0f0', padding: '2px 8px', borderRadius: 10, fontSize: 11 }}>
            💥 新闻
          </span>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 350 }}>
            {title}
          </span>
          <span style={{ color: '#ddd' }}>|</span>
          <span>冲击 <strong>{companies.length}</strong> 家</span>
        </div>

        {/* close button */}
        <button
          onClick={onClose}
          style={{
            position: 'absolute', top: 12, right: 16, zIndex: 30,
            background: 'none', border: 'none', fontSize: 24, color: '#999',
            cursor: 'pointer', lineHeight: 1, padding: 4,
          }}
        >
          ✕
        </button>

        {/* legend */}
        <div style={{
          position: 'absolute', top: 14, right: 50, zIndex: 30,
          fontSize: 11, color: '#999', display: 'flex', flexDirection: 'column', gap: 5,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#dc2626' }}></div>利好
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#059669' }}></div>利空
          </div>
        </div>

        <svg ref={svgRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />

        {/* shockwave rings */}
        <div className="blast-sw" style={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
          width: 200, height: 200, borderRadius: '50%', border: '1px solid rgba(0,0,0,0.04)',
          pointerEvents: 'none', zIndex: 1,
        }}></div>
        <div className="blast-sw" style={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
          width: 360, height: 360, borderRadius: '50%', border: '1px solid rgba(0,0,0,0.025)',
          pointerEvents: 'none', zIndex: 1,
        }}></div>
        <div className="blast-sw" style={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
          width: 540, height: 540, borderRadius: '50%', border: '1px solid rgba(0,0,0,0.015)',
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
            width: 48, height: 48, borderRadius: '50%',
            background: 'radial-gradient(circle at 35% 35%, #5a5a6e, #2d2d3f)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto', position: 'relative',
            boxShadow: '0 4px 16px rgba(0,0,0,0.15), inset 0 -2px 6px rgba(0,0,0,0.2)',
          }}>
            <div className="blast-ripple" style={{
              position: 'absolute', inset: -4, borderRadius: '50%',
              border: '2px solid rgba(100,140,200,0.15)', pointerEvents: 'none',
            }}></div>
            <div className="blast-ripple" style={{
              position: 'absolute', inset: -12, borderRadius: '50%',
              border: '1.5px solid rgba(100,140,200,0.15)', pointerEvents: 'none',
            }}></div>
            <div className="blast-ripple" style={{
              position: 'absolute', inset: -22, borderRadius: '50%',
              border: '1px solid rgba(100,140,200,0.15)', pointerEvents: 'none',
            }}></div>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1.5">
              <circle cx="12" cy="12" r="4" fill="rgba(255,255,255,0.08)"/>
              <path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>
            </svg>
          </div>
        </div>

        {/* tooltip */}
        <div ref={tipRef} style={{
          position: 'absolute', zIndex: 30, background: 'rgba(0,0,0,0.8)',
          color: '#fff', padding: '6px 12px', borderRadius: 8, fontSize: 11,
          pointerEvents: 'none', opacity: 0, transition: 'opacity 0.15s',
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
