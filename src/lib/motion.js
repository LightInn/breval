'use client'

import { transform, useTransform } from 'framer-motion'
import { useEffect, useState } from 'react'

/**
 * Maps a scroll MotionValue through input/output ranges on the main thread.
 * The array form of useTransform is promoted to a native scroll timeline, whose range
 * does not match `useScroll({ target, offset })`; the function form stays exact.
 */
export function useRange(value, input, output) {
	return useTransform(value, latest => transform(latest, input, output))
}

/**
 * Hydration-safe reduced-motion preference: `false` on the server and on first paint,
 * then the visitor's setting (and its later changes).
 */
export function usePrefersReducedMotion() {
	const [reduced, setReduced] = useState(false)
	useEffect(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)')
		const update = () => setReduced(query.matches)
		update()
		query.addEventListener('change', update)
		return () => query.removeEventListener('change', update)
	}, [])
	return reduced
}
