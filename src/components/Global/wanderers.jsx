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

/** One crossing of the viewport: a gentle arc, left to right or back, at a random height. */
function flightPath(width) {
	const eastward = Math.random() > 0.5
	const from = eastward ? -260 : width + 20
	const to = eastward ? width + 20 : -260
	const y = between(12, 58)
	const lift = between(-9, 9)
	const facing = eastward ? 1 : -1
	return [0, 0.3, 0.65, 1].map((t, index) => ({
		offset: t,
		transform: `translate(${from + (to - from) * t}px, ${y + lift * Math.sin(t * Math.PI) + (index % 2 ? 2 : 0)}vh) scaleX(${facing})`,
	}))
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
