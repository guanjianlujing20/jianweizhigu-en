import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import type { CompanyImpact } from '@/api'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  companies: CompanyImpact[]
}

export default function BlastChainModal({ open, onClose, title, companies }: Props) {
  const overlayRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const centerRef = useRef<HTMLDivElement>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const tlRef = useRef<gsap.core.Timeline | null>(null)

  // hold mutable refs so drag handlers see latest values
  const CXRef = useRef(0)
  const CYRef = useRef(0)
  const positionedRef = useRef<(CompanyImpact & { x: number; y: number; angle: number })[]>([])
  const drawnLinesRef = useRef<{ line: SVGLineElement; x2: number; y2: number }[]>([])
  const edgeLabelsRef = useRef<HTMLDivElement[]>([])
  const nodeElsRef = useRef<HTMLDivElement[]>([])
  const relLineElsRef = useRef<SVGLineElement[]>([])
  const relLabelsRef = useRef<HTMLDivElement[]>([])
  const relsRef = useRef<{ from: number; to: number; label: string; color: string }[]>([])

  useEffect(() => {
    if (!open || !svgRef.current || !innerRef.current) return

    const inner = innerRef.current
    const w = inner.clientWidth
    const h = inner.clientHeight
    const CX = w / 2
    const CY = h / 2
    CXRef.current = CX
    CYRef.current = CY
    const maxR = Math.min(w, h) / 2 - 80
    const innerR = maxR * 0.5
    const outerR = maxR * 0.75

    const svg = svgRef.current!
    const box = inner

    // clear previous
    svg.innerHTML = ''
    const existingNodes = box.querySelectorAll('.blast-node')
    const existingLabels = box.querySelectorAll('.blast-eline, .blast-rlabel')
    existingNodes.forEach((el: Element) => el.remove())
    existingLabels.forEach((el: Element) => el.remove())
    centerRef.current!.style.opacity = '0'
    box.querySelectorAll('.blast-sw').forEach((el: Element) => (el as HTMLElement).style.opacity = '0.5')

    // ── data ──
    const N = companies.length
    if (N === 0) return

    const innerCos = companies.filter(c => c.is_direct)
    const outerCos = companies.filter(c => !c.is_direct)

    let innerIdx = 0, outerIdx = 0
    const positioned = companies.map(c => {
      const isIn = c.is_direct
      const idx = isIn ? innerIdx++ : outerIdx++
      const total = isIn ? innerCos.length : outerCos.length
      const angle = -Math.PI / 2 + (2 * Math.PI * idx) / Math.max(total, 1)
      const r = isIn ? innerR : outerR
      return { ...c, x: CX + r * Math.cos(angle), y: CY + r * Math.sin(angle), angle }
    })
    positionedRef.current = positioned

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
    relsRef.current = rels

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

      // edge label at midpoint
      const lbl = document.createElement('div')
      lbl.className = 'blast-eline'
      const reason = c.reason?.slice(0, 4) || ''
      lbl.textContent = reason
      const mx = (CX + c.x) / 2
      const my = (CY + c.y) / 2
      lbl.style.cssText = `position:absolute;z-index:15;font-size:10px;color:${color};white-space:nowrap;pointer-events:none;opacity:0;left:${mx - reason.length * 3.5}px;top:${my - 7}px;`
      box.appendChild(lbl)
      edgeLabels.push(lbl)

      // tooltip
      line.addEventListener('mouseenter', () => {
        tipRef.current!.textContent = c.reason || ''
        tipRef.current!.style.opacity = '1'
      })
      line.addEventListener('mousemove', (e: MouseEvent) => {
        const rect = box.getBoundingClientRect()
        tipRef.current!.style.left = (e.clientX - rect.left + 12) + 'px'
        tipRef.current!.style.top = (e.clientY - rect.top - 10) + 'px'
      })
      line.addEventListener('mouseleave', () => { tipRef.current!.style.opacity = '0' })
    })

    // relation lines
    rels.forEach(r => {
      const a = positioned[r.from]
      const b = positioned[r.to]
      const line = document.createElementNS(ns, 'line')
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
      lbl.style.cssText = `position:absolute;z-index:15;font-size:9px;color:${r.color};pointer-events:none;opacity:0;left:${(a.x + b.x) / 2 - 14}px;top:${(a.y + b.y) / 2 - 8}px;`
      box.appendChild(lbl)
      relLabels.push(lbl)
    })

    // ── company nodes ──
    const nodeEls: HTMLDivElement[] = []
    positioned.forEach(c => {
      const score = c.score ?? 0
      const color = score > 0 ? '#dc2626' : '#059669'
      const sign = score > 0 ? '+' : ''
      const r = c.is_direct ? 28 : 28  // same size for both
      const el = document.createElement('div')
      el.className = 'blast-node'
      el.style.cssText = `position:absolute;z-index:10;opacity:0;cursor:grab;left:${c.x - r}px;top:${c.y - r}px;user-select:none;`
      el.innerHTML = `
        <div style="display:flex;align-items:center;gap:8px;padding:6px 10px;background:#fff;border-radius:0;pointer-events:none;">
          <div style="width:32px;height:32px;border-radius:50%;background:${color};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;color:#fff;flex-shrink:0;">${sign}${Math.abs(score).toFixed(1)}</div>
          <div><div style="font-size:12px;font-weight:600;color:#1f2937;">${c.short_name}</div></div>
        </div>`
      box.appendChild(el)
      nodeEls.push(el)
    })

    // ── center node ──
    if (centerRef.current) {
      centerRef.current.style.left = (CX - 50) + 'px'
      centerRef.current.style.top = (CY - 50) + 'px'
      centerRef.current.style.cursor = 'grab'
      centerRef.current.style.pointerEvents = 'auto'
      centerRef.current.querySelector('.blast-ripple')?.classList.remove('animating')
    }

    // ── save refs for drag ──
    drawnLinesRef.current = drawnLines
    edgeLabelsRef.current = edgeLabels
    nodeElsRef.current = nodeEls
    relLineElsRef.current = relLineEls
    relLabelsRef.current = relLabels

    // ── drag: company nodes ──
    nodeEls.forEach((el, idx) => {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault()
        el.setPointerCapture(e.pointerId)
        el.style.cursor = 'grabbing'

        const rect = box.getBoundingClientRect()
        const startX = e.clientX
        const startY = e.clientY
        const origLeft = parseFloat(el.style.left)
        const origTop = parseFloat(el.style.top)

        function onMove(ev: PointerEvent) {
          const dx = ev.clientX - startX
          const dy = ev.clientY - startY
          const newLeft = origLeft + dx
          const newTop = origTop + dy

          el.style.left = newLeft + 'px'
          el.style.top = newTop + 'px'

          // circle center of this node
          const nodeR = 28
          const ncx = newLeft + nodeR
          const ncy = newTop + nodeR

          // update main line
          const dl = drawnLinesRef.current[idx]
          if (dl) {
            dl.line.setAttribute('x2', String(ncx))
            dl.line.setAttribute('y2', String(ncy))
          }

          // update edge label
          if (edgeLabelsRef.current[idx]) {
            const cx = CXRef.current
            const cy = CYRef.current
            const emx = (cx + ncx) / 2
            const emy = (cy + ncy) / 2
            const lbl = edgeLabelsRef.current[idx]
            lbl.style.left = (emx - lbl.textContent!.length * 3.5) + 'px'
            lbl.style.top = (emy - 7) + 'px'
          }

          // update relationship lines
          relsRef.current.forEach((r, ri) => {
            if (r.from !== idx && r.to !== idx) return
            const otherIdx = r.from === idx ? r.to : r.from
            const otherEl = nodeElsRef.current[otherIdx]
            if (!otherEl) return

            const otherLeft = parseFloat(otherEl.style.left)
            const otherTop = parseFloat(otherEl.style.top)
            const otherCx = otherLeft + 28
            const otherCy = otherTop + 28

            const lx = r.from === idx ? ncx : otherCx
            const ly = r.from === idx ? ncy : otherCy
            const rx = r.from === idx ? otherCx : ncx
            const ry = r.from === idx ? otherCy : ncy

            const rl = relLineElsRef.current[ri]
            if (rl) {
              rl.setAttribute('x1', String(lx))
              rl.setAttribute('y1', String(ly))
              rl.setAttribute('x2', String(rx))
              rl.setAttribute('y2', String(ry))
            }

            const rlb = relLabelsRef.current[ri]
            if (rlb) {
              rlb.style.left = ((lx + rx) / 2 - 14) + 'px'
              rlb.style.top = ((ly + ry) / 2 - 8) + 'px'
            }
          })
        }

        function onUp() {
          el.removeEventListener('pointermove', onMove)
          el.removeEventListener('pointerup', onUp)
          el.style.cursor = 'grab'
        }

        el.addEventListener('pointermove', onMove)
        el.addEventListener('pointerup', onUp)
      })
    })

    // ── drag: center node ──
    if (centerRef.current) {
      centerRef.current.addEventListener('pointerdown', (e) => {
        e.preventDefault()
        centerRef.current!.setPointerCapture(e.pointerId)
        centerRef.current!.style.cursor = 'grabbing'

        const startX = e.clientX
        const startY = e.clientY
        const origCX = CXRef.current
        const origCY = CYRef.current

        function onMove(ev: PointerEvent) {
          const cx = origCX + (ev.clientX - startX)
          const cy = origCY + (ev.clientY - startY)
          CXRef.current = cx
          CYRef.current = cy

          centerRef.current!.style.left = (cx - 50) + 'px'
          centerRef.current!.style.top = (cy - 50) + 'px'

          // update all main lines
          nodeElsRef.current.forEach((nel, idx) => {
            const dl = drawnLinesRef.current[idx]
            if (!dl) return
            dl.line.setAttribute('x1', String(cx))
            dl.line.setAttribute('y1', String(cy))

            const nLeft = parseFloat(nel.style.left)
            const nTop = parseFloat(nel.style.top)
            const ncx = nLeft + 28
            const ncy = nTop + 28

            // edge label
            if (edgeLabelsRef.current[idx]) {
              const lbl = edgeLabelsRef.current[idx]
              const emx = (cx + ncx) / 2
              const emy = (cy + ncy) / 2
              lbl.style.left = (emx - lbl.textContent!.length * 3.5) + 'px'
              lbl.style.top = (emy - 7) + 'px'
            }
          })
        }

        function onUp() {
          centerRef.current!.removeEventListener('pointermove', onMove)
          centerRef.current!.removeEventListener('pointerup', onUp)
          centerRef.current!.style.cursor = 'grab'
        }

        centerRef.current!.addEventListener('pointermove', onMove)
        centerRef.current!.addEventListener('pointerup', onUp)
      })
    }

    // ── GSAP animation ──
    if (tlRef.current) tlRef.current.kill()

    const tl = gsap.timeline({ paused: true })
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

        {/* center node — bomb with news text */}
        <div
          ref={centerRef}
          style={{
            position: 'absolute', zIndex: 20, pointerEvents: 'none',
            textAlign: 'center', opacity: 0,
          }}
        >
          <div style={{
            width: 100, height: 100, borderRadius: '50%',
            background: 'radial-gradient(circle at 35% 35%, #e74c3c, #c0392b)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto', position: 'relative',
            boxShadow: '0 4px 24px rgba(231,76,60,0.3), inset 0 -3px 8px rgba(0,0,0,0.25)',
          }}>
            <div className="blast-ripple" style={{
              position: 'absolute', inset: -4, borderRadius: '50%',
              border: '2px solid rgba(231,76,60,0.2)', pointerEvents: 'none',
            }}></div>
            <div className="blast-ripple" style={{
              position: 'absolute', inset: -14, borderRadius: '50%',
              border: '1.5px solid rgba(231,76,60,0.2)', pointerEvents: 'none',
            }}></div>
            <div className="blast-ripple" style={{
              position: 'absolute', inset: -26, borderRadius: '50%',
              border: '1px solid rgba(231,76,60,0.2)', pointerEvents: 'none',
            }}></div>
            <div className="blast-ripple" style={{
              position: 'absolute', inset: -40, borderRadius: '50%',
              border: '0.8px solid rgba(231,76,60,0.2)', pointerEvents: 'none',
            }}></div>
            <span style={{
              color: '#fff', fontSize: 13, fontWeight: 700,
              lineHeight: 1.3, textAlign: 'center',
              maxWidth: 88, wordBreak: 'break-all',
              userSelect: 'none',
            }}>
              {title.length > 8 ? title.slice(0, 8) + '…' : title}
            </span>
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
        .blast-ripple.animating:nth-child(4) { animation-delay: 0.55s; }
        @keyframes blastExpand {
          0%   { transform: scale(0.5); opacity: 0.5; }
          100% { transform: scale(1); opacity: 0; }
        }
      `}</style>
    </div>
  )
}
