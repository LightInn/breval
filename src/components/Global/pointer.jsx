'use client'

import { useEffect, useRef } from 'react'

const MAGNETIC = [
	'.a-btn',
	'.site-header__links a',
	'.site-header__brand',
	'.site-footer__social a',
	'.site-footer__brand',
	'.site-footer__legal a',
	'.site-footer__bottom fieldset button',
	'.blog-pill',
	'.pl__pill',
	'[data-magnetic]',
].join(', ')
const DROPS = [16, 12, 9, 6]
const lerp = (a, b, t) => a + (b - a) * t

/** Pixels thrown out on click: tiny squares on the dither grid. */
function burst(layer, x, y) {
	for (let i = 0; i < 7; i++) {
		const dot = document.createElement('i')
		dot.className = 'pointer__spark'
		layer.append(dot)
		const angle = (i / 7) * Math.PI * 2 + Math.random()
		const reach = 28 + Math.random() * 34
		const fly = dot.animate(
			[
				{ transform: `translate(${x}px, ${y}px) scale(1)`, opacity: 1 },
				{
					transform: `translate(${x + Math.cos(angle) * reach}px, ${y + Math.sin(angle) * reach}px) scale(0.2)`,
					opacity: 0,
				},
			],
			{ duration: 520, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' }
		)
		fly.onfinish = () => dot.remove()
	}
}

/** Pulls the hovered control toward the cursor, and lets released ones spring back. */
function createMagnet() {
	const held = new Map()
	return {
		pull(element, x, y) {
			const rect = element.getBoundingClientRect()
			const state = held.get(element) || { x: 0, y: 0 }
			// The rect already includes the current offset: remove it to find the resting centre.
			state.tx = (x - (rect.left - state.x + rect.width / 2)) * 0.28
			state.ty = (y - (rect.top - state.y + rect.height / 2)) * 0.36
			held.set(element, state)
		},
		release(except) {
			for (const [element, state] of held) {
				if (element !== except) {
					state.tx = 0
					state.ty = 0
				}
			}
		},
		step() {
			for (const [element, state] of held) {
				state.x = lerp(state.x, state.tx, 0.18)
				state.y = lerp(state.y, state.ty, 0.18)
				const resting = Math.abs(state.x) < 0.1 && Math.abs(state.y) < 0.1 && !state.tx && !state.ty
				element.style.translate = resting ? '' : `${state.x.toFixed(2)}px ${state.y.toFixed(2)}px`
				if (resting || !element.isConnected) held.delete(element)
			}
		},
		clear() {
			for (const element of held.keys()) element.style.translate = ''
			held.clear()
		},
	}
}

/** Where the blob should be: a round drop at the cursor, or stretched over the control it swallowed. */
function shapeFor(target, cursor) {
	if (!target) return { x: cursor.x, y: cursor.y, w: 22, h: 22, r: 11 }
	const rect = target.getBoundingClientRect()
	const radius = Number.parseFloat(getComputedStyle(target).borderTopLeftRadius) || 0
	return {
		x: rect.left + rect.width / 2,
		y: rect.top + rect.height / 2,
		w: rect.width + 14,
		h: rect.height + 14,
		r: Math.min(radius + 7, (rect.height + 14) / 2),
	}
}

function paintCore(core, blob) {
	core.style.transform = `translate(${blob.x - blob.w / 2}px, ${blob.y - blob.h / 2}px)`
	core.style.width = `${blob.w}px`
	core.style.height = `${blob.h}px`
	core.style.borderRadius = `${blob.r}px`
}

/** Where droplet `index` wants to be: inside the body, bristling around it, or trailing its leader. */
function dropGoal(index, count, lead, blob, { held, idle, now }) {
	if (held) return blob
	if (!idle) return lead
	const angle = now / 620 + (index * Math.PI * 2) / count
	const reach = 13 + Math.sin(now / 300 + index * 1.7) * 6
	return { x: blob.x + Math.cos(angle) * reach, y: blob.y + Math.sin(angle) * reach }
}

/** Moving: the droplets trail behind like a liquid tail. Idle: they bristle around the drop. */
function moveTail(drops, tail, blob, mode) {
	drops.forEach((drop, index) => {
		const point = tail[index]
		const goal = dropGoal(index, drops.length, index ? tail[index - 1] : blob, blob, mode)
		const ease = mode.reduced ? 1 : 0.34 - index * 0.05
		point.x = lerp(point.x, goal.x, ease)
		point.y = lerp(point.y, goal.y, ease)
		const size = DROPS[index]
		drop.style.transform = `translate(${point.x - size / 2}px, ${point.y - size / 2}px)`
	})
}

/**
 * A ferrofluid-like cursor companion: a drop with a liquid tail that bristles when idle,
 * swallows magnetic controls (which lean toward the cursor), and spits pixels on click.
 * Decorative only: the native cursor stays, and touch devices never start it.
 */
export default function Pointer() {
	const root = useRef(null)
	useEffect(() => {
		const node = root.current
		if (!(node && window.matchMedia('(hover: hover) and (pointer: fine)').matches)) return
		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
		const core = node.querySelector('.pointer__core')
		const drops = [...node.querySelectorAll('.pointer__drop')]
		const magnet = createMagnet()
		const cursor = { x: -200, y: -200 }
		const blob = { x: -200, y: -200, w: 22, h: 22, r: 11 }
		const tail = drops.map(() => ({ x: -200, y: -200 }))
		let target = null
		let pressed = false
		let lastMove = 0
		let frame = 0

		const tick = now => {
			const goal = shapeFor(target?.isConnected ? target : null, cursor)
			// Pressing squeezes the drop around its own centre (never the layer, which sits at the page origin).
			if (pressed) {
				goal.w *= 0.82
				goal.h *= 0.82
				goal.r *= 0.82
			}
			const ease = reduced ? 1 : 0.22
			for (const key of ['x', 'y', 'w', 'h', 'r']) blob[key] = lerp(blob[key], goal[key], ease)
			paintCore(core, blob)
			moveTail(drops, tail, blob, { held: Boolean(target), idle: now - lastMove > 900 && !reduced, reduced, now })
			magnet.step()
			frame = requestAnimationFrame(tick)
		}

		const onMove = event => {
			cursor.x = event.clientX
			cursor.y = event.clientY
			lastMove = performance.now()
			const next = event.target.closest?.(MAGNETIC) || null
			if (next !== target) {
				target = next
				node.dataset.holding = String(Boolean(next))
			}
			if (target && !reduced) magnet.pull(target, cursor.x, cursor.y)
			magnet.release(target)
			node.dataset.visible = 'true'
		}
		const onDown = () => {
			pressed = true
			node.dataset.pressed = 'true'
			if (!reduced) burst(node, cursor.x, cursor.y)
		}
		const onUp = () => {
			pressed = false
			node.dataset.pressed = 'false'
		}
		const onLeave = () => {
			node.dataset.visible = 'false'
			target = null
			node.dataset.holding = 'false'
			magnet.release(null)
		}
		const onVisibility = () => {
			cancelAnimationFrame(frame)
			if (!document.hidden) frame = requestAnimationFrame(tick)
		}

		frame = requestAnimationFrame(tick)
		window.addEventListener('pointermove', onMove, { passive: true })
		window.addEventListener('pointerdown', onDown, { passive: true })
		window.addEventListener('pointerup', onUp, { passive: true })
		document.documentElement.addEventListener('pointerleave', onLeave)
		document.addEventListener('visibilitychange', onVisibility)
		return () => {
			cancelAnimationFrame(frame)
			magnet.clear()
			window.removeEventListener('pointermove', onMove)
			window.removeEventListener('pointerdown', onDown)
			window.removeEventListener('pointerup', onUp)
			document.documentElement.removeEventListener('pointerleave', onLeave)
			document.removeEventListener('visibilitychange', onVisibility)
		}
	}, [])
	return (
		<div aria-hidden="true" className="pointer" ref={root}>
			<svg className="pointer__defs" focusable="false">
				<filter id="pointer-goo">
					<feGaussianBlur in="SourceGraphic" result="blur" stdDeviation="5" />
					<feColorMatrix in="blur" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" />
				</filter>
			</svg>
			<div className="pointer__fluid">
				<i className="pointer__core" />
				{DROPS.map(size => (
					<i className="pointer__drop" key={size} style={{ width: size, height: size }} />
				))}
			</div>
		</div>
	)
}
