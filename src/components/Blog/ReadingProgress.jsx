'use client'

import { useMotionValueEvent, useScroll, useSpring } from 'motion/react'
import * as m from 'motion/react-m'
import { useRef } from 'react'

/**
 * Reading progress of the element behind `target`: a hairline at the top of the screen and,
 * on wide screens, a pixel counter that lives in the article's side column.
 */
export function useReadingProgress(target) {
	const { scrollYProgress } = useScroll({ target, offset: ['start 0.6', 'end 0.6'] })
	return scrollYProgress
}

export function ProgressBar({ progress }) {
	const smooth = useSpring(progress, { stiffness: 160, damping: 28 })
	// A custom property, not a transform: the bar stays truthful when motion is reduced.
	return <m.div aria-hidden="true" className="post-progress" style={{ '--progress': smooth }} />
}

export function ProgressCounter({ progress }) {
	const ref = useRef(null)
	useMotionValueEvent(progress, 'change', value => {
		if (ref.current) ref.current.textContent = String(Math.round(value * 100)).padStart(2, '0')
	})
	return (
		<p aria-hidden="true" className="post-counter">
			<span className="font-pixel" ref={ref}>
				00
			</span>
			<span className="eyebrow">%</span>
		</p>
	)
}
