'use client'

import { useEffect, useRef } from 'react'

const INTERACTIVE = 'a, button, summary, [role="button"], input, select, textarea, label'
const GRID = 4

/**
 * A dithered halo that trails the native cursor on the 4px dot grid and frames whatever is
 * clickable. Decorative only: the real cursor stays, and touch devices never mount it.
 */
export default function Pointer() {
	const ref = useRef(null)
	useEffect(() => {
		const node = ref.current
		if (!(node && window.matchMedia('(hover: hover) and (pointer: fine)').matches)) return
		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
		const target = { x: -100, y: -100 }
		const current = { x: -100, y: -100 }
		let frame = 0
		const tick = () => {
			const ease = reduced ? 1 : 0.2
			current.x += (target.x - current.x) * ease
			current.y += (target.y - current.y) * ease
			// Snapping to the dot grid makes the halo step like the dither around it.
			const x = Math.round(current.x / GRID) * GRID
			const y = Math.round(current.y / GRID) * GRID
			node.style.transform = `translate3d(${x}px, ${y}px, 0)`
			const settled = Math.abs(target.x - current.x) < 0.5 && Math.abs(target.y - current.y) < 0.5
			frame = settled ? 0 : requestAnimationFrame(tick)
		}
		const onMove = event => {
			target.x = event.clientX
			target.y = event.clientY
			node.dataset.visible = 'true'
			node.dataset.active = String(Boolean(event.target.closest?.(INTERACTIVE)))
			// Ink follows the surface: light dots on the dark site, dark dots on paper sections.
			node.dataset.tone = event.target.closest?.('.surface-invert') ? 'paper' : 'ink'
			if (!frame) frame = requestAnimationFrame(tick)
		}
		const onDown = () => {
			node.dataset.pressed = 'true'
		}
		const onUp = () => {
			node.dataset.pressed = 'false'
		}
		const onLeave = () => {
			node.dataset.visible = 'false'
		}
		window.addEventListener('pointermove', onMove, { passive: true })
		window.addEventListener('pointerdown', onDown, { passive: true })
		window.addEventListener('pointerup', onUp, { passive: true })
		document.documentElement.addEventListener('pointerleave', onLeave)
		return () => {
			cancelAnimationFrame(frame)
			window.removeEventListener('pointermove', onMove)
			window.removeEventListener('pointerdown', onDown)
			window.removeEventListener('pointerup', onUp)
			document.documentElement.removeEventListener('pointerleave', onLeave)
		}
	}, [])
	return (
		<div aria-hidden="true" className="pointer" ref={ref}>
			<span />
		</div>
	)
}
