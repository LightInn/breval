'use client'

import { useEffect, useState } from 'react'
import { usePrefersReducedMotion } from '@/lib/motion'
import { DitherImage } from './dither-canvas'

const STILL = '/experiments/crow/crow.png'

function canRenderWebGL() {
	try {
		const canvas = document.createElement('canvas')
		return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
	} catch {
		return false
	}
}

/**
 * Bréval's hand-made sakura tree and crow as a dithered 3D diorama. Loads after hydration;
 * without WebGL it shows a dithered still of the same model. Decorative: size it from CSS.
 */
export default function SakuraDiorama({ view = 'tree', className = '' }) {
	const reduced = usePrefersReducedMotion()
	const [state, setState] = useState({ Scene: null, still: false })
	useEffect(() => {
		let alive = true
		if (!canRenderWebGL()) {
			setState({ Scene: null, still: true })
			return
		}
		import('./sakura-scene')
			.then(module => alive && setState({ Scene: module.default, still: false }))
			.catch(() => alive && setState({ Scene: null, still: true }))
		return () => {
			alive = false
		}
	}, [])
	return (
		<div aria-hidden="true" className={`diorama ${className}`} data-view={view}>
			{state.Scene ? <state.Scene reduced={reduced} view={view} /> : null}
			{state.still ? <DitherImage className="diorama__still" src={STILL} /> : null}
		</div>
	)
}
