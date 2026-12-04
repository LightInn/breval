'use client'

import { useEffect, useRef, useState } from 'react'

const PETALS = [7, 19, 31, 44, 58, 69, 83, 94]
const between = (a, b) => a + Math.random() * (b - a)

function canRenderWebGL() {
	try {
		const canvas = document.createElement('canvas')
		return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
	} catch {
		return false
	}
}

/** One crossing of the viewport: it climbs and dips on the air, nose following the slope, drawing nearer or away. */
function flightPath(width) {
	const eastward = Math.random() > 0.5
	const from = eastward ? -260 : width + 20
	const to = eastward ? width + 20 : -260
	const y = between(14, 56)
	const lift = between(-12, 12)
	const swell = between(2, 4.5)
	const waves = between(1.5, 2.6)
	const facing = eastward ? 1 : -1
	const [near, far] = Math.random() > 0.5 ? [1.15, 0.8] : [0.8, 1.15]
	const height = t => y + lift * Math.sin(t * Math.PI) + swell * Math.sin(t * Math.PI * 2 * waves)
	const steps = 12
	return Array.from({ length: steps + 1 }, (_, index) => {
		const t = index / steps
		// Screen-space slope between neighbours, as a small pitch (the mirror flips it for flights back).
		const slope = (height(Math.min(1, t + 0.04)) - height(Math.max(0, t - 0.04))) * 2.2
		const size = near + (far - near) * t
		return {
			offset: t,
			transform: `translate(${from + (to - from) * t}px, ${height(t)}vh) scale(${facing * size}, ${size}) rotate(${slope.toFixed(1)}deg)`,
		}
	})
}

/**
 * Life on the page when nothing is happening: a few petals drift down, and every so often
 * Bréval's hand-made crow flies across, dithered. Purely decorative, off under reduced motion,
 * and the 3D only loads once the page has been idle for a moment.
 */
export default function Wanderers() {
	const crow = useRef(null)
	const [Scene, setScene] = useState(null)
	const [flying, setFlying] = useState(false)

	useEffect(() => {
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !canRenderWebGL()) return
		let alive = true
		const timer = setTimeout(() => {
			// Without the scene the petals simply carry on alone.
			import('@/components/Dither/crow-scene').then(
				module => alive && setScene(() => module.default),
				() => undefined
			)
		}, 3500)
		return () => {
			alive = false
			clearTimeout(timer)
		}
	}, [])

	useEffect(() => {
		const node = crow.current
		if (!(Scene && node)) return
		let timer = 0
		let flight = null
		const launch = () => {
			if (document.hidden) {
				timer = setTimeout(launch, 4000)
				return
			}
			setFlying(true)
			flight = node.animate(flightPath(window.innerWidth), { duration: between(9000, 13000), easing: 'linear' })
			flight.onfinish = () => {
				setFlying(false)
				timer = setTimeout(launch, between(20000, 38000))
			}
		}
		timer = setTimeout(launch, 2500)
		return () => {
			clearTimeout(timer)
			flight?.cancel()
		}
	}, [Scene])

	return (
		<div aria-hidden="true" className="wanderers">
			<div className="wanderers__petals">
				{PETALS.map(left => (
					<i key={left} style={{ left: `${left}%` }} />
				))}
			</div>
			<div className="wanderers__crow" data-flying={flying} ref={crow}>
				{Scene ? <Scene active={flying} /> : null}
			</div>
		</div>
	)
}
