'use client'

import { useEffect, useRef } from 'react'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const RED = '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0'
const GREEN = '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0'
// Furthest the red and blue channels drift apart, in pixels, at full scroll speed.
const SPLIT = 5
const BLUE = '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0'

/**
 * Turns scroll speed into two page-wide signals that CSS picks up (see "Scroll effects" in
 * atelier.css): `--scroll-v` (-1…1) leans media with the motion, and while moving fast,
 * `data-scrolling` switches on a chromatic-aberration filter whose red and blue channels this
 * component pulls apart along the scroll direction. Everything settles back when scrolling stops.
 */
export default function ScrollFx() {
	const red = useRef(null)
	const blue = useRef(null)
	useEffect(() => {
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
		const root = document.documentElement
		let velocity = 0
		let target = 0
		let lastY = window.scrollY
		let lastTime = performance.now()
		let lastEvent = 0
		let frame = 0
		const tick = now => {
			const y = window.scrollY
			const elapsed = Math.max(1, now - lastTime)
			// Pixels per millisecond; about 3 px/ms is a fast flick.
			target = clamp((y - lastY) / elapsed / 3, -1, 1)
			lastY = y
			lastTime = now
			velocity += (target - velocity) * 0.16
			// Scroll events arrive in bursts: keep listening for a moment after the last one.
			const moving = Math.abs(velocity) > 0.004 || now - lastEvent < 160
			root.style.setProperty('--scroll-v', moving ? velocity.toFixed(3) : '0')
			root.dataset.scrolling = String(Math.abs(velocity) > 0.12)
			red.current?.setAttribute('dy', (velocity * SPLIT).toFixed(2))
			blue.current?.setAttribute('dy', (velocity * -SPLIT).toFixed(2))
			frame = moving ? requestAnimationFrame(tick) : 0
		}
		const onScroll = () => {
			lastEvent = performance.now()
			if (!frame) {
				// lastY still holds the resting position, so the first frame already measures a real move.
				lastTime = lastEvent - 16
				frame = requestAnimationFrame(tick)
			}
		}
		window.addEventListener('scroll', onScroll, { passive: true })
		return () => {
			cancelAnimationFrame(frame)
			window.removeEventListener('scroll', onScroll)
			root.style.removeProperty('--scroll-v')
			delete root.dataset.scrolling
		}
	}, [])
	return (
		<svg aria-hidden="true" className="scroll-fx" focusable="false">
			<filter colorInterpolationFilters="sRGB" height="140%" id="fx-chroma" width="100%" x="0" y="-20%">
				<feColorMatrix in="SourceGraphic" result="r" values={RED} />
				<feOffset dy="0" in="r" ref={red} result="r-shift" />
				<feColorMatrix in="SourceGraphic" result="g" values={GREEN} />
				<feColorMatrix in="SourceGraphic" result="b" values={BLUE} />
				<feOffset dy="0" in="b" ref={blue} result="b-shift" />
				<feBlend in="r-shift" in2="g" mode="screen" result="rg" />
				<feBlend in="rg" in2="b-shift" mode="screen" />
			</filter>
		</svg>
	)
}
