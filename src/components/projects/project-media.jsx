'use client'

import { useMotionValue, useScroll, useSpring, useTransform } from 'motion/react'
import * as m from 'motion/react-m'
import { useRef } from 'react'
import { MuxelImage } from '@/components/Dither/muxel-image'
import { useRange } from '@/lib/motion'

const SPRING = { stiffness: 140, damping: 18 }
const ENTER = ['start end', 'start 0.35']

/** Pointer-driven 3D tilt, in degrees, sprung back to rest when the pointer leaves. */
function usePointerTilt(strength) {
	const tiltX = useSpring(useMotionValue(0), SPRING)
	const tiltY = useSpring(useMotionValue(0), SPRING)
	const onPointerMove = event => {
		if (event.pointerType === 'touch') return
		const rect = event.currentTarget.getBoundingClientRect()
		tiltY.set(((event.clientX - rect.left) / rect.width - 0.5) * strength)
		tiltX.set(((event.clientY - rect.top) / rect.height - 0.5) * -strength)
	}
	const onPointerLeave = () => {
		tiltX.set(0)
		tiltY.set(0)
	}
	return { tiltX, tiltY, onPointerMove, onPointerLeave }
}

/**
 * The frame every project image sits in: it lies back in 3D and stands up as it scrolls in,
 * follows the pointer, and rests as muxels until someone looks closer.
 */
export default function ProjectMedia({
	children,
	className = '',
	interactive = true,
	lean = 12,
	from = 0.9,
	offset = ENTER,
	style,
}) {
	const stage = useRef(null)
	const { scrollYProgress } = useScroll({ target: stage, offset })
	const scale = useRange(scrollYProgress, [0, 1], [from, 1])
	const lift = useRange(scrollYProgress, [0, 1], [lean, 0])
	const { tiltX, tiltY, onPointerMove, onPointerLeave } = usePointerTilt(interactive ? 6 : 0)
	const rotateX = useTransform([lift, tiltX], ([a, b]) => a + b)
	const handlers = interactive ? { onPointerLeave, onPointerMove } : {}
	return (
		<div className="pm-stage" ref={stage}>
			<m.div className={`pm-frame ${className}`} style={{ ...style, scale, rotateX, rotateY: tiltY }} {...handlers}>
				{children}
				<MuxelImage />
			</m.div>
		</div>
	)
}
